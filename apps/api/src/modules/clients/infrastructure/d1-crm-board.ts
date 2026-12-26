import type { BoardCard, BoardColumns, BoardData, CrmBoardReader } from "../application/ports";
import { isOnBoard, STAGES, stageId } from "../domain/stages";

const ON_BOARD = STAGES.map(({ key }) => key).filter(isOnBoard);
const CARD = `c.id, c.code, c.business_name AS businessName, c.version,
    c.created_at AS createdAt, (SELECT full_name FROM users WHERE id = c.pic_user_id) AS pic`;

/**
 * Kartu satu tahap (?1). Berhenti di batasnya lewat `ix_clients_stage`, jadi tahap yang ramai tidak
 * dibaca seluruhnya. Letak tahap bisa diatur, jadi batas kolomnya dicari di sini: ?2 berisi batas
 * per kolom, dan ?3 dipakai untuk kolom yang tidak disebut.
 */
export const CARDS = `SELECT ${CARD}
  FROM clients c WHERE c.crm_stage_id = ?1 AND c.archived_at IS NULL
  ORDER BY c.created_at DESC, c.id
  LIMIT COALESCE((SELECT j.value FROM crm_stages s JOIN json_each(?2) j ON j.key = s.board_column_key
    WHERE s.id = ?1), ?3)`;

/** Kartu yang diminta tetap tampil. Yang terarsip tidak ikut; tahap akhir tidak punya kolom. */
export const KEPT = `SELECT ${CARD}, c.crm_stage_id AS stageId
  FROM clients c WHERE c.id IN (SELECT value FROM json_each(?)) AND c.archived_at IS NULL LIMIT 20`;

export const TOTALS = `SELECT s.key, s.label, s.board_column_key AS columnKey,
    COALESCE(n.total, 0) AS total
  FROM crm_stages s LEFT JOIN (
    SELECT crm_stage_id, COUNT(*) AS total FROM clients WHERE archived_at IS NULL
    GROUP BY crm_stage_id
  ) n ON n.crm_stage_id = s.id
  ORDER BY s.sort_order LIMIT 50`;

/** Semua nama tahap, untuk tujuan tombol Maju, tetapi hanya tahap di kolom ini yang dihitung. */
export const COLUMN_TOTALS = `SELECT s.key, s.label, s.board_column_key AS columnKey,
    CASE WHEN s.board_column_key = ? THEN
      (SELECT COUNT(*) FROM clients WHERE crm_stage_id = s.id AND archived_at IS NULL)
    ELSE 0 END AS total
  FROM crm_stages s ORDER BY s.sort_order LIMIT 50`;

/** Pernah mencapai Akad menurut riwayat, juga bila sudah mundur atau tidak lanjut (2E). */
export const REACHED = `SELECT COUNT(*) AS n FROM (
    SELECT DISTINCT client_id FROM client_stage_history WHERE to_stage_id = 'stage-agreement'
  ) reached JOIN clients c ON c.id = reached.client_id WHERE c.archived_at IS NULL`;

export const NEW_SINCE =
  "SELECT COUNT(*) AS n FROM clients WHERE archived_at IS NULL AND created_at >= ?";

type Rows = D1Result<Record<string, unknown>> | undefined;
type StageRow = Omit<BoardData["stages"][number], "cards">;

const countOf = (result: Rows) => Number(result?.results[0]?.n ?? 0);

function boardColumns(columns: Rows, totals: Rows, kept: Rows, cards: Rows[]): BoardColumns {
  const keys = new Map(STAGES.map(({ key }) => [stageId(key), key]));
  return {
    columns: (columns?.results ?? []) as BoardData["columns"],
    stages: ((totals?.results ?? []) as StageRow[]).map((stage) => ({
      ...stage,
      // Tahap akhir tidak punya kartu di sini, jadi tidak ikut ke papan.
      cards: (cards[ON_BOARD.indexOf(stage.key)]?.results ?? []) as BoardCard[],
    })),
    kept: ((kept?.results ?? []) as (BoardCard & { stageId: string })[]).flatMap(
      ({ stageId: id, ...card }) => {
        const stage = keys.get(id);
        return stage ? [{ ...card, stage }] : [];
      },
    ),
  };
}

export class D1CrmBoard implements CrmBoardReader {
  constructor(private readonly db: D1Database) {}

  async load(...[newSince, { size, more, keep }]: Parameters<CrmBoardReader["load"]>) {
    const [columns, totals, reached, added, kept, ...cards] = await this.db.batch<
      Record<string, unknown>
    >([
      this.db.prepare("SELECT key, label FROM crm_board_columns ORDER BY sort_order, key LIMIT 20"),
      this.db.prepare(TOTALS),
      this.db.prepare(REACHED),
      this.db.prepare(NEW_SINCE).bind(newSince),
      this.kept(keep),
      ...this.cards(more, size),
    ]);
    const board = boardColumns(columns, totals, kept, cards);
    return {
      ...board,
      figures: {
        newThisWeek: countOf(added),
        agreement: {
          reached: countOf(reached),
          total: board.stages.reduce((sum, { total }) => sum + total, 0),
        },
      },
    };
  }

  async loadColumn(...[key, { limit, keep }]: Parameters<CrmBoardReader["loadColumn"]>) {
    const [columns, totals, kept, ...cards] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare("SELECT key, label FROM crm_board_columns WHERE key = ? LIMIT 1").bind(key),
      this.db.prepare(COLUMN_TOTALS).bind(key),
      this.kept(keep),
      ...this.cards({ [key]: limit }, 0),
    ]);
    return boardColumns(columns, totals, kept, cards);
  }

  private kept(ids: readonly string[]) {
    return this.db.prepare(KEPT).bind(JSON.stringify(ids));
  }

  private cards(limits: Readonly<Record<string, number>>, otherwise: number) {
    const byColumn = JSON.stringify(limits);
    return ON_BOARD.map((key) => this.db.prepare(CARDS).bind(stageId(key), byColumn, otherwise));
  }
}
