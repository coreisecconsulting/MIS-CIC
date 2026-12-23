import type { OptionSet } from "@cic/contracts";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { incrementSequence } from "../../../platform/database/number-sequence";
import { isUniqueViolation } from "../../../platform/database/sql-helpers";
import {
  accountConflictFields,
  findAccountForLinking,
  linkConsultantAccount,
  newConsultantAccount,
} from "../../identity/public";
import type {
  AccountChoice,
  ConsultantDraft,
  ConsultantRepository,
  ConsultantWriter,
} from "../application/ports";
import type { AccountCandidate, Consultant } from "../domain/consultant";
import type { ConsultantReferences, ConsultantSelection } from "../domain/selection";
import { consultantOptions, consultantServiceAreas } from "./consultants.schema";

const SEQUENCE = "consultant";

/**
 * Benar bila setiap pilihan masih aktif dan di kelompok yang benar **saat batch berjalan**. Tanpa
 * ini, pilihan yang dinonaktifkan di antara validasi dan penyimpanan tetap ikut tersimpan. Kota
 * dan provinsi tidak perlu: isinya hanya berubah lewat migration dan dijaga foreign key.
 */
const OPTIONS_STILL_VALID = `NOT EXISTS (
  SELECT 1 FROM json_each(?) AS wanted
  LEFT JOIN master_options o ON o.id = json_extract(wanted.value, '$.id')
    AND o.set_key = json_extract(wanted.value, '$.set') AND o.is_active = 1
  WHERE o.id IS NULL)`;

function wantedOptions(draft: ConsultantDraft): string {
  const inSet = (set: OptionSet, ids: readonly string[]) => ids.map((id) => ({ id, set }));
  return JSON.stringify([
    ...inSet("class_origin", [draft.classOriginOptionId]),
    ...inSet("batch", [draft.cohortOptionId]),
    ...inSet("expertise", draft.expertiseIds),
    ...inSet("business_sector", draft.businessSectorIds),
  ]);
}

/** Pernyataan insert banyak baris dipecah supaya parameter per pernyataan tetap di bawah 100. */
const ROWS_PER_INSERT = 40;

function chunks<Item>(items: readonly Item[], size: number): Item[][] {
  const result: Item[][] = [];
  for (let index = 0; index < items.length; index += size)
    result.push(items.slice(index, index + size));
  return result;
}

export class D1ConsultantRepository implements ConsultantRepository, ConsultantWriter {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  async findAccountCandidate(userId: string): Promise<AccountCandidate | null> {
    const [account, profile] = await Promise.all([
      findAccountForLinking(this.db, userId),
      this.db
        .prepare("SELECT 1 AS found FROM consultants WHERE user_id = ? LIMIT 1")
        .bind(userId)
        .first(),
    ]);
    if (!account) return null;
    return { realm: account.realm, hasProfile: profile !== null, version: account.version };
  }

  findById(id: string): Promise<Consultant | null> {
    return this.#load("id", id);
  }

  findByUserId(userId: string): Promise<Consultant | null> {
    return this.#load("user_id", userId);
  }

  /** Satu batch: kota, provinsi, dan pilihan yang disebut, termasuk yang nonaktif. */
  async loadReferences(selection: ConsultantSelection): Promise<ConsultantReferences> {
    const optionIds = [
      ...new Set([
        selection.classOriginOptionId,
        selection.cohortOptionId,
        ...selection.expertiseIds,
        ...selection.businessSectorIds,
      ]),
    ];
    const provinceCodes = [...new Set(selection.serviceProvinceCodes)];
    const marks = (count: number) => Array.from({ length: count }, () => "?").join(", ");
    const [city, provinces, options] = await this.db.batch<Record<string, unknown>>([
      this.db.prepare("SELECT code FROM cities WHERE code = ? LIMIT 1").bind(selection.cityCode),
      this.db
        .prepare(
          `SELECT code FROM provinces WHERE code IN (${marks(provinceCodes.length)}) LIMIT 60`,
        )
        .bind(...provinceCodes),
      this.db
        .prepare(
          `SELECT id, set_key, is_active FROM master_options
           WHERE id IN (${marks(optionIds.length)}) LIMIT 100`,
        )
        .bind(...optionIds),
    ]);
    const cityRow = city?.results[0] as { code: string } | undefined;
    return {
      cityCode: cityRow?.code ?? null,
      provinces: new Set((provinces?.results ?? []).map((row) => String(row.code))),
      options: new Map(
        (options?.results ?? []).map((row) => [
          String(row.id),
          { set: String(row.set_key), isActive: row.is_active === 1 },
        ]),
      ),
    };
  }

  async create(draft: ConsultantDraft, choice: AccountChoice, actor: Actor, at: number) {
    const userId = choice.kind === "new" ? choice.account.id : choice.userId;
    const work = new D1UnitOfWork(this.db);
    if (choice.kind === "new") {
      for (const statement of newConsultantAccount(this.db, choice.account, actor, at))
        work.add(statement);
    } else {
      const link = linkConsultantAccount(this.db, userId, choice.userVersion, actor, at);
      work.addVersioned(link.versioned);
      for (const statement of link.rest) work.add(statement);
    }

    work
      .add(incrementSequence(this.db, SEQUENCE))
      // Kode dibaca dari nomor yang baru dinaikkan di batch yang sama. Tanpa baris yang masuk
      // (pilihan tidak lagi sah), penjaganya membatalkan seluruh batch.
      .addVersioned(
        this.db
          .prepare(
            `INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
               class_origin_option_id, cohort_option_id, current_activity, joined_on, is_available,
               availability_confirmed_at, is_hidden_on_landing, personal_meeting_url,
               internal_notes, created_at, updated_at, version)
             SELECT ?, 'CIC-K-' || printf('%04d', last_value), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
               ?, ?, ?, 1
             FROM number_sequences WHERE scope_key = ? AND ${OPTIONS_STILL_VALID}`,
          )
          .bind(
            draft.id,
            userId,
            draft.nickname,
            draft.gender,
            draft.cityCode,
            draft.classOriginOptionId,
            draft.cohortOptionId,
            draft.currentActivity,
            draft.joinedOn,
            draft.isAvailable ? 1 : 0,
            at,
            draft.isHiddenOnLanding ? 1 : 0,
            draft.personalMeetingUrl,
            draft.internalNotes,
            at,
            at,
            SEQUENCE,
            wantedOptions(draft),
          ),
      );

    const optionIds = [...draft.expertiseIds, ...draft.businessSectorIds];
    for (const part of chunks(optionIds, ROWS_PER_INSERT))
      work.add(
        this.#orm
          .insert(consultantOptions)
          .values(part.map((optionId) => ({ consultantId: draft.id, optionId }))),
      );
    for (const part of chunks(draft.serviceProvinceCodes, ROWS_PER_INSERT))
      work.add(
        this.#orm
          .insert(consultantServiceAreas)
          .values(part.map((provinceCode) => ({ consultantId: draft.id, provinceCode }))),
      );
    work.add(
      auditLog(this.db, {
        actor,
        action: choice.kind === "new" ? "consultant.created" : "consultant.linked",
        entityType: "consultant",
        entityId: draft.id,
        metadata: { userId },
        at,
      }),
    );

    try {
      await work.commit();
    } catch (error) {
      const fields = accountConflictFields(error);
      if (fields) throw new ValidationError(fields);
      if (isUniqueViolation(error))
        throw new BusinessRuleError("Akun ini sudah memiliki profil konsultan.", { cause: error });
      throw error;
    }

    const saved = await this.db
      .prepare("SELECT code FROM consultants WHERE id = ? LIMIT 1")
      .bind(draft.id)
      .first<{ code: string }>();
    return { code: saved?.code ?? "", userId };
  }

  /** Profil, pilihan, dan wilayah tugas dalam satu batch, tanpa query per baris. */
  async #load(column: "id" | "user_id", value: string): Promise<Consultant | null> {
    const target = `(SELECT id FROM consultants WHERE ${column} = ?)`;
    const [profile, options, areas] = await this.db.batch<Record<string, unknown>>([
      this.db
        .prepare(
          `SELECT id, code, user_id, nickname, gender, city_code, class_origin_option_id,
             cohort_option_id, current_activity, joined_on, is_available,
             availability_confirmed_at, availability_prompted_at, is_hidden_on_landing,
             personal_meeting_url, internal_notes, archived_at, created_at, updated_at, version
           FROM consultants WHERE ${column} = ? LIMIT 1`,
        )
        .bind(value),
      this.db
        .prepare(
          `SELECT co.option_id, o.set_key FROM consultant_options co
           JOIN master_options o ON o.id = co.option_id
           WHERE co.consultant_id = ${target} ORDER BY o.sort_order, o.id LIMIT 100`,
        )
        .bind(value),
      this.db
        .prepare(
          `SELECT province_code FROM consultant_service_areas
           WHERE consultant_id = ${target} ORDER BY province_code LIMIT 60`,
        )
        .bind(value),
    ]);
    const row = profile?.results[0] as Row | undefined;
    if (!row) return null;
    const optionRows = (options?.results ?? []) as { option_id: string; set_key: string }[];
    const idsOf = (set: string) =>
      optionRows.filter((option) => option.set_key === set).map((option) => option.option_id);
    return {
      id: row.id,
      code: row.code as Consultant["code"],
      userId: row.user_id,
      nickname: row.nickname,
      gender: row.gender,
      cityCode: row.city_code,
      classOriginOptionId: row.class_origin_option_id,
      cohortOptionId: row.cohort_option_id,
      expertiseIds: idsOf("expertise"),
      businessSectorIds: idsOf("business_sector"),
      serviceProvinceCodes: (areas?.results ?? []).map((area) => String(area.province_code)),
      currentActivity: row.current_activity,
      joinedOn: row.joined_on,
      isAvailable: row.is_available === 1,
      availabilityConfirmedAt: row.availability_confirmed_at,
      availabilityPromptedAt: row.availability_prompted_at,
      isHiddenOnLanding: row.is_hidden_on_landing === 1,
      personalMeetingUrl: row.personal_meeting_url,
      internalNotes: row.internal_notes,
      archivedAt: row.archived_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      version: row.version,
    };
  }
}

type Row = {
  id: string;
  code: string;
  user_id: string;
  nickname: string;
  gender: "male" | "female";
  city_code: string;
  class_origin_option_id: string;
  cohort_option_id: string;
  current_activity: string | null;
  joined_on: string;
  is_available: number;
  availability_confirmed_at: number;
  availability_prompted_at: number | null;
  is_hidden_on_landing: number;
  personal_meeting_url: string | null;
  internal_notes: string | null;
  archived_at: number | null;
  created_at: number;
  updated_at: number;
  version: number;
};
