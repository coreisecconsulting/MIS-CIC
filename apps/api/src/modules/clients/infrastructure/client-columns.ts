import { ACTIVE_CENTRAL_USER } from "../../identity/public";
import type { ClientDetails } from "../domain/client";
import { OPTION_FIELDS, OPTION_SETS, type ReferenceDetails } from "../domain/selection";

/**
 * Satu-satunya kolom yang diisi orang. Kode, tahap, pembuat, waktu, dan alasan tidak lanjut tidak
 * ada di sini, jadi tidak bisa ikut ditulis lewat menambah atau mengubah.
 */
export const COLUMN_OF: Readonly<Record<keyof ClientDetails, string>> = {
  businessName: "business_name",
  sectorOptionId: "sector_option_id",
  ownerName: "owner_name",
  ownerPhoneE164: "owner_phone_e164",
  ownerPosition: "owner_position",
  ownershipOptionId: "ownership_option_id",
  legalFormOptionId: "legal_form_option_id",
  businessAgeOptionId: "business_age_option_id",
  cityCode: "city_code",
  employeeCount: "employee_count",
  branchCount: "branch_count",
  paySchemeOptionId: "pay_scheme_option_id",
  dutyClarityOptionId: "duty_clarity_option_id",
  dailyManagerOptionId: "daily_manager_option_id",
  revenueRangeOptionId: "revenue_range_option_id",
  capitalSourceOptionId: "capital_source_option_id",
  businessModel: "business_model",
  operatingPhaseOptionId: "operating_phase_option_id",
  qualification: "qualification",
  intakeSourceId: "intake_source_id",
  picUserId: "pic_user_id",
};
export const DETAIL_FIELDS = Object.keys(COLUMN_OF) as (keyof ClientDetails)[];

/** Pilihan yang disebut, beserta kelompok yang wajib. Satu parameter JSON. */
export const wantedOptions = (details: ReferenceDetails) =>
  JSON.stringify(
    OPTION_FIELDS.flatMap((field) => {
      const id = details[field];
      return id === null ? [] : [{ id, set: OPTION_SETS[field] }];
    }),
  );

/**
 * Benar bila pilihan, sumber, dan PIC masih sah **saat batch berjalan**. Kota tidak perlu: isinya
 * hanya berubah lewat migration dan dijaga foreign key. Nilainya dari `referenceArgs`.
 */
export const REFERENCES_STILL_VALID = `NOT EXISTS (
    SELECT 1 FROM json_each(?) AS wanted
    LEFT JOIN master_options o ON o.id = json_extract(wanted.value, '$.id')
      AND o.set_key = json_extract(wanted.value, '$.set') AND o.is_active = 1
    WHERE o.id IS NULL)
  AND (? IS NULL OR EXISTS (SELECT 1 FROM intake_sources WHERE id = ? AND is_active = 1))
  AND (? IS NULL OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND ${ACTIVE_CENTRAL_USER}))`;

export const referenceArgs = (details: ReferenceDetails) => [
  wantedOptions(details),
  details.intakeSourceId,
  details.intakeSourceId,
  details.picUserId,
  details.picUserId,
];
