import { z } from "zod";
import { followUpMarkerSchema } from "./client-followups";
import { listQuerySchema, pageSchema } from "./list";
import { optionSetSchema } from "./master-data";
import { phoneE164Schema } from "./phone";
import { HIDDEN, HIDDEN_IN_PARAGRAPH, HIDDEN_MESSAGE } from "./text";

const qualificationSchema = z.enum(["qualified", "not_qualified", "needs_data"]);
const clientStatusSchema = z.enum(["prospect", "client", "active", "completed", "lost"]);
const optionId = z.string().min(1).max(100).nullable();
const count = z.number().int("Isi bilangan bulat.").min(0).max(100_000).nullable();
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
  qualification: qualificationSchema,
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

const version = z.number().int().min(1);
export const clientVersionSchema = z.strictObject({ version });
export type ClientVersion = z.infer<typeof clientVersionSchema>;
export const clientVersionResponseSchema = z.object({ data: clientVersionSchema });

/**
 * Hanya isian yang diubah. Yang tidak disebut tidak disentuh; `null` mengosongkan isian yang tidak
 * wajib. Kode, tahap, pembuat, waktu, dan arsip ditolak seperti saat menambah.
 */
export const updateClientSchema = createClientSchema
  .partial()
  .extend({ version, confirmSamePhone: z.boolean().optional() })
  .refine(
    ({ version: _, confirmSamePhone: __, ...changes }) =>
      Object.values(changes).some((value) => value !== undefined),
    "Pilih data yang akan diubah.",
  );
export type UpdateClient = z.infer<typeof updateClientSchema>;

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

/** Belum disimpan: nomor WA-nya dipakai klien lain. */
const samePhone = z.object({
  status: z.literal("same-phone"),
  matches: z.array(similarClientSchema).min(1),
});
const saved = { id: z.string(), code: z.string() };
export const createClientResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("created"), ...saved }),
  /** Permintaan yang sama sudah tersimpan sebelumnya. Isian yang baru dikirim tidak dipakai. */
  z.object({ status: z.literal("existing"), ...saved }),
  samePhone,
]);
export type CreateClientResult = z.infer<typeof createClientResultSchema>;
export const updateClientResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("updated"), version }),
  samePhone,
]);
export type UpdateClientResult = z.infer<typeof updateClientResultSchema>;
export const updateClientResponseSchema = z.object({ data: updateClientResultSchema });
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
        /** `provinceCode` supaya pilihan kota di formulir ubah bisa terisi. */
        city: reference.extend({ provinceCode: z.string() }).nullable(),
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
        /** Pemilik usahanya punya akun Member yang terhubung. */
        hasMember: z.boolean(),
      })
      .optional(),
    notes: z.strictObject({ lostReason: z.string().nullable() }).optional(),
    origin: z
      .strictObject({
        code: z.string(),
        stage: z.object({ key: z.string(), label: z.string() }),
        status: clientStatusSchema,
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

/** ID pilihan untuk menyaring. Teks kosong berarti tanpa saringan. */
const filterId = z.string().max(100).default("");

/**
 * Isi permintaan daftar klien. Dikirim di badan permintaan, tidak pernah di alamat, karena `q` bisa
 * berisi nama atau nomor telepon. `strictObject`: menyaring atau mengurutkan menurut kolom lain,
 * misalnya kontak atau keuangan, ditolak, bukan diabaikan.
 */
export const clientSearchSchema = listQuerySchema.extend({
  stage: filterId,
  status: clientStatusSchema.or(z.literal("")).default(""),
  qualification: qualificationSchema.or(z.literal("")).default(""),
  sector: filterId,
  source: filterId,
  province: filterId,
  pic: filterId,
  archive: z.enum(["active", "archived"]).default("active"),
  sort: z
    .enum(["createdAt:desc", "createdAt:asc", "name:asc", "name:desc", "stage:asc"])
    .default("createdAt:desc"),
});
export type ClientSearch = z.infer<typeof clientSearchSchema>;

export const clientSummarySchema = z.strictObject({
  id: z.string(),
  code: z.string(),
  businessName: z.string(),
  /** Tidak ada bagi yang tidak boleh melihat identitas pemilik. */
  ownerName: z.string().optional(),
  sector: z.string().nullable(),
  city: z.string().nullable(),
  pic: z.string().nullable(),
  /**
   * Tidak ada bagi yang tidak boleh melihat catatan klien; null bila kliennya selesai, tidak lanjut,
   * atau terarsip.
   */
  followUp: followUpMarkerSchema.nullable().optional(),
  stage: z.object({ key: z.string(), label: z.string() }),
  status: clientStatusSchema,
  qualification: qualificationSchema,
  createdAt: z.iso.datetime(),
  archivedAt: z.iso.datetime().nullable(),
});
export type ClientSummary = z.infer<typeof clientSummarySchema>;

export const clientPageSchema = pageSchema(clientSummarySchema).extend({
  /** Semua tahap, dengan saringan dan pencarian yang sama kecuali saringan tahap. */
  stageCounts: z.array(z.object({ key: z.string(), total: z.number() })),
});
export type ClientPage = z.infer<typeof clientPageSchema>;

export const clientFilterOptionsSchema = z.object({
  /** `id` berisi kunci tahap. */
  stages: z.array(reference),
  sectors: z.array(reference),
  sources: z.array(reference),
  /** Yang sekarang menjadi PIC klien. */
  pics: z.array(reference),
});
export type ClientFilterOptions = z.infer<typeof clientFilterOptionsSchema>;
export const clientFilterOptionsResponseSchema = z.object({ data: clientFilterOptionsSchema });
