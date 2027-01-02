import type { Page, Role, User, UserDetail, UserListQuery } from "@cic/contracts";
import { and, asc, count, desc, eq, exists, inArray, isNull, or, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { contains, isUniqueViolation } from "../../../platform/database/sql-helpers";
import type { UserDraft, UserRepository } from "../application/ports";
import { roles, sessions, userRoles, users } from "./identity.schema";

const userColumns = {
  id: users.id,
  name: users.fullName,
  email: users.email,
  status: users.status,
  lastLoginAt: users.lastLoginAt,
  version: users.version,
};

/** Hanya pengguna internal. Member dikelola modulnya sendiri. */
export class D1UserRepository implements UserRepository {
  readonly #orm;

  /**
   * `afterRoles` diisi `composition-root.ts` dan wajib ada: akibat perubahan peran di modul lain,
   * dalam batch yang sama. Setiap jalur yang menghapus peran harus ikut memasukkannya.
   */
  constructor(
    private readonly db: D1Database,
    private readonly afterRoles: (userId: string, at: number) => D1PreparedStatement,
  ) {
    this.#orm = drizzle(db);
  }

  async list({ q, status, role, page, pageSize }: UserListQuery): Promise<Page<User>> {
    const filters: (SQL | undefined)[] = [eq(users.realm, "internal")];
    if (status !== "all") filters.push(eq(users.status, status));
    // Subquery, bukan join: pengguna dengan beberapa peran tetap dihitung sekali.
    if (role)
      filters.push(
        exists(
          this.#orm
            .select({ found: sql`1` })
            .from(userRoles)
            .where(and(eq(userRoles.userId, users.id), eq(userRoles.roleId, role))),
        ),
      );
    if (q) filters.push(or(contains(users.fullName, q), contains(users.email, q)));
    const where = and(...filters);

    const [rows, totals] = await this.#orm.batch([
      this.#orm
        .select(userColumns)
        .from(users)
        .where(where)
        .orderBy(asc(users.fullName), asc(users.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.#orm.select({ total: count() }).from(users).where(where),
    ]);
    return {
      data: await this.#withRoles(rows),
      meta: { page, pageSize, total: totals[0]?.total ?? 0 },
    };
  }

  async findById(id: string): Promise<User | null> {
    const rows = await this.#orm
      .select(userColumns)
      .from(users)
      .where(and(eq(users.id, id), eq(users.realm, "internal")));
    return (await this.#withRoles(rows))[0] ?? null;
  }

  async findDetail(id: string): Promise<UserDetail | null> {
    const row = await this.#orm
      .select({
        ...userColumns,
        createdAt: users.createdAt,
        isGoogleLinked: sql<number>`${users.googleSub} IS NOT NULL`,
      })
      .from(users)
      .where(and(eq(users.id, id), eq(users.realm, "internal")))
      .get();
    if (!row) return null;
    const { createdAt, isGoogleLinked, ...summary } = row;
    const [user] = await this.#withRoles([summary]);
    return user
      ? {
          ...user,
          createdAt: new Date(createdAt).toISOString(),
          isGoogleLinked: isGoogleLinked === 1,
        }
      : null;
  }

  async listRoles(): Promise<Role[]> {
    return this.#orm
      .select({ id: roles.id, name: roles.name })
      .from(roles)
      .where(eq(roles.realm, "internal"))
      .orderBy(desc(roles.isCentral), asc(roles.name))
      .limit(50);
  }

  async insert(user: UserDraft, actor: Actor, at: number): Promise<void> {
    const work = new D1UnitOfWork(this.db).add(
      this.#orm.insert(users).values({
        id: user.id,
        realm: "internal",
        email: user.email,
        emailNormalized: user.emailNormalized,
        fullName: user.name,
        status: user.status,
        createdAt: at,
        updatedAt: at,
        version: user.version,
      }),
    );
    this.#grantRoles(work, user, actor, at);
    this.#audit(work, "user.created", user, actor, at);
    try {
      await work.commit();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ValidationError({ email: "Email ini sudah dipakai akun lain." });
      }
      throw error;
    }
  }

  async update(user: UserDraft, expectedVersion: number, actor: Actor, at: number): Promise<void> {
    const work = new D1UnitOfWork(this.db)
      .addVersioned(
        this.#orm
          .update(users)
          .set({ fullName: user.name, status: user.status, updatedAt: at, version: user.version })
          .where(and(eq(users.id, user.id), eq(users.version, expectedVersion))),
      )
      .add(this.#orm.delete(userRoles).where(eq(userRoles.userId, user.id)));
    this.#grantRoles(work, user, actor, at);
    // Sesudah semua peran final ditulis, karena perannya selalu dihapus lalu ditulis ulang.
    work.add(this.afterRoles(user.id, at));
    if (user.status === "disabled") {
      work.add(
        this.#orm
          .update(sessions)
          .set({ revokedAt: at })
          .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt))),
      );
    }
    this.#audit(work, "user.updated", user, actor, at);
    await work.commit();
  }

  #grantRoles(work: D1UnitOfWork, user: UserDraft, actor: Actor, at: number): void {
    work.add(
      this.#orm.insert(userRoles).values(
        user.roleIds.map((roleId) => ({
          userId: user.id,
          roleId,
          grantedBy: actor.userId,
          grantedAt: at,
        })),
      ),
    );
  }

  #audit(work: D1UnitOfWork, action: string, user: UserDraft, actor: Actor, at: number): void {
    work.add(
      auditLog(this.db, {
        actor,
        action,
        entityType: "user",
        entityId: user.id,
        metadata: { roleIds: user.roleIds, status: user.status },
        at,
      }),
    );
  }

  /** Satu query peran untuk seluruh halaman, bukan satu per pengguna. */
  async #withRoles(
    rows: (Omit<User, "roles" | "lastLoginAt"> & { lastLoginAt: number | null })[],
  ): Promise<User[]> {
    if (rows.length === 0) return [];
    const granted = await this.#orm
      .select({ userId: userRoles.userId, id: roles.id, name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(
        inArray(
          userRoles.userId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(roles.name));
    return rows.map((row) => ({
      ...row,
      lastLoginAt: row.lastLoginAt === null ? null : new Date(row.lastLoginAt).toISOString(),
      roles: granted.filter((role) => role.userId === row.id).map(({ id, name }) => ({ id, name })),
    }));
  }
}
