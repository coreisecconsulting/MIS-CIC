import type {
  ConsultantExportQuery,
  ConsultantFilterOption,
  ConsultantListQuery,
  ConsultantSummary,
  Page,
} from "@cic/contracts";
import type { ConsultantListReader } from "../application/ports";

type Sort = ConsultantListQuery["sort"];
export type Joined = "users" | "cities" | "provinces" | "cohort";

const JOINS: Record<Joined, string> = {
  users: "JOIN users u ON u.id = c.user_id",
  cities: "JOIN cities ci ON ci.code = c.city_code",
  provinces: "JOIN provinces p ON p.code = ci.province_code",
  cohort: "JOIN master_options cohort ON cohort.id = c.cohort_option_id",
};
const JOIN_ORDER = Object.keys(JOINS) as Joined[];

/** Selalu diakhiri `c.id`, supaya urutan pasti dan baris tidak berpindah antarhalaman. */
export const SORTS: Record<Sort, { order: string; joins: Joined[] }> = {
  "name:asc": { order: "u.full_name COLLATE NOCASE, c.id", joins: ["users"] },
  "name:desc": { order: "u.full_name COLLATE NOCASE DESC, c.id", joins: ["users"] },
  "cohort:asc": {
    order: "cohort.sort_order, cohort.id, u.full_name COLLATE NOCASE, c.id",
    joins: ["users", "cohort"],
  },
  "province:asc": {
    order: "p.name, u.full_name COLLATE NOCASE, c.id",
    joins: ["users", "cities", "provinces"],
  },
  "createdAt:desc": { order: "c.created_at DESC, c.id", joins: [] },
};

/** Nomor WA disimpan sebagai +62812…; orang mencarinya sebagai 0812…, 62812…, atau 812…. */
function phoneDigits(q: string): string | null {
  const compact = q.replace(/[\s\-.()]/g, "");
  return /^\+?[0-9]{4,}$/.test(compact) ? compact.replace(/^(\+|0)/, "") : null;
}

export function joinSql(needed: ReadonlySet<Joined>): string {
  return JOIN_ORDER.filter((name) => needed.has(name))
    .map((name) => JOINS[name])
    .join(" ");
}

/** Syarat dan join yang dipakai bersama oleh halaman dan jumlahnya, supaya keduanya selalu cocok. */
export function filtersOf(query: ConsultantExportQuery, searchContacts: boolean) {
  const where = [query.status === "active" ? "c.archived_at IS NULL" : "c.archived_at IS NOT NULL"];
  const args: (string | number)[] = [];
  const joins = new Set<Joined>();

  if (query.availability !== "all")
    where.push(`c.is_available = ${query.availability === "available" ? 1 : 0}`);
  if (query.province) {
    joins.add("cities");
    where.push("ci.province_code = ?");
    args.push(query.province);
  }
  if (query.classOrigin) {
    where.push("c.class_origin_option_id = ?");
    args.push(query.classOrigin);
  }
  if (query.expertise) {
    where.push(
      "EXISTS (SELECT 1 FROM consultant_options co WHERE co.consultant_id = c.id AND co.option_id = ?)",
    );
    args.push(query.expertise);
  }
  if (query.q) {
    joins.add("users");
    const columns = ["u.full_name", "c.nickname", "c.code"];
    if (searchContacts) columns.push("u.email");
    const matches = columns.map((column) => `instr(lower(${column}), lower(?)) > 0`);
    args.push(...columns.map(() => query.q));
    const digits = searchContacts ? phoneDigits(query.q) : null;
    if (digits) {
      matches.push("instr(u.phone_e164, ?) > 0");
      args.push(digits);
    }
    where.push(`(${matches.join(" OR ")})`);
  }
  return { where: where.join(" AND "), args, joins };
}

type Statement = { sql: string; args: (string | number)[] };

/** Diekspor supaya test memeriksa rencana query yang benar-benar dipakai. */
export function listStatements(
  query: ConsultantListQuery,
  { searchContacts }: { searchContacts: boolean },
): { rows: Statement; total: Statement } {
  const { where, args, joins } = filtersOf(query, searchContacts);
  const sort = SORTS[query.sort];
  const pageJoins = joinSql(new Set([...joins, ...sort.joins]));
  return {
    rows: {
      sql: `WITH picked AS (
         SELECT c.id
         FROM consultants c ${pageJoins}
         WHERE ${where} ORDER BY ${sort.order} LIMIT ? OFFSET ?
       )
       SELECT c.id, c.code, u.full_name, c.nickname, c.city_code, ci.name AS city_name,
         ci.province_code, p.name AS province_name, cohort.label AS cohort_label,
         c.is_available, c.archived_at, c.version,
         (SELECT json_group_array(label) FROM (
           SELECT o.label FROM consultant_options co
           JOIN master_options o ON o.id = co.option_id
           WHERE co.consultant_id = c.id AND o.set_key = 'expertise'
           ORDER BY o.sort_order, o.id
         )) AS expertise
       FROM picked JOIN consultants c ON c.id = picked.id ${joinSql(new Set(JOIN_ORDER))}
       ORDER BY ${sort.order}`,
      args: [...args, query.pageSize, (query.page - 1) * query.pageSize],
    },
    total: {
      sql: `SELECT COUNT(*) AS total FROM consultants c ${joinSql(joins)} WHERE ${where}`,
      args,
    },
  };
}

/**
 * Daftar konsultan tanpa kontak atau catatan untuk siapa pun.
 *
 * Halaman dipilih lebih dulu hanya dengan join yang dibutuhkan filter dan urutannya; nama kota,
 * angkatan, dan expertise dibaca sesudahnya untuk paling banyak 50 baris.
 */
export class D1ConsultantListReader implements ConsultantListReader {
  constructor(private readonly db: D1Database) {}

  async list(
    query: ConsultantListQuery,
    scope: { searchContacts: boolean },
  ): Promise<Page<ConsultantSummary>> {
    const { page, pageSize } = query;
    const { rows: rowsQuery, total: totalQuery } = listStatements(query, scope);
    const [rows, totals] = await this.db.batch<Record<string, unknown>>(
      [rowsQuery, totalQuery].map(({ sql, args }) => this.db.prepare(sql).bind(...args)),
    );
    const total = (totals?.results[0] as { total: number } | undefined)?.total ?? 0;
    return {
      data: ((rows?.results ?? []) as Row[]).map(toSummary),
      meta: { page, pageSize, total },
    };
  }

  async listFilterOptions(): Promise<ConsultantFilterOption[]> {
    const { results } = await this.db
      .prepare(
        `SELECT id, set_key AS "set", label FROM master_options
         WHERE set_key IN ('class_origin', 'expertise') AND is_active = 1
         ORDER BY set_key, sort_order, id LIMIT 300`,
      )
      .all<ConsultantFilterOption>();
    return results;
  }
}

type Row = {
  id: string;
  code: string;
  full_name: string;
  nickname: string;
  city_code: string;
  city_name: string;
  province_code: string;
  province_name: string;
  cohort_label: string;
  is_available: number;
  archived_at: number | null;
  version: number;
  expertise: string;
};

const toSummary = (row: Row): ConsultantSummary => ({
  id: row.id,
  code: row.code,
  name: row.full_name,
  nickname: row.nickname,
  cityCode: row.city_code,
  provinceCode: row.province_code,
  cityName: row.city_name,
  provinceName: row.province_name,
  cohortLabel: row.cohort_label,
  expertise: JSON.parse(row.expertise) as string[],
  isAvailable: row.is_available === 1,
  archivedAt: row.archived_at === null ? null : new Date(row.archived_at).toISOString(),
  version: row.version,
});
