import type { BoardCard, BoardColumns, BoardData, CrmBoardReader } from "../application/ports";
import { isOnBoard, STAGES, stageId } from "../domain/stages";
import { IS_ACTIVE, MARKER_COLUMNS } from "./d1-client-follow-ups";

const ON_BOARD = STAGES.map(({ key }) => key).filter(isOnBoard);
const CARD = `c.id, c.code, c.business_name AS businessName, c.version,
    c.created_at AS createdAt, (SELECT full_name FROM users WHERE id = c.pic_user_id) AS pic`;

/** Tanpa hak atas catatan klien, follow up tidak di-`SELECT`. */
const cardColumns = (withFollowUps: boolean) =>
  withFollowUps ? `${CARD}, ${MARKER_COLUMNS}` : CARD;

/**
 * Kartu satu tahap (?1). Berhenti di batasnya lewat `ix_clients_stage`, jadi tahap yang ramai tidak
 * dibaca seluruhnya. Letak tahap bisa diatur, jadi batas kolomnya dicari di sini: ?2 berisi batas
 * per kolom, dan ?3 dipakai untuk kolom yang tidak disebut.
 */
export const cardsSql = (withFollowUps: boolean) => `SELECT ${cardColumns(withFollowUps)}
  FROM clients c WHERE c.crm_stage_id = ?1 AND c.archived_at IS NULL
  ORDER BY c.created_at DESC, c.id
  LIMIT COALESCE((SELECT j.value FROM crm_stages s JOIN json_each(?2) j ON j.key = s.board_column_key
    WHERE s.id = ?1), ?3)`;

/** Kartu yang diminta tetap tampil. Yang terarsip tidak ikut; tahap akhir tidak punya kolom. */
const keptSql = (
  withFollowUps: boolean,
) => `SELECT ${cardColumns(withFollowUps)}, c.crm_stage_id AS stageId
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

/** Klien di papan yang belum punya follow up sama sekali. */
export const NEVER_FOLLOWED_UP = `SELECT COUNT(*) AS n FROM clients c
  WHERE c.archived_at IS NULL AND c.crm_stage_id NOT IN ('stage-completed', 'stage-lost')
    AND NOT EXISTS (SELECT 1 FROM client_followups f WHERE f.client_id = c.id)`;

/** Klien yang berhenti tidak punya follow up aktif (migration 0010), jadi tidak perlu digabung. */
export const OVERDUE = `SELECT COUNT(*) AS n FROM client_followups f
  WHERE ${IS_ACTIVE} AND f.due_on < ?`;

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

  async load(...[newSince, view]: Parameters<CrmBoardReader["load"]>) {
    const { size, more, keep, withFollowUps, today } = view;
    const figures = withFollowUps
      ? [this.db.prepare(NEVER_FOLLOWED_UP), this.db.prepare(OVERDUE).bind(today)]
      : [];
    const [columns, totals, reached, added, kept, ...rest] = await this.db.batch<
      Record<string, unknown>
    >([
      this.db.prepare("SELECT key, label FROM crm_board_columns ORDER BY sort_order, key LIMIT 20"),
      this.db.prepare(TOTALS),
      this.db.prepare(REACHED),
      this.db.prepare(NEW_SINCE).bind(newSince),
      this.kept(keep, withFollowUps),
      ...figures,
      ...this.cards(more, size, withFollowUps),
    ]);
    const board = boardColumns(columns, totals, kept, rest.slice(figures.length));
    return {
      ...board,
      figures: {
        newThisWeek: countOf(added),
        agreement: {
          reached: countOf(reached),
          total: board.stages.reduce((sum, { total }) => sum + total, 0),
        },
        ...(withFollowUps && {
          followUps: { never: countOf(rest[0]), overdue: countOf(rest[1]) },
        }),
      },
    };
  }

  async loadColumn(
    ...[key, { limit, keep, withFollowUps }]: Parameters<CrmBoardReader["loadColumn"]>
  ) {
    const [columns, totals, kept, ...cards] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare("SELECT key, label FROM crm_board_columns WHERE key = ? LIMIT 1").bind(key),
      this.db.prepare(COLUMN_TOTALS).bind(key),
      this.kept(keep, withFollowUps),
      ...this.cards({ [key]: limit }, 0, withFollowUps),
    ]);
    return boardColumns(columns, totals, kept, cards);
  }

  private kept(ids: readonly string[], withFollowUps: boolean) {
    return this.db.prepare(keptSql(withFollowUps)).bind(JSON.stringify(ids));
  }

  private cards(
    limits: Readonly<Record<string, number>>,
    otherwise: number,
    withFollowUps: boolean,
  ) {
    const byColumn = JSON.stringify(limits);
    return ON_BOARD.map((key) =>
      this.db.prepare(cardsSql(withFollowUps)).bind(stageId(key), byColumn, otherwise),
    );
  }
}
