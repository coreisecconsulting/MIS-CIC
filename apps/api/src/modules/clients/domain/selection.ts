import { ValidationError } from "../../../kernel/app-error";
import type { ClientDetails } from "./client";

/** Kelompok pilihan yang sah untuk setiap isian. Database hanya memeriksa bahwa pilihannya ada. */
export const OPTION_SETS = {
  sectorOptionId: "business_sector",
  ownershipOptionId: "business_ownership",
  legalFormOptionId: "legal_form",
  businessAgeOptionId: "business_age",
  paySchemeOptionId: "pay_scheme",
  dutyClarityOptionId: "duty_clarity",
  dailyManagerOptionId: "daily_manager",
  revenueRangeOptionId: "revenue_range",
  capitalSourceOptionId: "capital_source",
  operatingPhaseOptionId: "operating_phase",
} as const satisfies Partial<Record<keyof ClientDetails, string>>;

export type OptionField = keyof typeof OPTION_SETS;
export const OPTION_FIELDS = Object.keys(OPTION_SETS) as OptionField[];

/** Isian yang menunjuk baris di tabel lain. */
export type ReferenceDetails = Pick<
  ClientDetails,
  OptionField | "cityCode" | "intakeSourceId" | "picUserId"
>;

/** Rujukan yang disebut di `changes`; yang lain dianggap kosong, jadi tidak ikut diperiksa. */
export const referencesOf = (changes: Partial<ClientDetails>): ReferenceDetails =>
  Object.fromEntries(
    [...OPTION_FIELDS, "cityCode" as const, "intakeSourceId" as const, "picUserId" as const].map(
      (field) => [field, changes[field] ?? null],
    ),
  ) as ReferenceDetails;

/** Keadaan rujukan saat diperiksa. Yang tidak ditemukan tidak ada di sini. */
export type ClientReferences = Readonly<{
  options: ReadonlyMap<string, { set: string; isActive: boolean }>;
  hasCity: boolean;
  hasSource: boolean;
  /** Akun Tim Pusat yang aktif. */
  hasPic: boolean;
}>;

/** Semua kesalahan disebut sekaligus, di isiannya masing-masing. */
export function validateReferences(details: ReferenceDetails, found: ClientReferences): void {
  const problems: Record<string, string> = {};
  for (const field of OPTION_FIELDS) {
    const id = details[field];
    if (id === null) continue;
    const option = found.options.get(id);
    if (option?.set !== OPTION_SETS[field] || !option.isActive)
      problems[field] = "Pilihan ini tidak tersedia. Pilih yang lain.";
  }
  if (details.cityCode !== null && !found.hasCity)
    problems.cityCode = "Kota atau kabupaten tidak dikenal.";
  if (details.intakeSourceId !== null && !found.hasSource)
    problems.intakeSourceId = "Sumber ini tidak tersedia. Pilih yang lain.";
  if (details.picUserId !== null && !found.hasPic)
    problems.picUserId = "PIC harus akun Tim Pusat yang aktif.";
  if (Object.keys(problems).length > 0) throw new ValidationError(problems);
}
