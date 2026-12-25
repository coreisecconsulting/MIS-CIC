import type { CrmSettings, OrderCrmColumns } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { StaleVersionError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import type { CrmSettingsStore, StageChange } from "../application/ports";

const SAME_NAME = (table: "crm_stages" | "crm_board_columns") =>
  `EXISTS (SELECT 1 FROM ${table} other WHERE other.key <> ? AND lower(trim(other.label)) = lower(?))`;

/** Kunci, status, langkah portal, dan urutan tahap tidak pernah ditulis (migration 0007 dan 0009). */
export class D1CrmSettings implements CrmSettingsStore {
  constructor(private readonly db: D1Database) {}

  async load(): Promise<CrmSettings> {
    const [columns, stages] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare(
        "SELECT key, label, version FROM crm_board_columns ORDER BY sort_order, key LIMIT 20",
      ),
      this.db.prepare(
        `SELECT key, label, board_column_key AS columnKey, version FROM crm_stages
         ORDER BY sort_order LIMIT 50`,
      ),
    ]);
    return {
      columns: (columns?.results ?? []) as CrmSettings["columns"],
      stages: (stages?.results ?? []) as CrmSettings["stages"],
    };
  }

  /** Nama yang baru dipakai tahap lain di saat bersamaan juga membatalkan penyimpanan. */
  async updateStage(
    { key, version, label, columnKey, changed }: StageChange,
    actor: Actor,
    at: number,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.db
          .prepare(
            `UPDATE crm_stages SET label = ?, board_column_key = ?, version = version + 1
             WHERE key = ? AND version = ? AND NOT ${SAME_NAME("crm_stages")}`,
          )
          .bind(label, columnKey, key, version, key, label),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "crm-stage.updated",
          entityType: "crm-stage",
          entityId: key,
          metadata: { label, fields: changed },
          at,
        }),
      )
      .commit();
  }

  async updateColumn(
    { key, version, label }: { key: string; version: number; label: string },
    actor: Actor,
    at: number,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.db
          .prepare(
            `UPDATE crm_board_columns SET label = ?, version = version + 1
             WHERE key = ? AND version = ? AND NOT ${SAME_NAME("crm_board_columns")}`,
          )
          .bind(label, key, version, key, label),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "crm-column.updated",
          entityType: "crm-column",
          entityId: key,
          metadata: { label },
          at,
        }),
      )
      .commit();
  }

  /**
   * Semua urutan ditulis sekaligus. Syarat pertamanya memastikan setiap versi masih sama; tanpa itu
   * sebagian kolom bisa tertulis dan sebagian tidak.
   */
  async orderColumns(columns: OrderCrmColumns["columns"], actor: Actor, at: number): Promise<void> {
    const wanted = JSON.stringify(columns);
    const work = new D1UnitOfWork(this.db)
      .add(
        this.db
          .prepare(
            `SELECT CASE WHEN (
               SELECT COUNT(*) FROM json_each(?) w JOIN crm_board_columns c
                 ON c.key = json_extract(w.value, '$.key')
                 AND c.version = json_extract(w.value, '$.version')
             ) = (SELECT COUNT(*) FROM crm_board_columns) THEN 1 ELSE json('stale_version') END`,
          )
          .bind(wanted),
      )
      .add(
        this.db
          .prepare(
            `UPDATE crm_board_columns SET version = version + 1, sort_order = (
               SELECT w.key + 1 FROM json_each(?) w
               WHERE json_extract(w.value, '$.key') = crm_board_columns.key)`,
          )
          .bind(wanted),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "crm-column.reordered",
          entityType: "crm-column",
          entityId: "all",
          at,
        }),
      );
    try {
      await work.commit();
    } catch (error) {
      if (error instanceof Error && /malformed JSON/i.test(error.message))
        throw new StaleVersionError({ cause: error });
      throw error;
    }
  }
}
