import type { ClientDetail, ClientFormOptions, OptionSet } from "@cic/contracts";
import { ACTIVE_CENTRAL_USER } from "../../identity/public";
import type { ClientReader } from "../application/ports";
import type { FieldGroup } from "../domain/fields";

const FORM_OPTION_LIMIT = 500;
const PIC_LIMIT = 200;

type Row = Record<string, string | number | null>;
type Reference = { id: string; label: string } | null;

const label = (column: string) =>
  `(SELECT label FROM master_options WHERE id = c.${column}) AS ${column}_label`;
const option = (column: string) => `c.${column}, ${label(column)}`;
const reference = (row: Row, column: string): Reference =>
  row[column] === null ? null : { id: String(row[column]), label: String(row[`${column}_label`]) };
const text = (value: Row[string] | undefined) => (value == null ? null : String(value));
const count = (value: Row[string] | undefined) => (value == null ? null : Number(value));
const time = (value: Row[string] | undefined) =>
  value == null ? null : new Date(Number(value)).toISOString();

/**
 * Kolom dan bentuk jawaban setiap kelompok data. Kelompok yang tidak diminta tidak ada di `SELECT`,
 * jadi isinya tidak pernah meninggalkan database.
 */
const GROUPS: {
  [Group in FieldGroup]: {
    columns: string;
    read: (row: Row) => NonNullable<ClientDetail["groups"][Group]>;
  };
} = {
  summary: {
    columns: `c.business_name, ${option("sector_option_id")}`,
    read: (row) => ({
      businessName: String(row.business_name),
      sector: reference(row, "sector_option_id"),
    }),
  },
  identity: {
    columns: "c.owner_name, c.owner_phone_e164, c.owner_position",
    read: (row) => ({
      ownerName: String(row.owner_name),
      ownerPhoneE164: String(row.owner_phone_e164),
      ownerPosition: text(row.owner_position),
    }),
  },
  business: {
    columns: `${option("ownership_option_id")}, ${option("legal_form_option_id")},
      ${option("business_age_option_id")}, c.city_code,
      (SELECT ci.name || ', ' || p.name FROM cities ci JOIN provinces p ON p.code = ci.province_code
       WHERE ci.code = c.city_code) AS city_code_label,
      (SELECT province_code FROM cities WHERE code = c.city_code) AS province_code,
      c.employee_count, c.branch_count`,
    read: (row) => ({
      ownership: reference(row, "ownership_option_id"),
      legalForm: reference(row, "legal_form_option_id"),
      businessAge: reference(row, "business_age_option_id"),
      city:
        row.city_code === null
          ? null
          : {
              id: String(row.city_code),
              label: String(row.city_code_label),
              provinceCode: String(row.province_code),
            },
      employeeCount: count(row.employee_count),
      branchCount: count(row.branch_count),
    }),
  },
  staffing: {
    columns: `${option("pay_scheme_option_id")}, ${option("duty_clarity_option_id")}`,
    read: (row) => ({
      payScheme: reference(row, "pay_scheme_option_id"),
      dutyClarity: reference(row, "duty_clarity_option_id"),
    }),
  },
  operations: {
    columns: option("daily_manager_option_id"),
    read: (row) => ({ dailyManager: reference(row, "daily_manager_option_id") }),
  },
  financial: {
    columns: `${option("revenue_range_option_id")}, ${option("capital_source_option_id")}`,
    read: (row) => ({
      revenueRange: reference(row, "revenue_range_option_id"),
      capitalSource: reference(row, "capital_source_option_id"),
    }),
  },
  performance: {
    columns: `c.business_model, ${option("operating_phase_option_id")}`,
    read: (row) => ({
      businessModel: text(row.business_model),
      operatingPhase: reference(row, "operating_phase_option_id"),
    }),
  },
  system: {
    columns: `c.qualification, c.intake_source_id,
      (SELECT label FROM intake_sources WHERE id = c.intake_source_id) AS intake_source_id_label,
      c.pic_user_id,
      (SELECT full_name FROM users WHERE id = c.pic_user_id) AS pic_user_id_label`,
    read: (row) => ({
      qualification: row.qualification as "qualified" | "not_qualified" | "needs_data",
      intakeSource: reference(row, "intake_source_id"),
      pic: reference(row, "pic_user_id"),
    }),
  },
  notes: {
    columns: "c.lost_reason",
    read: (row) => ({ lostReason: text(row.lost_reason) }),
  },
  origin: {
    columns: `c.code, s.key AS stage_key, s.label AS stage_label, s.client_status,
      (SELECT full_name FROM users WHERE id = c.created_by) AS created_by_name,
      c.created_at, c.updated_at, c.archived_at`,
    read: (row) => ({
      code: String(row.code),
      stage: { key: String(row.stage_key), label: String(row.stage_label) },
      status: row.client_status as "prospect" | "client" | "active" | "completed" | "lost",
      createdBy: String(row.created_by_name),
      createdAt: String(time(row.created_at)),
      updatedAt: String(time(row.updated_at)),
      archivedAt: time(row.archived_at),
    }),
  },
};

export class D1ClientReader implements ClientReader {
  constructor(private readonly db: D1Database) {}

  async findDetail(id: string, groups: readonly FieldGroup[]): Promise<ClientDetail | null> {
    const row = await this.db
      .prepare(
        `SELECT c.id, c.version, ${groups.map((group) => GROUPS[group].columns).join(", ")}
         FROM clients c JOIN crm_stages s ON s.id = c.crm_stage_id
         WHERE c.id = ? LIMIT 1`,
      )
      .bind(id)
      .first<Row>();
    if (!row) return null;
    return {
      id: String(row.id),
      version: Number(row.version),
      groups: Object.fromEntries(groups.map((group) => [group, GROUPS[group].read(row)])),
    };
  }

  async listFormOptions(sets: readonly OptionSet[]): Promise<ClientFormOptions> {
    const [options, sources, pics] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT id, set_key AS "set", label FROM master_options
           WHERE set_key IN (SELECT value FROM json_each(?)) AND is_active = 1
           ORDER BY set_key, sort_order, id LIMIT ?`,
        )
        .bind(JSON.stringify(sets), FORM_OPTION_LIMIT),
      this.db.prepare(
        "SELECT id, label FROM intake_sources WHERE is_active = 1 ORDER BY rowid LIMIT 100",
      ),
      this.db
        .prepare(
          `SELECT u.id, u.full_name AS label FROM users u WHERE ${ACTIVE_CENTRAL_USER}
           ORDER BY u.full_name, u.id LIMIT ?`,
        )
        .bind(PIC_LIMIT),
    ]);
    return {
      options: (options?.results ?? []) as ClientFormOptions["options"],
      sources: (sources?.results ?? []) as ClientFormOptions["sources"],
      pics: (pics?.results ?? []) as ClientFormOptions["pics"],
    };
  }
}
