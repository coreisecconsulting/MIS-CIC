import {
  CONSULTANT_EXPORT_PAGE_SIZE,
  type ConsultantExportQuery,
  type ConsultantExportRow,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { auditLog } from "../../../platform/database/audit-log";
import type { ConsultantExportReader } from "../application/export-consultants";
import { filtersOf, type Joined, joinSql, SORTS } from "./d1-consultant-list-reader";

const ACTION = "consultant.exported";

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

  async page(query: ConsultantExportQuery, contacts: boolean) {
    const { sql, args } = exportStatement(query, contacts);
    return (
      await this.db
        .prepare(sql)
        .bind(...args)
        .all<ConsultantExportRow>()
    ).results;
  }

  async audit(actor: Actor, at: number): Promise<number> {
    const { meta } = await auditLog(this.db, {
      actor,
      at,
      action: ACTION,
      entityType: "consultant",
      entityId: null,
    }).run();
    return meta.last_row_id;
  }

  async canContinue(actor: Actor, auditId: number): Promise<boolean> {
    return (
      (await this.db
        .prepare("SELECT id FROM audit_logs WHERE id = ? AND actor_user_id = ? AND action = ?")
        .bind(auditId, actor.userId, ACTION)
        .first()) !== null
    );
  }
}
