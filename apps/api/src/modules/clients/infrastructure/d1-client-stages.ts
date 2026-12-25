import type { ClientStageKey, ClientStages } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import type { ClientStageState, ClientStageStore, StageHistory } from "../application/ports";
import type { StageEntry } from "../domain/client";
import { type StageKey, stageId } from "../domain/stages";

const HISTORY_LIMIT = 100;

/** "Pernah Akad" dihitung sejak terakhir dibuka dari Tidak lanjut, menurut `rowid`, seperti triggernya. */
const STATE = `SELECT c.version, s.key AS stage, c.archived_at, EXISTS (
    SELECT 1 FROM client_stage_history agreed
    WHERE agreed.client_id = c.id AND agreed.to_stage_id = 'stage-agreement'
      AND agreed.rowid > COALESCE((
        SELECT MAX(reopened.rowid) FROM client_stage_history reopened
        WHERE reopened.client_id = c.id AND reopened.from_stage_id = 'stage-lost'), 0)
  ) AS has_agreement
  FROM clients c JOIN crm_stages s ON s.id = c.crm_stage_id WHERE c.id = ? LIMIT 1`;

type StateRow = {
  version: number;
  stage: StageKey;
  archived_at: number | null;
  has_agreement: number;
};
const toState = (row: StateRow): ClientStageState => ({
  version: row.version,
  stage: row.stage,
  archivedAt: row.archived_at,
  hasAgreement: row.has_agreement === 1,
});

/**
 * Penolakan trigger 0007 dan 0009 atas aturan yang juga diperiksa `assertMove`. Tahap asal dan arsip
 * tidak perlu di sini: penjaga versinya sudah membatalkan batch lebih dulu.
 */
function refusalOf(error: unknown): Error | null {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("agreement_required"))
    return new BusinessRuleError("Klien harus melewati Akad lebih dulu.", { cause: error });
  if (message.includes("reopen_must_start_early"))
    return new BusinessRuleError("Klien ini hanya bisa dibuka kembali ke tahap awal.", {
      cause: error,
    });
  return null;
}

export class D1ClientStages implements ClientStageStore {
  constructor(private readonly db: D1Database) {}

  async findState(clientId: string): Promise<ClientStageState | null> {
    const row = await this.db.prepare(STATE).bind(clientId).first<StateRow>();
    return row && toState(row);
  }

  async findHistory(
    clientId: string,
    { withReason }: { withReason: boolean },
  ): Promise<StageHistory | null> {
    const [state, history, labels] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare(STATE).bind(clientId),
      this.db
        .prepare(
          `SELECT h.id, f.key AS from_key, f.label AS from_label, t.key AS to_key,
             t.label AS to_label, h.changed_at, ${withReason ? "h.reason," : ""}
             (SELECT full_name FROM users WHERE id = h.changed_by) AS changed_by
           FROM client_stage_history h
           JOIN crm_stages t ON t.id = h.to_stage_id
           LEFT JOIN crm_stages f ON f.id = h.from_stage_id
           WHERE h.client_id = ? ORDER BY h.rowid DESC LIMIT ?`,
        )
        .bind(clientId, HISTORY_LIMIT),
      this.db.prepare("SELECT key, label FROM crm_stages LIMIT 50"),
    ]);
    const found = state?.results[0] as StateRow | undefined;
    if (!found) return null;
    return {
      state: toState(found),
      history: ((history?.results ?? []) as HistoryRow[]).map(toEntry),
      labels: new Map(
        ((labels?.results ?? []) as { key: string; label: string }[]).map(({ key, label }) => [
          key,
          label,
        ]),
      ),
    };
  }

  /**
   * Versi, riwayat, dan audit dalam satu batch. Tahap dan alasan tidak lanjut di `clients` tidak
   * ditulis di sini: trigger menurunkannya dari baris riwayat yang baru.
   */
  async move(
    { entry, version }: { entry: StageEntry & { from: StageKey }; version: number },
    actor: Actor,
  ): Promise<void> {
    const { id, clientId, from, to, reason, changedBy, changedAt } = entry;
    const work = new D1UnitOfWork(this.db)
      .addVersioned(
        this.db
          .prepare(
            `UPDATE clients SET version = version + 1, updated_at = ?
             WHERE id = ? AND version = ? AND crm_stage_id = ? AND archived_at IS NULL`,
          )
          .bind(changedAt, clientId, version, stageId(from)),
      )
      .add(
        this.db
          .prepare(
            `INSERT INTO client_stage_history
               (id, client_id, from_stage_id, to_stage_id, reason, changed_by, changed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(id, clientId, stageId(from), stageId(to), reason, changedBy, changedAt),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "client.stage-changed",
          entityType: "client",
          entityId: clientId,
          // Alasannya hanya ada di riwayat klien (PHASE_4_PLAN 2C).
          metadata: { from, to },
          at: changedAt,
        }),
      );
    try {
      await work.commit();
    } catch (error) {
      throw refusalOf(error) ?? error;
    }
  }
}

type HistoryRow = {
  id: string;
  from_key: ClientStageKey | null;
  from_label: string | null;
  to_key: ClientStageKey;
  to_label: string;
  changed_at: number;
  changed_by: string | null;
  reason?: string | null;
};
const toEntry = (row: HistoryRow): ClientStages["history"][number] => ({
  id: row.id,
  from: row.from_key === null ? null : { key: row.from_key, label: String(row.from_label) },
  to: { key: row.to_key, label: row.to_label },
  changedBy: row.changed_by,
  changedAt: new Date(row.changed_at).toISOString(),
  ...(row.reason === undefined ? {} : { reason: row.reason }),
});
