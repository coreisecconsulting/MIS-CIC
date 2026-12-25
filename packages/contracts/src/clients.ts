import { z } from "zod";
import { optionSetSchema } from "./master-data";
import { phoneE164Schema } from "./phone";

const optionId = z.string().min(1).max(100).nullable();
const count = z.number().int("Isi bilangan bulat.").min(0).max(100_000).nullable();
/** Karakter kendali dan karakter tak terlihat, termasuk pembalik arah tulisan. */
const HIDDEN = /[\p{Cc}\p{Cf}]/u;
/** Sama, tetapi baris baru dan tab boleh. */
const HIDDEN_IN_PARAGRAPH = /[^\P{Cc}\n\r\t]/u;
const HIDDEN_MESSAGE = "Ada karakter yang tidak terlihat. Ketik ulang isiannya.";
const optionalText = (max: number, hidden: RegExp) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} huruf.`)
    .refine((value) => !hidden.test(value), HIDDEN_MESSAGE)
    .transform((value) => value || null)
    .nullable();

/** Hanya tiga isian ini yang wajib saat menambah klien (PHASE_4_PLAN 2E). */
const requiredFields = {
  businessName: z
    .string()
    .trim()
    .min(2, "Isi nama usaha.")
    .max(160, "Maksimal 160 huruf.")
    .refine((value) => !HIDDEN.test(value), HIDDEN_MESSAGE),
  ownerName: z
    .string()
    .trim()
    .min(2, "Isi nama pemilik.")
    .max(120, "Maksimal 120 huruf.")
    .refine((value) => !HIDDEN.test(value), HIDDEN_MESSAGE),
  ownerPhoneE164: phoneE164Schema,
};

/** Dilengkapi bertahap. Siapa yang boleh mengisi apa diperiksa server per kelompok data. */
const gradualFields = {
  ownerPosition: optionalText(120, HIDDEN),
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
  businessModel: optionalText(2000, HIDDEN_IN_PARAGRAPH),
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

export const createClientRequestSchema = createClientSchema.extend({
  /** Dibuat sekali saat formulir dibuka. Kiriman ulang dengan ID yang sama tidak membuat klien baru. */
  requestId: z.uuid().toLowerCase(),
  /** Pengguna sudah melihat klien lain yang memakai nomor WA ini, dan tetap ingin menyimpan. */
  confirmSamePhone: z.boolean().optional(),
});
export type CreateClientRequest = z.infer<typeof createClientRequestSchema>;

export const similarClientSchema = z.object({
  code: z.string(),
  businessName: z.string(),
  isArchived: z.boolean(),
});
export type SimilarClient = z.infer<typeof similarClientSchema>;

const saved = { id: z.string(), code: z.string() };
export const createClientResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("created"), ...saved }),
  /** Permintaan yang sama sudah tersimpan sebelumnya. Isian yang baru dikirim tidak dipakai. */
  z.object({ status: z.literal("existing"), ...saved }),
  /** Belum disimpan: nomor WA-nya dipakai klien lain. */
  z.object({ status: z.literal("same-phone"), matches: z.array(similarClientSchema).min(1) }),
]);
export type CreateClientResult = z.infer<typeof createClientResultSchema>;
export const createClientResponseSchema = z.object({ data: createClientResultSchema });

const reference = z.object({ id: z.string(), label: z.string() });
const named = reference.nullable();

/**
 * Rincian klien, dibagi menurut kelompok data. Kelompok yang tidak boleh dilihat **tidak ada** di
 * jawaban, bukan kosong; `strictObject` menolak kolom yang tersesat ke kelompok lain.
 */
export const clientDetailSchema = z.strictObject({
  id: z.string(),
  version: z.number(),
  groups: z.strictObject({
    summary: z.strictObject({ businessName: z.string(), sector: named }).optional(),
    identity: z
      .strictObject({
        ownerName: z.string(),
        ownerPhoneE164: z.string(),
        ownerPosition: z.string().nullable(),
      })
      .optional(),
    business: z
      .strictObject({
        ownership: named,
        legalForm: named,
        businessAge: named,
        city: named,
        employeeCount: z.number().nullable(),
        branchCount: z.number().nullable(),
      })
      .optional(),
    staffing: z.strictObject({ payScheme: named, dutyClarity: named }).optional(),
    operations: z.strictObject({ dailyManager: named }).optional(),
    financial: z.strictObject({ revenueRange: named, capitalSource: named }).optional(),
    performance: z
      .strictObject({ businessModel: z.string().nullable(), operatingPhase: named })
      .optional(),
    system: z
      .strictObject({
        qualification: gradualFields.qualification,
        intakeSource: named,
        pic: named,
      })
      .optional(),
    notes: z.strictObject({ lostReason: z.string().nullable() }).optional(),
    origin: z
      .strictObject({
        code: z.string(),
        stage: z.object({ key: z.string(), label: z.string() }),
        status: z.enum(["prospect", "client", "active", "completed", "lost"]),
        createdBy: z.string(),
        createdAt: z.iso.datetime(),
        updatedAt: z.iso.datetime(),
        archivedAt: z.iso.datetime().nullable(),
      })
      .optional(),
  }),
});
export type ClientDetail = z.infer<typeof clientDetailSchema>;
export const clientDetailResponseSchema = z.object({ data: clientDetailSchema });

export const clientFormOptionsSchema = z.object({
  options: z.array(reference.extend({ set: optionSetSchema })),
  sources: z.array(reference),
  /** Akun Tim Pusat yang aktif. */
  pics: z.array(reference),
});
export type ClientFormOptions = z.infer<typeof clientFormOptionsSchema>;
export const clientFormOptionsResponseSchema = z.object({ data: clientFormOptionsSchema });
