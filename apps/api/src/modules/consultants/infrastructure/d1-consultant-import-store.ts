import type { ConsultantImportRow, OptionSet } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { StaleVersionError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { isUniqueViolation } from "../../../platform/database/sql-helpers";
import { normalizeEmail } from "../../identity/public";
import {
  type ExistingProfile,
  type ImportReferences,
  optionKey,
} from "../application/import-check";
import type {
  ConsultantImportStore,
  ImportCheckAudit,
  ImportEntry,
} from "../application/import-consultants";
import type { D1ConsultantRepository } from "./d1-consultant-repository";

/** Untuk catatan yang menyangkut satu permintaan impor, bukan satu profil. */
const ENTITY = "consultant-import";
const list = (values: Iterable<string>) => JSON.stringify([...new Set(values)]);
const split = (value: string | null) => (value ? value.split(",") : []);

export class D1ConsultantImportStore implements ConsultantImportStore {
  constructor(
    private readonly db: D1Database,
    private readonly consultants: D1ConsultantRepository,
  ) {}

  /** Lima pencarian lewat index, masing-masing satu parameter berapa pun jumlah barisnya. */
  async loadImportReferences(rows: readonly ConsultantImportRow[]): Promise<ImportReferences> {
    const optionCodes = rows.flatMap((row) => [
      row.classOriginCode,
      row.cohortCode,
      ...row.expertiseCodes,
      ...row.businessSectorCodes,
    ]);
    const [options, cities, provinces, accounts, phones] = await this.db.batch<
      Record<string, unknown>
    >([
      this.db
        .prepare(
          `SELECT id, set_key, code, is_active FROM master_options
           WHERE set_key IN ('class_origin', 'batch', 'expertise', 'business_sector')
             AND code IN (SELECT value FROM json_each(?)) LIMIT 2000`,
        )
        .bind(list(optionCodes)),
      this.db
        .prepare("SELECT code FROM cities WHERE code IN (SELECT value FROM json_each(?)) LIMIT 100")
        .bind(list(rows.map((row) => row.cityCode))),
      this.db
        .prepare(
          "SELECT code FROM provinces WHERE code IN (SELECT value FROM json_each(?)) LIMIT 60",
        )
        .bind(list(rows.flatMap((row) => row.serviceProvinceCodes))),
      this.db
        .prepare(
          `SELECT u.email_normalized, u.full_name, u.phone_e164, c.id, c.code, c.nickname, c.gender,
             c.city_code, c.class_origin_option_id, c.cohort_option_id, c.joined_on,
             c.current_activity, c.archived_at,
             (SELECT group_concat(option_id) FROM consultant_options
               WHERE consultant_id = c.id) AS options,
             (SELECT group_concat(province_code) FROM consultant_service_areas
               WHERE consultant_id = c.id) AS areas
           FROM users u LEFT JOIN consultants c ON c.user_id = u.id
           WHERE u.email_normalized IN (SELECT value FROM json_each(?)) LIMIT 100`,
        )
        .bind(list(rows.map((row) => normalizeEmail(row.email)))),
      this.db
        .prepare(
          `SELECT phone_e164 FROM users WHERE realm = 'internal'
             AND phone_e164 IN (SELECT value FROM json_each(?)) LIMIT 100`,
        )
        .bind(list(rows.map((row) => row.phoneE164))),
    ]);
    const codes = (result: D1Result<Record<string, unknown>> | undefined, column: string) =>
      new Set((result?.results ?? []).map((row) => String(row[column])));
    return {
      options: new Map(
        (options?.results ?? []).map((row) => [
          optionKey(row.set_key as OptionSet, String(row.code)),
          { id: String(row.id), isActive: row.is_active === 1 },
        ]),
      ),
      cities: codes(cities, "code"),
      provinces: codes(provinces, "code"),
      phones: codes(phones, "phone_e164"),
      accounts: new Map(
        ((accounts?.results ?? []) as AccountRow[]).map((row) => [
          row.email_normalized,
          row.id === null ? null : toProfile(row),
        ]),
      ),
    };
  }

  async recordCheck(check: ImportCheckAudit, actor: Actor, at: number): Promise<void> {
    await auditLog(this.db, {
      actor,
      action: "consultant.import-checked",
      entityType: ENTITY,
      entityId: null,
      metadata: check,
      at,
    }).run();
  }

  async createMany(entries: readonly ImportEntry[], actor: Actor, at: number): Promise<string[]> {
    const work = new D1UnitOfWork(this.db);
    for (const { draft, account } of entries)
      this.consultants.addCreate(work, draft, { kind: "new", account }, actor, at);
    work.add(
      auditLog(this.db, {
        actor,
        action: "consultant.imported",
        entityType: ENTITY,
        entityId: null,
        metadata: { created: entries.length },
        at,
      }),
    );
    try {
      await work.commit();
    } catch (error) {
      if (isUniqueViolation(error)) throw new StaleVersionError({ cause: error });
      throw error;
    }
    const { results } = await this.db
      .prepare(
        "SELECT id, code FROM consultants WHERE id IN (SELECT value FROM json_each(?)) LIMIT 100",
      )
      .bind(list(entries.map(({ draft }) => draft.id)))
      .all<{ id: string; code: string }>();
    const byId = new Map(results.map((row) => [row.id, row.code]));
    return entries.map(({ draft }) => byId.get(draft.id) ?? "");
  }
}

type AccountRow = {
  email_normalized: string;
  full_name: string;
  phone_e164: string | null;
  /** Null bila akunnya belum punya profil; kolom sesudahnya ikut null. */
  id: string | null;
  code: string;
  nickname: string;
  gender: "male" | "female";
  city_code: string;
  class_origin_option_id: string;
  cohort_option_id: string;
  joined_on: string;
  current_activity: string | null;
  archived_at: number | null;
  options: string | null;
  areas: string | null;
};

const toProfile = (row: AccountRow): ExistingProfile => ({
  code: row.code,
  name: row.full_name,
  phoneE164: row.phone_e164,
  nickname: row.nickname,
  gender: row.gender,
  cityCode: row.city_code,
  classOriginOptionId: row.class_origin_option_id,
  cohortOptionId: row.cohort_option_id,
  joinedOn: row.joined_on,
  currentActivity: row.current_activity,
  isArchived: row.archived_at !== null,
  optionIds: split(row.options),
  serviceProvinceCodes: split(row.areas),
});
