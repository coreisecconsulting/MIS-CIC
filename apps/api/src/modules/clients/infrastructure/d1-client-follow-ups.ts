import type { FollowUp } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ConflictError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { ACTIVE_CENTRAL_USER } from "../../identity/public";
import { ALREADY_ACTIVE, CLIENT_CLOSED } from "../application/follow-ups";
import type {
  FollowUpCompletion,
  FollowUpContext,
  FollowUpEntry,
  FollowUpStore,
  FoundFollowUps,
} from "../application/ports";
import { isOnBoard, type StageKey } from "../domain/stages";

const HISTORY_LIMIT = 100;
export const IS_ACTIVE = "f.done_at IS NULL AND f.stopped_at IS NULL";

/** Untuk penanda di daftar dan papan: dua pembacaan index per klien, tanpa query tersendiri. */
export const MARKER_COLUMNS = `(SELECT f.due_on FROM client_followups f
      WHERE f.client_id = c.id AND ${IS_ACTIVE}) AS activeDueOn,
    EXISTS (SELECT 1 FROM client_followups f WHERE f.client_id = c.id) AS hasFollowUp`;
export type MarkerRow = { activeDueOn?: string | null; hasFollowUp?: number };

const CLIENT = `SELECT c.archived_at AS archivedAt, s.key AS stage, c.pic_user_id AS picId
  FROM clients c JOIN crm_stages s ON s.id = c.crm_stage_id WHERE c.id = ? LIMIT 1`;
type ClientRow = { archivedAt: number | null; stage: StageKey; picId: string | null };
const isOpen = ({ archivedAt, stage }: ClientRow) => archivedAt === null && isOnBoard(stage);

export class D1ClientFollowUps implements FollowUpStore {
  constructor(private readonly db: D1Database) {}

  async find(
    clientId: string,
    { withPics }: { withPics: boolean },
  ): Promise<FoundFollowUps | null> {
    const [client, items, pics] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare(CLIENT).bind(clientId),
      this.db
        .prepare(
          `SELECT f.id, f.due_on, f.channel, f.summary, f.next_action, f.no_next_reason,
             f.done_at, f.stopped_at, f.created_at, f.pic_user_id,
             (SELECT full_name FROM users WHERE id = f.pic_user_id) AS pic,
             (SELECT full_name FROM users WHERE id = f.created_by) AS created_by
           FROM client_followups f WHERE f.client_id = ?
           ORDER BY (${IS_ACTIVE}) DESC, f.rowid DESC LIMIT ?`,
        )
        .bind(clientId, HISTORY_LIMIT + 1),
      ...(withPics
        ? [
            this.db.prepare(
              `SELECT u.id, u.full_name AS label FROM users u WHERE ${ACTIVE_CENTRAL_USER}
               ORDER BY u.full_name, u.id LIMIT 200`,
            ),
          ]
        : []),
    ]);
    const row = client?.results[0] as ClientRow | undefined;
    if (!row) return null;
    const followUps = ((items?.results ?? []) as Row[]).map(toFollowUp);
    return {
      isOpen: isOpen(row),
      clientPicId: row.picId,
      active: followUps.find(({ state }) => state === "active") ?? null,
      history: followUps.filter(({ state }) => state !== "active").slice(0, HISTORY_LIMIT),
      pics: (pics?.results ?? []) as FoundFollowUps["pics"],
    };
  }

  async findContext(
    clientId: string,
    { picUserId, followUpId = null }: { picUserId: string | null; followUpId?: string | null },
  ): Promise<FollowUpContext | null> {
    const [client, state] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare(CLIENT).bind(clientId),
      this.db
        .prepare(
          `SELECT EXISTS (SELECT 1 FROM client_followups f WHERE f.client_id = ?1 AND ${IS_ACTIVE})
               AS hasActive,
             EXISTS (SELECT 1 FROM users u WHERE u.id = ?2 AND ${ACTIVE_CENTRAL_USER}) AS hasPic,
             (SELECT CASE WHEN ${IS_ACTIVE} THEN 'active' ELSE 'closed' END
               FROM client_followups f WHERE f.id = ?3 AND f.client_id = ?1) AS followUp`,
        )
        .bind(clientId, picUserId, followUpId),
    ]);
    const row = client?.results[0] as ClientRow | undefined;
    if (!row) return null;
    const found = state?.results[0] as {
      hasActive: number;
      hasPic: number;
      followUp: "active" | "closed" | null;
    };
    return {
      isOpen: isOpen(row),
      hasActive: found.hasActive === 1,
      hasPic: found.hasPic === 1,
      followUp: found.followUp ?? "missing",
    };
  }

  async schedule(entry: FollowUpEntry, actor: Actor): Promise<void> {
    await this.#commit(this.#insert(new D1UnitOfWork(this.db), entry, actor));
  }

  /** Penyelesaian lebih dulu, supaya index unik menerima jadwal berikutnya. */
  async complete(
    { id, clientId, channel, summary, nextAction, noNextReason, doneAt, next }: FollowUpCompletion,
    actor: Actor,
  ): Promise<void> {
    const work = new D1UnitOfWork(this.db)
      .addVersioned(
        this.db
          .prepare(
            `UPDATE client_followups
             SET done_at = ?, channel = ?, summary = ?, next_action = ?, no_next_reason = ?
             WHERE id = ? AND client_id = ? AND done_at IS NULL AND stopped_at IS NULL`,
          )
          .bind(doneAt, channel, summary, nextAction, noNextReason, id, clientId),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "client.followup-completed",
          entityType: "client",
          entityId: clientId,
          // Isinya hanya ada di follow up-nya (PHASE_4_PLAN 2C).
          metadata: { hasNext: next !== null },
          at: doneAt,
        }),
      );
    await this.#commit(next ? this.#insert(work, next, actor) : work);
  }

  /** PIC diperiksa lagi di dalam batch. Klien yang sudah berhenti ditolak trigger. */
  #insert(work: D1UnitOfWork, entry: FollowUpEntry, actor: Actor): D1UnitOfWork {
    const { id, clientId, dueOn, picUserId, createdAt } = entry;
    return work
      .addVersioned(
        this.db
          .prepare(
            `INSERT INTO client_followups (id, client_id, pic_user_id, due_on, created_by, created_at)
             SELECT ?, ?, u.id, ?, ?, ? FROM users u WHERE u.id = ? AND ${ACTIVE_CENTRAL_USER}`,
          )
          .bind(id, clientId, dueOn, actor.userId, createdAt, picUserId),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "client.followup-created",
          entityType: "client",
          entityId: clientId,
          at: createdAt,
        }),
      );
  }

  async #commit(work: D1UnitOfWork): Promise<void> {
    try {
      await work.commit();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("followup_client_closed"))
        throw new BusinessRuleError(CLIENT_CLOSED, { cause: error });
      if (/UNIQUE.*client_followups\.client_id/.test(message))
        throw new ConflictError(ALREADY_ACTIVE, { cause: error });
      throw error;
    }
  }
}

type Row = {
  id: string;
  due_on: string;
  channel: FollowUp["channel"];
  summary: string | null;
  next_action: string | null;
  no_next_reason: string | null;
  done_at: number | null;
  stopped_at: number | null;
  created_at: number;
  pic_user_id: string;
  pic: string;
  created_by: string;
};

function toFollowUp(row: Row): FollowUp {
  const closedAt = row.done_at ?? row.stopped_at;
  return {
    id: row.id,
    state: row.done_at !== null ? "done" : row.stopped_at !== null ? "stopped" : "active",
    dueOn: row.due_on,
    pic: { id: row.pic_user_id, label: row.pic },
    channel: row.channel,
    summary: row.summary,
    nextAction: row.next_action,
    noNextReason: row.no_next_reason,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    closedAt: closedAt === null ? null : new Date(closedAt).toISOString(),
  };
}
