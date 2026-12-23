import type { Option, OptionListQuery, Page } from "@cic/contracts";
import { and, asc, count, eq, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { contains, isUniqueViolation } from "../../../platform/database/sql-helpers";
import type {
  NewOption,
  OptionChange,
  OptionPair,
  OptionRepository,
  Swap,
} from "../application/ports";
import { masterOptions } from "./master-data.schema";

/** Hanya kolom yang dikirim ke layar. Jangan memakai `select()` tanpa daftar kolom. */
const optionColumns = {
  id: masterOptions.id,
  set: masterOptions.setKey,
  code: masterOptions.code,
  label: masterOptions.label,
  isActive: masterOptions.isActive,
  version: masterOptions.version,
};

export class D1OptionRepository implements OptionRepository {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  async list({ set, status, q, page, pageSize }: OptionListQuery): Promise<Page<Option>> {
    const filters: SQL[] = [eq(masterOptions.setKey, set)];
    if (status !== "all") filters.push(eq(masterOptions.isActive, status === "active"));
    if (q) filters.push(contains(masterOptions.label, q));
    const where = and(...filters);

    // Satu batch: data satu halaman dan jumlah seluruhnya.
    const [data, totals] = await this.#orm.batch([
      this.#orm
        .select(optionColumns)
        .from(masterOptions)
        .where(where)
        .orderBy(asc(masterOptions.sortOrder), asc(masterOptions.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.#orm.select({ total: count() }).from(masterOptions).where(where),
    ]);
    return { data, meta: { page, pageSize, total: totals[0]?.total ?? 0 } };
  }

  async findById(id: string): Promise<Option | null> {
    const row = await this.#orm
      .select(optionColumns)
      .from(masterOptions)
      .where(eq(masterOptions.id, id))
      .get();
    return row ?? null;
  }

  // Satu snapshot, termasuk tetangga di halaman lain. Indeks (set_key, sort_order, id).
  async findPair(id: string, direction: "up" | "down"): Promise<OptionPair | null> {
    const up = direction === "up";
    const order = up ? "DESC" : "ASC";
    const row = await this.db
      .prepare(`
      SELECT o.id, o.set_key AS setKey, o.code, o.label, o.is_active AS active,
             o.version, o.sort_order AS sortOrder,
             n.id AS neighborId, n.version AS neighborVersion, n.sort_order AS neighborOrder
      FROM master_options o
      LEFT JOIN master_options n ON n.id = (
        SELECT m.id FROM master_options m WHERE m.set_key = o.set_key
        AND (m.sort_order, m.id) ${up ? "<" : ">"} (o.sort_order, o.id)
        ORDER BY m.sort_order ${order}, m.id ${order} LIMIT 1
      )
      WHERE o.id = ? LIMIT 1`)
      .bind(id)
      .first<{
        id: string;
        setKey: Option["set"];
        code: string;
        label: string;
        active: number;
        version: number;
        sortOrder: number;
        neighborId: string | null;
        neighborVersion: number | null;
        neighborOrder: number | null;
      }>();
    if (!row) return null;
    return {
      current: {
        id: row.id,
        set: row.setKey,
        code: row.code,
        label: row.label,
        isActive: !!row.active,
        version: row.version,
      },
      sortOrder: row.sortOrder,
      neighbor:
        row.neighborId === null || row.neighborVersion === null || row.neighborOrder === null
          ? null
          : {
              id: row.neighborId,
              version: row.neighborVersion,
              sortOrder: row.neighborOrder,
            },
    };
  }

  async swap({ current, neighbor, updatedAt }: Swap, actor: Actor): Promise<void> {
    const move = (row: Swap["current"], sortOrder: number) =>
      this.#orm
        .update(masterOptions)
        .set({ sortOrder, updatedAt, version: row.version + 1 })
        .where(
          and(
            eq(masterOptions.id, row.id),
            eq(masterOptions.version, row.version),
            eq(masterOptions.sortOrder, row.sortOrder),
          ),
        );
    await new D1UnitOfWork(this.db)
      .addVersioned(move(current, neighbor.sortOrder))
      .addVersioned(move(neighbor, current.sortOrder))
      .add(
        auditLog(this.db, {
          actor,
          action: "master-option.reordered",
          entityType: "master-option",
          entityId: current.id,
          metadata: { neighborId: neighbor.id, from: current.sortOrder, to: neighbor.sortOrder },
          at: updatedAt,
        }),
      )
      .commit();
  }

  async insert({ id, set, code, label, createdAt }: NewOption, actor: Actor): Promise<void> {
    // Pilihan baru selalu di urutan terakhir kelompoknya. Dihitung di SQL supaya tidak balapan.
    const nextOrder = sql<number>`(SELECT COALESCE(MAX(sort_order), 0) + 1 FROM master_options WHERE set_key = ${set})`;
    await this.#save(
      new D1UnitOfWork(this.db)
        .add(
          this.#orm.insert(masterOptions).values({
            id,
            setKey: set,
            code,
            label,
            sortOrder: nextOrder,
            isActive: true,
            version: 1,
            createdAt,
            updatedAt: createdAt,
          }),
        )
        .add(
          auditLog(this.db, {
            actor,
            action: "master-option.created",
            entityType: "master-option",
            entityId: id,
            metadata: { set, label },
            at: createdAt,
          }),
        ),
    );
  }

  async update(
    { id, label, isActive, expectedVersion, updatedAt }: OptionChange,
    actor: Actor,
  ): Promise<void> {
    await this.#save(
      new D1UnitOfWork(this.db)
        .addVersioned(
          this.#orm
            .update(masterOptions)
            .set({ label, isActive, updatedAt, version: expectedVersion + 1 })
            .where(and(eq(masterOptions.id, id), eq(masterOptions.version, expectedVersion))),
        )
        .add(
          auditLog(this.db, {
            actor,
            action: "master-option.updated",
            entityType: "master-option",
            entityId: id,
            metadata: { label, isActive },
            at: updatedAt,
          }),
        ),
    );
  }

  async #save(work: D1UnitOfWork): Promise<void> {
    try {
      await work.commit();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ValidationError({ label: "Nama ini sudah ada. Pakai nama lain." });
      }
      throw error;
    }
  }
}
