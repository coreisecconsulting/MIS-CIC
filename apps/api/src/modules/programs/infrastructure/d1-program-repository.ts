import {
  type MoveProgram,
  PROGRAM_LIMIT,
  type Program,
  type PublicService,
  serviceIconSchema,
} from "@cic/contracts";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { isUniqueViolation } from "../../../platform/database/sql-helpers";
import type {
  NewProgram,
  ProgramChange,
  ProgramPosition,
  ProgramRepository,
} from "../application/ports";
import { programs } from "./programs.schema";

const columns = {
  id: programs.id,
  key: programs.key,
  name: programs.name,
  summary: programs.summary,
  icon: programs.iconKey,
  isPublic: programs.isPublic,
  isRequestable: programs.isRequestable,
  isActive: programs.isActive,
  version: programs.version,
};
const publicColumns = {
  key: programs.key,
  name: programs.name,
  summary: programs.summary,
  icon: programs.iconKey,
};
const position = { id: programs.id, version: programs.version, sortOrder: programs.sortOrder };

/** Ikon yang tidak dikenal versi ini tidak boleh menjatuhkan seluruh daftar. */
const withIcon = <Row extends { icon: string }>(row: Row) => ({
  ...row,
  icon: serviceIconSchema.catch("briefcase").parse(row.icon),
});

/** Nama dijaga index unik, sedangkan penyisipan dijaga trigger `programs_not_replaced`. */
const isTaken = (error: unknown): boolean =>
  isUniqueViolation(error) ||
  (error instanceof Error &&
    (error.message.includes("program_already_exists") || isTaken(error.cause)));

export class D1ProgramRepository implements ProgramRepository {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  async list(): Promise<Program[]> {
    const rows = await this.#orm
      .select(columns)
      .from(programs)
      .orderBy(asc(programs.sortOrder), asc(programs.id))
      .limit(PROGRAM_LIMIT);
    return rows.map(withIcon);
  }

  async listPublic(): Promise<PublicService[]> {
    const rows = await this.#orm
      .select(publicColumns)
      .from(programs)
      .where(and(eq(programs.isPublic, true), eq(programs.isActive, true)))
      .orderBy(asc(programs.sortOrder), asc(programs.id))
      .limit(PROGRAM_LIMIT);
    return rows.map(withIcon);
  }

  async findById(id: string): Promise<Program | null> {
    const row = await this.#orm.select(columns).from(programs).where(eq(programs.id, id)).get();
    return row ? withIcon(row) : null;
  }

  async findPair(id: string, direction: MoveProgram["direction"]) {
    const up = direction === "up";
    const own = sql`(SELECT sort_order, id FROM programs WHERE id = ${id})`;
    const [currents, neighbors] = await this.#orm.batch([
      this.#orm.select(position).from(programs).where(eq(programs.id, id)).limit(1),
      this.#orm
        .select(position)
        .from(programs)
        .where(
          up
            ? sql`(${programs.sortOrder}, ${programs.id}) < ${own}`
            : sql`(${programs.sortOrder}, ${programs.id}) > ${own}`,
        )
        .orderBy(
          up ? desc(programs.sortOrder) : asc(programs.sortOrder),
          up ? desc(programs.id) : asc(programs.id),
        )
        .limit(1),
    ]);
    const current = currents[0];
    return current ? { current, neighbor: neighbors[0] ?? null } : null;
  }

  async insert({ id, icon, createdAt, ...program }: NewProgram, actor: Actor): Promise<void> {
    await this.#save(
      new D1UnitOfWork(this.db)
        .add(
          this.#orm.insert(programs).values({
            ...program,
            id,
            iconKey: icon,
            isActive: true,
            // Selalu di urutan terakhir. Dihitung di SQL supaya tidak balapan.
            sortOrder: sql`(SELECT COALESCE(MAX(sort_order), 0) + 1 FROM programs)`,
            createdAt,
            updatedAt: createdAt,
            version: 1,
          }),
        )
        .add(
          auditLog(this.db, {
            actor,
            action: "program.created",
            entityType: "program",
            entityId: id,
            metadata: { name: program.name },
            at: createdAt,
          }),
        ),
    );
  }

  async update(change: ProgramChange, actor: Actor): Promise<void> {
    const { id, icon, expectedVersion, updatedAt, changed, ...fields } = change;
    await this.#save(
      new D1UnitOfWork(this.db)
        .addVersioned(
          this.#orm
            .update(programs)
            .set({ ...fields, iconKey: icon, updatedAt, version: expectedVersion + 1 })
            .where(and(eq(programs.id, id), eq(programs.version, expectedVersion))),
        )
        .add(
          auditLog(this.db, {
            actor,
            action: "program.updated",
            entityType: "program",
            entityId: id,
            metadata: { name: fields.name, isActive: fields.isActive, fields: changed },
            at: updatedAt,
          }),
        ),
    );
  }

  async swap(current: ProgramPosition, neighbor: ProgramPosition, at: number, actor: Actor) {
    const move = (row: ProgramPosition, sortOrder: number) =>
      this.#orm
        .update(programs)
        .set({ sortOrder, updatedAt: at, version: row.version + 1 })
        .where(and(eq(programs.id, row.id), eq(programs.version, row.version)));
    await new D1UnitOfWork(this.db)
      .addVersioned(move(current, neighbor.sortOrder))
      .addVersioned(move(neighbor, current.sortOrder))
      .add(
        auditLog(this.db, {
          actor,
          action: "program.reordered",
          entityType: "program",
          entityId: current.id,
          metadata: { from: current.sortOrder, to: neighbor.sortOrder },
          at,
        }),
      )
      .commit();
  }

  async #save(work: D1UnitOfWork): Promise<void> {
    try {
      await work.commit();
    } catch (error) {
      if (isTaken(error))
        throw new ValidationError({
          name: "Nama ini sudah dipakai, atau pernah dipakai layanan lain.",
        });
      throw error;
    }
  }
}
