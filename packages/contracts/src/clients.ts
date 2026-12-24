import { z } from "zod";
import { phoneE164Schema } from "./phone";

const optionId = z.string().min(1).max(100).nullable();
const count = z.number().int("Isi bilangan bulat.").min(0).max(100_000).nullable();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} huruf.`)
    .transform((value) => value || null)
    .nullable();

/** Hanya tiga isian ini yang wajib saat menambah klien (PHASE_4_PLAN 2E). */
const requiredFields = {
  businessName: z.string().trim().min(2, "Isi nama usaha.").max(160, "Maksimal 160 huruf."),
  ownerName: z.string().trim().min(2, "Isi nama pemilik.").max(120, "Maksimal 120 huruf."),
  ownerPhoneE164: phoneE164Schema,
};

/** Dilengkapi bertahap. Siapa yang boleh mengisi apa diperiksa server per kelompok data. */
const gradualFields = {
  ownerPosition: optionalText(120),
  sectorOptionId: optionId,
  ownershipOptionId: optionId,
  legalFormOptionId: optionId,
  businessAgeOptionId: optionId,
  cityCode: z
    .string()
    .regex(/^\d{4}$/, "Pilih kota atau kabupaten.")
    .nullable(),
  employeeCount: count,
  branchCount: count,
  paySchemeOptionId: optionId,
  dutyClarityOptionId: optionId,
  dailyManagerOptionId: optionId,
  revenueRangeOptionId: optionId,
  capitalSourceOptionId: optionId,
  businessModel: optionalText(2000),
  operatingPhaseOptionId: optionId,
  qualification: z.enum(["qualified", "not_qualified", "needs_data"]),
  intakeSourceId: optionId,
  picUserId: z.string().min(1).max(64).nullable(),
};

/**
 * Isian klien baru. `strictObject`: kode, tahap, pembuat, dan waktu yang dikirim dari luar ditolak,
 * karena semuanya diisi server.
 */
export const createClientSchema = z.strictObject({
  ...requiredFields,
  ...z.object(gradualFields).partial().shape,
});
export type CreateClient = z.infer<typeof createClientSchema>;
