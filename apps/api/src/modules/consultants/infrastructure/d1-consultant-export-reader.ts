import {
  CONSULTANT_EXPORT_PAGE_SIZE,
  type ConsultantExportQuery,
  type ConsultantExportRow,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { auditLog } from "../../../platform/database/audit-log";
import type { ConsultantExportReader, ExportStart } from "../application/export-consultants";
import { filtersOf, type Joined, joinSql, SORTS } from "./d1-consultant-list-reader";

const STARTED = "consultant.exported";
const FINISHED = "consultant.export-finished";
/** Setiap ekspor punya ID sendiri, supaya kedua catatannya bisa dihubungkan. */
const ENTITY = "consultant-export";

// Ambil kode opsi, termasuk pilihan nonaktif yang masih menjadi bagian dari profil.
function optionCodes(set: string) {
  return `(SELECT group_concat(code, ';') FROM (
    SELECT o.code FROM consultant_options co JOIN master_options o ON o.id = co.option_id
    WHERE co.consultant_id = c.id AND o.set_key = '${set}' ORDER BY o.sort_order, o.id
  ))`;
}

/** Gunakan urutan daftar yang sama, dengan kode baris terakhir sebagai jangkar. */
export function exportStatement(query: ConsultantExportQuery, contacts: boolean) {
  const { where, args, joins } = filtersOf(query, contacts);
  const sort =
    query.sort === "code:asc" ? { order: "c.code", joins: [] as Joined[] } : SORTS[query.sort];
  const sortKeys = sort.order.split(", ").map((part) => ({
    expr: part.replace(/ DESC$/, ""),
    op: part.endsWith(" DESC") ? "<" : ">",
  }));
  const key = sortKeys.map(({ expr }, i) => `${expr} AS k${i}`).join(", ");
  const seek = sortKeys
    .map(
      ({ expr, op }, i) =>
        `(${[...sortKeys.slice(0, i).map((prev, j) => `${prev.expr} = anchor.k${j}`), `${expr} ${op} anchor.k${i}`].join(" AND ")})`,
    )
    .join(" OR ");
  const anchor = query.cursor
    ? `anchor AS (SELECT ${key} FROM consultants c ${joinSql(new Set(sort.joins))} WHERE c.code = ?),`
    : "";
  const sql = `WITH ${anchor} picked AS (
    SELECT c.id FROM consultants c ${joinSql(new Set([...joins, ...sort.joins]))}
    ${query.cursor ? "CROSS JOIN anchor" : ""}
    WHERE ${where} ${query.cursor ? `AND (${seek})` : ""}
    ORDER BY ${sort.order} LIMIT ?
  )
  SELECT c.code, u.full_name AS name, c.nickname, c.gender, c.city_code AS cityCode,
    origin.code AS classOriginCode, cohort.code AS cohortCode, c.joined_on AS joinedOn,
    coalesce(${optionCodes("expertise")}, '') AS expertiseCodes,
    coalesce(${optionCodes("business_sector")}, '') AS businessSectorCodes,
    coalesce((SELECT group_concat(province_code, ';') FROM (
      SELECT province_code FROM consultant_service_areas WHERE consultant_id = c.id ORDER BY province_code
    )), '') AS serviceProvinceCodes,
    c.current_activity AS currentActivity${contacts ? ", u.email, u.phone_e164 AS phoneE164" : ""}
  FROM picked JOIN consultants c ON c.id = picked.id
  ${joinSql(new Set(["users", "cohort", ...sort.joins]))}
  JOIN master_options origin ON origin.id = c.class_origin_option_id
  ORDER BY ${sort.order}`;
  return {
    sql,
    args: [...(query.cursor ? [query.cursor.code] : []), ...args, CONSULTANT_EXPORT_PAGE_SIZE + 1],
  };
}

export class D1ConsultantExportReader implements ConsultantExportReader {
  constructor(private readonly db: D1Database) {}

  #page(query: ConsultantExportQuery, contacts: boolean): D1PreparedStatement {
    const { sql, args } = exportStatement(query, contacts);
    return this.db.prepare(sql).bind(...args);
  }

  async page(query: ConsultantExportQuery, contacts: boolean) {
    return (await this.#page(query, contacts).all<ConsultantExportRow>()).results;
  }

  async firstPage(query: ConsultantExportQuery, contacts: boolean) {
    const { where, args, joins } = filtersOf(query, contacts);
    const [rows, totals, known] = await this.db.batch<Record<string, unknown>>([
      this.#page(query, contacts),
      this.db
        .prepare(`SELECT COUNT(*) AS total FROM consultants c ${joinSql(joins)} WHERE ${where}`)
        .bind(...args),
      this.db
        .prepare(
          `SELECT 'province' AS name FROM provinces WHERE code = ?1
           UNION ALL SELECT 'classOrigin' FROM master_options WHERE id = ?2 AND set_key = 'class_origin'
           UNION ALL SELECT 'expertise' FROM master_options WHERE id = ?3 AND set_key = 'expertise'`,
        )
        .bind(query.province ?? null, query.classOrigin ?? null, query.expertise ?? null),
    ]);
    return {
      knownFilters: new Set((known?.results ?? []).map(({ name }) => String(name))),
      rows: (rows?.results ?? []) as ConsultantExportRow[],
      matchedRows: (totals?.results[0] as { total: number } | undefined)?.total ?? 0,
    };
  }

  async recordStart(exportId: string, start: ExportStart, actor: Actor, at: number) {
    await auditLog(this.db, {
      actor,
      at,
      action: STARTED,
      entityType: ENTITY,
      entityId: exportId,
      metadata: start,
    }).run();
  }

  /** Index: ix_audit_entity. */
  async findStart(exportId: string) {
    return this.db
      .prepare(
        `SELECT actor_user_id AS actorId, occurred_at AS at,
           json_extract(metadata_json, '$.secret') AS secret
         FROM audit_logs WHERE entity_type = ? AND entity_id = ? AND action = ? LIMIT 1`,
      )
      .bind(ENTITY, exportId, STARTED)
      .first<{ actorId: string; at: number; secret: string }>();
  }

  async recordLastPage(exportId: string, actor: Actor, at: number) {
    await this.db
      .prepare(
        `INSERT INTO audit_logs (occurred_at, actor_user_id, action, entity_type, entity_id)
         SELECT ?1, ?2, ?3, ?4, ?5 WHERE NOT EXISTS (
           SELECT 1 FROM audit_logs WHERE entity_type = ?4 AND entity_id = ?5 AND action = ?3)`,
      )
      .bind(at, actor.userId, FINISHED, ENTITY, exportId)
      .run();
  }
}
