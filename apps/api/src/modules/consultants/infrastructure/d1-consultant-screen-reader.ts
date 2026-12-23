import type {
  ConsultantDetail,
  ConsultantFormOption,
  LinkableUser,
  OptionSet,
} from "@cic/contracts";
import type { ConsultantScreenReader } from "../application/ports";

const LINKABLE_LIMIT = 20;

/** Baca untuk layar: label dan nama ikut dibaca, dan kolom pribadi hanya bila diminta. */
export class D1ConsultantScreenReader implements ConsultantScreenReader {
  constructor(private readonly db: D1Database) {}

  /** Profil, pilihan, dan wilayah tugas dalam satu batch. */
  async findDetail(
    id: string,
    { includePrivate }: { includePrivate: boolean },
  ): Promise<ConsultantDetail | null> {
    const privateColumns = includePrivate
      ? `, u.email, u.phone_e164, c.personal_meeting_url, c.internal_notes, c.is_hidden_on_landing`
      : "";
    const [profile, options, areas] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT c.id, c.code, u.full_name, c.nickname, c.gender, c.city_code,
             ci.name AS city_name, ci.province_code, p.name AS province_name,
             c.class_origin_option_id, origin.label AS class_origin_label,
             c.cohort_option_id, cohort.label AS cohort_label,
             c.current_activity, c.joined_on, c.is_available, c.archived_at,
             c.version${privateColumns}
           FROM consultants c
           JOIN users u ON u.id = c.user_id
           JOIN cities ci ON ci.code = c.city_code
           JOIN provinces p ON p.code = ci.province_code
           JOIN master_options origin ON origin.id = c.class_origin_option_id
           JOIN master_options cohort ON cohort.id = c.cohort_option_id
           WHERE c.id = ? LIMIT 1`,
        )
        .bind(id),
      this.db
        .prepare(
          `SELECT o.id, o.set_key, o.label FROM consultant_options co
           JOIN master_options o ON o.id = co.option_id
           WHERE co.consultant_id = ? ORDER BY o.sort_order, o.id LIMIT 100`,
        )
        .bind(id),
      this.db
        .prepare(
          `SELECT p.code, p.name FROM consultant_service_areas a
           JOIN provinces p ON p.code = a.province_code
           WHERE a.consultant_id = ? ORDER BY p.sort_order, p.code LIMIT 60`,
        )
        .bind(id),
    ]);
    const row = profile?.results[0] as DetailRow | undefined;
    if (!row) return null;
    const optionRows = (options?.results ?? []) as OptionRow[];
    const inSet = (set: OptionSet) => optionRows.filter((option) => option.set_key === set);
    const provinces = (areas?.results ?? []) as { code: string; name: string }[];

    const detail = {
      id: row.id,
      code: row.code,
      name: row.full_name,
      nickname: row.nickname,
      gender: row.gender,
      cityCode: row.city_code,
      cityName: row.city_name,
      provinceCode: row.province_code,
      provinceName: row.province_name,
      classOriginOptionId: row.class_origin_option_id,
      classOriginLabel: row.class_origin_label,
      cohortOptionId: row.cohort_option_id,
      cohortLabel: row.cohort_label,
      expertiseIds: inSet("expertise").map((option) => option.id),
      expertise: inSet("expertise").map((option) => option.label),
      businessSectorIds: inSet("business_sector").map((option) => option.id),
      businessSectors: inSet("business_sector").map((option) => option.label),
      serviceProvinceCodes: provinces.map((province) => province.code),
      serviceProvinces: provinces.map((province) => province.name),
      currentActivity: row.current_activity,
      joinedOn: row.joined_on,
      isAvailable: row.is_available === 1,
      archivedAt: row.archived_at === null ? null : new Date(row.archived_at).toISOString(),
      version: row.version,
    };
    if (!includePrivate) return detail;
    return {
      ...detail,
      email: row.email,
      phoneE164: row.phone_e164,
      personalMeetingUrl: row.personal_meeting_url,
      internalNotes: row.internal_notes,
      isHiddenOnLanding: row.is_hidden_on_landing === 1,
    };
  }

  /** Tanpa hak atas email, pencarian juga tidak mencocokkan email. Index: ix_users_realm_name. */
  async listLinkableUsers(
    q: string,
    { includeEmail }: { includeEmail: boolean },
  ): Promise<LinkableUser[]> {
    const { results } = await this.db
      .prepare(
        `SELECT u.id, u.full_name AS name, u.status, u.version${includeEmail ? ", u.email" : ""}
         FROM users u
         WHERE u.realm = 'internal'
           AND NOT EXISTS (SELECT 1 FROM consultants c WHERE c.user_id = u.id)
           AND (instr(lower(u.full_name), lower(?1)) > 0
             ${includeEmail ? "OR instr(lower(u.email), lower(?1)) > 0" : ""})
         ORDER BY u.full_name, u.id LIMIT ${LINKABLE_LIMIT}`,
      )
      .bind(q)
      .all<LinkableUser>();
    return results;
  }

  async listFormOptions(): Promise<ConsultantFormOption[]> {
    const { results } = await this.db
      .prepare(
        `SELECT id, set_key AS "set", label FROM master_options
         WHERE set_key IN ('expertise', 'business_sector', 'batch', 'class_origin')
           AND is_active = 1
         ORDER BY set_key, sort_order, id LIMIT 500`,
      )
      .all<ConsultantFormOption>();
    return results;
  }
}

type OptionRow = { id: string; set_key: string; label: string };

/** Kolom pribadi hanya ada di hasil bila `includePrivate`. */
type DetailRow = {
  id: string;
  code: string;
  full_name: string;
  nickname: string;
  gender: "male" | "female";
  city_code: string;
  city_name: string;
  province_code: string;
  province_name: string;
  class_origin_option_id: string;
  class_origin_label: string;
  cohort_option_id: string;
  cohort_label: string;
  current_activity: string | null;
  joined_on: string;
  is_available: number;
  archived_at: number | null;
  version: number;
  email: string;
  phone_e164: string | null;
  personal_meeting_url: string | null;
  internal_notes: string | null;
  is_hidden_on_landing: number;
};
