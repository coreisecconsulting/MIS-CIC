import { permissionSchema, type SessionQuery, scopeSchema } from "@cic/contracts";
import { and, count, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { mergePermissions } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import type {
  GoogleIdentity,
  LoginAccount,
  LoginDenial,
  NewSession,
  SessionKey,
  SessionRepository,
  StoredSession,
} from "../application/ports";
import { sessionIdleMs } from "../domain/session";
import { sessions, users } from "./identity.schema";

// Sejalan dengan isSessionAlive, termasuk tepat di batas kedaluwarsa.
const ACTIVE = "user_id = ? AND revoked_at IS NULL AND expires_at > ? AND last_seen_at > ?";
type SessionRow = {
  user_id: string;
  realm: LoginAccount["realm"];
  full_name: string;
  last_seen_at: number;
  expires_at: number;
  role_name: string | null;
  permission_key: string | null;
  scope: string | null;
};

export class D1SessionRepository implements SessionRepository {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  async findAccounts({ sub, emailNormalized }: GoogleIdentity) {
    const columns = {
      id: users.id,
      realm: users.realm,
      status: users.status,
      googleSub: users.googleSub,
    };
    const [[bySub], [byEmail]] = await this.#orm.batch([
      this.#orm.select(columns).from(users).where(eq(users.googleSub, sub)),
      this.#orm.select(columns).from(users).where(eq(users.emailNormalized, emailNormalized)),
    ]);
    return { bySub: bySub ?? null, byEmail: byEmail ?? null };
  }

  async start(
    { idHash, userId, realm, now, expiresAt, userAgent }: NewSession,
    identity: GoogleIdentity | null,
  ): Promise<void> {
    const work = new D1UnitOfWork(this.db);
    // Syaratnya diperiksa database, bukan hanya saat akunnya dibaca: dari dua login pertama yang
    // bersamaan, hanya satu yang menautkan, dan sesi yang kalah ikut dibatalkan. Akun yang belum
    // tertaut hanya bisa ditautkan lewat emailnya sendiri, dan identitas yang juga cocok dengan akun
    // lain tidak pernah menghasilkan sesi.
    const isOwn =
      identity &&
      and(
        or(
          eq(users.googleSub, identity.sub),
          and(isNull(users.googleSub), eq(users.emailNormalized, identity.emailNormalized)),
        ),
        sql`NOT EXISTS (SELECT 1 FROM users other WHERE other.id <> ${userId}
          AND (other.google_sub = ${identity.sub}
            OR other.email_normalized = ${identity.emailNormalized}))`,
      );
    work.addVersioned(
      this.#orm
        .update(users)
        .set({ ...(identity ? { googleSub: identity.sub } : {}), lastLoginAt: now })
        .where(
          and(
            eq(users.id, userId),
            eq(users.status, "active"),
            eq(users.realm, realm),
            isOwn ?? undefined,
          ),
        ),
    );
    await work
      .add(
        this.#orm
          .insert(sessions)
          .values({ userAgent, idHash, userId, createdAt: now, lastSeenAt: now, expiresAt }),
      )
      .add(
        auditLog(this.db, {
          actor: { userId },
          action: "session.started",
          entityType: "user",
          entityId: userId,
          at: now,
        }),
      )
      .commit();
  }

  async recordDenied(reason: LoginDenial, userIds: string[], at: number): Promise<void> {
    const involved: (string | null)[] = userIds.length > 0 ? userIds : [null];
    await this.db.batch(
      involved.map((entityId) =>
        auditLog(this.db, {
          actor: null,
          action: "session.denied",
          entityType: "user",
          entityId,
          metadata: { reason },
          at,
        }),
      ),
    );
  }

  /** Satu query untuk sesi, pengguna, peran, dan izinnya, karena dijalankan di setiap request. */
  async find(idHash: string): Promise<StoredSession | null> {
    const { results } = await this.db
      .prepare(
        `SELECT s.user_id, u.realm, u.full_name, s.last_seen_at, s.expires_at, r.name AS role_name,
           rp.permission_key, rp.scope
         FROM sessions s
         JOIN users u ON u.id = s.user_id AND u.status = 'active'
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         LEFT JOIN roles r ON r.id = ur.role_id AND r.realm = u.realm
         LEFT JOIN role_permissions rp ON rp.role_id = r.id
         WHERE s.id_hash = ? AND s.revoked_at IS NULL`,
      )
      .bind(idHash)
      .all<SessionRow>();

    const [first] = results;
    if (!first) return null;
    const grants = results.flatMap(({ permission_key, scope }) => {
      // Izin yang belum dikenal versi kode ini diabaikan, bukan diloloskan.
      const permission = permissionSchema.safeParse(permission_key);
      const known = scopeSchema.safeParse(scope);
      return permission.success && known.success ? [[permission.data, known.data] as const] : [];
    });
    return {
      actor: {
        userId: first.user_id,
        realm: first.realm,
        name: first.full_name,
        roles: [
          ...new Set(results.flatMap(({ role_name }) => (role_name === null ? [] : [role_name]))),
        ].sort(),
        permissions: mergePermissions(grants),
        ownPermissions: [
          ...new Set(grants.flatMap(([key, scope]) => (scope === "own" ? [key] : []))),
        ],
      },
      lastSeenAt: first.last_seen_at,
      expiresAt: first.expires_at,
    };
  }

  async touch(idHash: string, at: number): Promise<void> {
    await this.#orm.update(sessions).set({ lastSeenAt: at }).where(eq(sessions.idHash, idHash));
  }

  async revoke(idHash: string, at: number): Promise<void> {
    await this.#orm
      .update(sessions)
      .set({ revokedAt: at })
      .where(and(eq(sessions.idHash, idHash), isNull(sessions.revokedAt)));
  }

  async revokeAll(userId: string, at: number): Promise<void> {
    await this.#orm
      .update(sessions)
      .set({ revokedAt: at })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  }

  async listActive(
    userId: string,
    currentHash: string,
    at: number,
    { page, pageSize }: SessionQuery,
    realm: LoginAccount["realm"],
  ) {
    const active = and(
      eq(sessions.userId, userId),
      isNull(sessions.revokedAt),
      gt(sessions.expiresAt, at),
      gt(sessions.lastSeenAt, at - sessionIdleMs(realm)),
    );
    const [data, totals] = await this.#orm.batch([
      this.#orm
        .select({
          locator: sql<string>`CAST(rowid AS TEXT)`,
          idHash: sessions.idHash,
          createdAt: sessions.createdAt,
          lastSeenAt: sessions.lastSeenAt,
          userAgent: sessions.userAgent,
        })
        .from(sessions)
        .where(active)
        .orderBy(desc(eq(sessions.idHash, currentHash)), desc(sessions.createdAt), sql`rowid DESC`)
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.#orm.select({ total: count() }).from(sessions).where(active),
    ]);
    return { data, meta: { page, pageSize, total: totals[0]?.total ?? 0 } };
  }

  async findActive(userId: string, locator: string, at: number, realm: LoginAccount["realm"]) {
    return this.db
      .prepare(`SELECT CAST(rowid AS TEXT) AS locator,id_hash AS idHash
      FROM sessions WHERE ${ACTIVE} AND rowid = ? LIMIT 1`)
      .bind(userId, at, at - sessionIdleMs(realm), locator)
      .first<SessionKey>();
  }

  async revokeOther(
    userId: string,
    currentHash: string,
    targetHash: string,
    at: number,
    realm: LoginAccount["realm"],
  ) {
    const args = [userId, at, at - sessionIdleMs(realm)];
    try {
      await new D1UnitOfWork(this.db)
        .addVersioned(
          this.db
            .prepare(`UPDATE sessions SET revoked_at = ?
         WHERE ${ACTIVE} AND id_hash = ? AND id_hash <> ?
         AND EXISTS (SELECT 1 FROM sessions WHERE ${ACTIVE} AND id_hash = ?)`)
            .bind(at, ...args, targetHash, currentHash, ...args, currentHash),
        )
        .add(
          auditLog(this.db, {
            actor: { userId },
            action: "session.revoked",
            entityType: "user",
            entityId: userId,
            at,
          }),
        )
        .commit();
    } catch (error) {
      if (error instanceof StaleVersionError)
        throw new NotFoundError("Sesi tidak ditemukan atau sudah berakhir.");
      throw error;
    }
  }

  async listLocalUsers(realm: LoginAccount["realm"] = "internal") {
    return this.#orm
      .select({ id: users.id, name: users.fullName })
      .from(users)
      .where(and(eq(users.realm, realm), eq(users.status, "active")))
      .orderBy(users.fullName)
      .limit(20);
  }
}
