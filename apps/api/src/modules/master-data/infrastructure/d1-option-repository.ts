import type { Option, OptionListQuery, Page } from "@cic/contracts";
import { and, asc, count, eq, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { contains, isUniqueViolation } from "../../../platform/database/sql-helpers";
import type { NewOption, OptionChange, OptionRepository } from "../application/ports";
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
