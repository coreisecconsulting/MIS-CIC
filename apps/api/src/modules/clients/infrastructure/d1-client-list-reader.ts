import {
  type ClientFilterOptions,
  type ClientPage,
  type ClientSearch,
  type ClientSummary,
  phoneSearchDigits,
} from "@cic/contracts";
import type { ClientListReader } from "../application/ports";
import { markerOf } from "../domain/follow-ups";
import { isOnBoard, type StageKey } from "../domain/stages";
import { MARKER_COLUMNS, type MarkerRow } from "./d1-client-follow-ups";

/** Selalu diakhiri `c.id`, supaya urutan pasti dan baris tidak berpindah antarhalaman. */
const SORTS: Record<ClientSearch["sort"], string> = {
  "createdAt:desc": "c.created_at DESC, c.id",
  "createdAt:asc": "c.created_at, c.id",
  "name:asc": "c.business_name COLLATE NOCASE, c.id",
  "name:desc": "c.business_name COLLATE NOCASE DESC, c.id",
  "stage:asc":
    "(SELECT sort_order FROM crm_stages WHERE id = c.crm_stage_id), c.created_at DESC, c.id",
};

type Statement = { sql: string; args: (string | number)[] };
/**
 * Tanpa hak atas identitas, nama pemilik tidak di-`SELECT` dan tidak ikut dicari. Tanpa hak atas
 * catatan, begitu juga follow up.
 */
type Scope = { seesOwner: boolean; seesFollowUps?: boolean };

function filtersOf(search: ClientSearch, { seesOwner }: Scope): Statement {
  const where = [
    search.archive === "active" ? "c.archived_at IS NULL" : "c.archived_at IS NOT NULL",
  ];
  const args: string[] = [];
  const add = (sql: string, value: string) => {
    if (!value) return;
    where.push(sql);
    args.push(value);
  };
  add("c.crm_stage_id IN (SELECT id FROM crm_stages WHERE client_status = ?)", search.status);
  add("c.qualification = ?", search.qualification);
  add("c.sector_option_id = ?", search.sector);
  add("c.intake_source_id = ?", search.source);
  add("c.pic_user_id = ?", search.pic);
  add("c.city_code IN (SELECT code FROM cities WHERE province_code = ?)", search.province);

  if (search.q) {
    const columns = ["c.business_name", "c.code", ...(seesOwner ? ["c.owner_name"] : [])];
    const matches = columns.map((column) => `instr(lower(${column}), lower(?)) > 0`);
    args.push(...columns.map(() => search.q));
    const digits = seesOwner ? phoneSearchDigits(search.q) : null;
    if (digits) {
      matches.push("instr(c.owner_phone_e164, ?) > 0");
      args.push(digits);
    }
    where.push(`(${matches.join(" OR ")})`);
  }
  return { sql: where.join(" AND "), args };
}

/** Diekspor supaya test memeriksa rencana query yang benar-benar dipakai. */
export function searchStatements(
  search: ClientSearch,
  scope: Scope,
): { rows: Statement; stages: Statement } {
  const filters = filtersOf(search, scope);
  const inStage = search.stage
    ? " AND c.crm_stage_id = (SELECT id FROM crm_stages WHERE key = ?)"
    : "";
  const order = SORTS[search.sort];
  return {
    // Halaman dipilih lebih dulu, lalu nama-namanya dibaca untuk paling banyak 50 baris.
    rows: {
      sql: `WITH picked AS (
         SELECT c.id FROM clients c WHERE ${filters.sql}${inStage}
         ORDER BY ${order} LIMIT ? OFFSET ?
       )
       SELECT c.id, c.code, c.business_name, ${scope.seesOwner ? "c.owner_name," : ""}
         ${scope.seesFollowUps ? `${MARKER_COLUMNS},` : ""}
         (SELECT label FROM master_options WHERE id = c.sector_option_id) AS sector,
         (SELECT name FROM cities WHERE code = c.city_code) AS city,
         (SELECT full_name FROM users WHERE id = c.pic_user_id) AS pic,
         s.key AS stage_key, s.label AS stage_label, s.client_status,
         c.qualification, c.created_at, c.archived_at
       FROM picked JOIN clients c ON c.id = picked.id JOIN crm_stages s ON s.id = c.crm_stage_id
       ORDER BY ${order}`,
      args: [
        ...filters.args,
        ...(search.stage ? [search.stage] : []),
        search.pageSize,
        (search.page - 1) * search.pageSize,
      ],
    },
    // Tanpa saringan tahap, supaya jumlah tahap lain tetap terlihat. Jumlah barisnya juga dari sini.
    stages: {
      sql: `SELECT s.key, COALESCE(n.total, 0) AS total
       FROM crm_stages s LEFT JOIN (
         SELECT c.crm_stage_id, COUNT(*) AS total FROM clients c WHERE ${filters.sql}
         GROUP BY c.crm_stage_id
       ) n ON n.crm_stage_id = s.id
       ORDER BY s.sort_order LIMIT 50`,
      args: filters.args,
    },
  };
}

type Row = {
  id: string;
  code: string;
  business_name: string;
  owner_name?: string;
  sector: string | null;
  city: string | null;
  pic: string | null;
  stage_key: StageKey;
  stage_label: string;
  client_status: ClientSummary["status"];
  qualification: ClientSummary["qualification"];
  created_at: number;
  archived_at: number | null;
} & MarkerRow;

/** Tidak ada bila tidak dibaca, dan null untuk klien yang tidak lagi berjalan. */
function followUpOf(row: Row, today: string): Pick<ClientSummary, "followUp"> {
  if (row.hasFollowUp === undefined) return {};
  if (row.archived_at !== null || !isOnBoard(row.stage_key)) return { followUp: null };
  const state = { activeDueOn: row.activeDueOn ?? null, hasAny: row.hasFollowUp === 1 };
  return { followUp: markerOf(state, today) };
}

const toSummary = (row: Row, today: string): ClientSummary => ({
  id: row.id,
  code: row.code,
  businessName: row.business_name,
  ...(row.owner_name === undefined ? {} : { ownerName: row.owner_name }),
  sector: row.sector,
  city: row.city,
  pic: row.pic,
  ...followUpOf(row, today),
  stage: { key: row.stage_key, label: row.stage_label },
  status: row.client_status,
  qualification: row.qualification,
  createdAt: new Date(row.created_at).toISOString(),
  archivedAt: row.archived_at === null ? null : new Date(row.archived_at).toISOString(),
});

export class D1ClientListReader implements ClientListReader {
  constructor(private readonly db: D1Database) {}

  async search(search: ClientSearch, scope: Scope & { today: string }): Promise<ClientPage> {
    const { rows, stages } = searchStatements(search, scope);
    const [found, counted] = await this.db.batch<Record<string, unknown>>(
      [rows, stages].map(({ sql, args }) => this.db.prepare(sql).bind(...args)),
    );
    const stageCounts = (counted?.results ?? []) as ClientPage["stageCounts"];
    const total = stageCounts
      .filter(({ key }) => !search.stage || key === search.stage)
      .reduce((sum, stage) => sum + stage.total, 0);
    return {
      data: ((found?.results ?? []) as Row[]).map((row) => toSummary(row, scope.today)),
      meta: { page: search.page, pageSize: search.pageSize, total },
      stageCounts,
    };
  }

  async listFilterOptions(): Promise<ClientFilterOptions> {
    const [stages, sectors, sources, pics] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare("SELECT key AS id, label FROM crm_stages ORDER BY sort_order LIMIT 50"),
      this.db.prepare(
        `SELECT id, label FROM master_options WHERE set_key = 'business_sector' AND is_active = 1
         ORDER BY sort_order, id LIMIT 200`,
      ),
      this.db.prepare(
        "SELECT id, label FROM intake_sources WHERE is_active = 1 ORDER BY rowid LIMIT 100",
      ),
      // Hanya yang benar-benar menjadi PIC, juga bila akunnya sudah nonaktif.
      this.db.prepare(
        `SELECT id, full_name AS label FROM users
         WHERE id IN (SELECT pic_user_id FROM clients WHERE pic_user_id IS NOT NULL)
         ORDER BY full_name, id LIMIT 200`,
      ),
    ]);
    const choices = (result: D1Result | undefined) =>
      (result?.results ?? []) as ClientFilterOptions["stages"];
    return {
      stages: choices(stages),
      sectors: choices(sectors),
      sources: choices(sources),
      pics: choices(pics),
    };
  }
}
