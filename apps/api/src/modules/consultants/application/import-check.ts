import type {
  ConsultantImportKey,
  ConsultantImportResult,
  ConsultantImportRow,
  OptionSet,
} from "@cic/contracts";
import type { ConsultantDraft } from "./ports";

/** Profil yang sudah ada, dalam bentuk yang bisa dibandingkan dengan satu baris impor. */
export type ExistingProfile = Pick<
  ConsultantDraft,
  | "nickname"
  | "gender"
  | "cityCode"
  | "classOriginOptionId"
  | "cohortOptionId"
  | "joinedOn"
  | "currentActivity"
> & {
  code: string;
  name: string;
  phoneE164: string | null;
  isArchived: boolean;
  /** Expertise dan bidang keahlian; ID pilihan sudah unik antarkelompok. */
  optionIds: readonly string[];
  serviceProvinceCodes: readonly string[];
};

export type ImportReferences = {
  options: ReadonlyMap<string, { id: string; isActive: boolean }>;
  cities: ReadonlySet<string>;
  provinces: ReadonlySet<string>;
  /** Kuncinya email yang sudah dinormalkan. Null berarti akun tanpa profil konsultan. */
  accounts: ReadonlyMap<string, ExistingProfile | null>;
  /** Nomor WA akun internal yang sudah dipakai. */
  phones: ReadonlySet<string>;
};
export const optionKey = (set: OptionSet, code: string) => `${set}:${code}`;

export type CheckedRow =
  | { result: ConsultantImportResult & { status: "exists" | "archived" | "failed" }; draft: null }
  | { result: ConsultantImportResult & { status: "ready" }; draft: Omit<ConsultantDraft, "id"> };

const sameSet = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((item) => right.includes(item));

/**
 * Memeriksa satu baris terhadap isi database. `email` sudah dinormalkan, dan `earlier` memuat email
 * dan WA dari baris sebelumnya di permintaan yang sama.
 */
export function checkImportRow(
  row: ConsultantImportRow,
  email: string,
  references: ImportReferences,
  earlier: Set<string>,
): CheckedRow {
  const issues: ConsultantImportResult["issues"] = [];
  const add = (field: ConsultantImportKey, message: string) => issues.push({ field, message });

  const optionId = (field: ConsultantImportKey, set: OptionSet, code: string) => {
    const option = references.options.get(optionKey(set, code));
    if (!option) add(field, `Kode "${code}" tidak ada di Kategori & Pilihan.`);
    return option;
  };
  const inactive = (field: ConsultantImportKey, code: string) =>
    add(field, `Kode "${code}" sudah nonaktif.`);
  const pick = (field: ConsultantImportKey, set: OptionSet, codes: readonly string[]) =>
    codes.map((code) => ({ field, code, option: optionId(field, set, code) }));

  if (!references.cities.has(row.cityCode)) add("cityCode", "Kode kota tidak ditemukan.");
  if (row.serviceProvinceCodes.some((code) => !references.provinces.has(code)))
    add("serviceProvinceCodes", "Ada kode provinsi yang tidak ditemukan.");
  const origin = pick("classOriginCode", "class_origin", [row.classOriginCode]);
  const cohort = pick("cohortCode", "batch", [row.cohortCode]);
  const expertise = pick("expertiseCodes", "expertise", row.expertiseCodes);
  const sectors = pick("businessSectorCodes", "business_sector", row.businessSectorCodes);
  const ids = (picked: typeof origin) => picked.map(({ option }) => option?.id ?? "");
  const draft = {
    nickname: row.nickname,
    gender: row.gender,
    cityCode: row.cityCode,
    classOriginOptionId: ids(origin)[0] ?? "",
    cohortOptionId: ids(cohort)[0] ?? "",
    expertiseIds: ids(expertise),
    businessSectorIds: ids(sectors),
    serviceProvinceCodes: row.serviceProvinceCodes,
    currentActivity: row.currentActivity || null,
    joinedOn: row.joinedOn,
    isAvailable: true,
    isHiddenOnLanding: false,
    personalMeetingUrl: null,
    internalNotes: null,
  };

  if (earlier.has(`email ${email}`)) add("email", "Email berulang di dalam berkas.");
  if (earlier.has(`wa ${row.phoneE164}`)) add("phoneE164", "WA berulang di dalam berkas.");
  earlier.add(`email ${email}`).add(`wa ${row.phoneE164}`);

  const existing = references.accounts.get(email);
  if (existing && issues.length === 0) {
    // Diperiksa sebelum status pilihan: mengirim ulang berkas lama tetap aman walau sebuah pilihan
    // sudah dinonaktifkan sesudah impor pertama.
    const same =
      existing.name === row.name &&
      existing.phoneE164 === row.phoneE164 &&
      existing.nickname === draft.nickname &&
      existing.gender === draft.gender &&
      existing.cityCode === draft.cityCode &&
      existing.classOriginOptionId === draft.classOriginOptionId &&
      existing.cohortOptionId === draft.cohortOptionId &&
      existing.joinedOn === draft.joinedOn &&
      existing.currentActivity === draft.currentActivity &&
      sameSet(existing.optionIds, [...draft.expertiseIds, ...draft.businessSectorIds]) &&
      sameSet(existing.serviceProvinceCodes, draft.serviceProvinceCodes);
    if (same) {
      const status = existing.isArchived ? "archived" : "exists";
      return { draft: null, result: { status, code: existing.code, issues: [] } };
    }
  }
  if (existing)
    add(
      "email",
      existing.isArchived
        ? "Sudah menjadi konsultan terarsip dengan data berbeda. Pulihkan lewat rinciannya."
        : "Sudah menjadi konsultan dengan data berbeda. Ubah lewat rinciannya.",
    );
  else if (existing === null)
    add("email", "Email sudah dipakai akun lain; tautkan lewat formulir.");
  // Pemilik nomor tidak disebut. Bila emailnya juga sudah dipakai, cukup satu alasan.
  else if (references.phones.has(row.phoneE164))
    add("phoneE164", "Nomor WA ini sudah dipakai akun lain.");
  for (const { field, code, option } of [...origin, ...cohort, ...expertise, ...sectors])
    if (option && !option.isActive) inactive(field, code);

  return issues.length > 0
    ? { draft: null, result: { status: "failed", code: null, issues } }
    : { draft, result: { status: "ready", code: null, issues: [] } };
}
