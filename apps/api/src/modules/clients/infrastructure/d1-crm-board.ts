import { CRM_COLUMN_LIMIT } from "@cic/contracts";
import type { BoardCard, BoardData, CrmBoardReader } from "../application/ports";
import { isOnBoard, STAGES, stageId } from "../domain/stages";

const ON_BOARD = STAGES.map(({ key }) => key).filter(isOnBoard);

/** Berhenti di batasnya lewat `ix_clients_stage`, jadi tahap yang ramai tidak dibaca seluruhnya. */
export const CARDS = `SELECT c.id, c.code, c.business_name AS businessName, c.version,
    c.created_at AS createdAt, (SELECT full_name FROM users WHERE id = c.pic_user_id) AS pic
  FROM clients c WHERE c.crm_stage_id = ? AND c.archived_at IS NULL
  ORDER BY c.created_at DESC, c.id LIMIT ?`;

export const TOTALS = `SELECT s.key, s.label, s.board_column_key AS columnKey,
    COALESCE(n.total, 0) AS total
  FROM crm_stages s LEFT JOIN (
    SELECT crm_stage_id, COUNT(*) AS total FROM clients WHERE archived_at IS NULL
    GROUP BY crm_stage_id
  ) n ON n.crm_stage_id = s.id
  ORDER BY s.sort_order LIMIT 50`;

/** Pernah mencapai Akad menurut riwayat, juga bila sudah mundur atau tidak lanjut (2E). */
export const REACHED = `SELECT COUNT(*) AS n FROM (
    SELECT DISTINCT client_id FROM client_stage_history WHERE to_stage_id = 'stage-agreement'
  ) reached JOIN clients c ON c.id = reached.client_id WHERE c.archived_at IS NULL`;

export const NEW_SINCE =
  "SELECT COUNT(*) AS n FROM clients WHERE archived_at IS NULL AND created_at >= ?";

type StageRow = Omit<BoardData["stages"][number], "cards">;

export class D1CrmBoard implements CrmBoardReader {
  constructor(private readonly db: D1Database) {}

  async load(newSince: number): Promise<BoardData> {
    const [columns, totals, reached, added, ...cards] = await this.db.batch<
      Record<string, unknown>
    >([
      this.db.prepare("SELECT key, label FROM crm_board_columns ORDER BY sort_order, key LIMIT 20"),
      this.db.prepare(TOTALS),
      this.db.prepare(REACHED),
      this.db.prepare(NEW_SINCE).bind(newSince),
      ...ON_BOARD.map((key) => this.db.prepare(CARDS).bind(stageId(key), CRM_COLUMN_LIMIT)),
    ]);
    const stages = (totals?.results ?? []) as StageRow[];
    const count = (result: D1Result | undefined) =>
      Number((result?.results[0] as { n: number } | undefined)?.n ?? 0);
    return {
      columns: (columns?.results ?? []) as BoardData["columns"],
      stages: stages.map((stage) => ({
        ...stage,
        // Tahap akhir tidak punya kartu di sini, jadi tidak ikut ke papan.
        cards: (cards[ON_BOARD.indexOf(stage.key)]?.results ?? []) as BoardCard[],
      })),
      figures: {
        newThisWeek: count(added),
        agreement: {
          reached: count(reached),
          total: stages.reduce((sum, { total }) => sum + total, 0),
        },
      },
    };
  }
}
