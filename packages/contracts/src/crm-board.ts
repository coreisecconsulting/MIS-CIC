import { z } from "zod";
import { followUpMarkerSchema } from "./client-followups";
import { clientStageKeySchema } from "./client-stages";

/** Kartu biasa paling banyak per kolom. Jumlah sebenarnya ada di `total`. */
export const CRM_COLUMN_LIMIT = 50;
/** Pilihan jumlah kartu awal per kolom. Yang pertama adalah bawaannya. */
export const CRM_COLUMN_SIZES = [5, 10, 20] as const;
/** Klien paling banyak yang boleh diminta tetap tampil dalam satu pembacaan. */
export const CRM_KEPT_LIMIT = 20;

/** Tanpa nama pemilik, WA, atau data lain di luar ringkasan, untuk peran mana pun. */
export const crmCardSchema = z.strictObject({
  id: z.string(),
  code: z.string(),
  businessName: z.string(),
  stage: z.object({ key: clientStageKeySchema, label: z.string() }),
  pic: z.string().nullable(),
  /** Sertakan saat memajukan klien. */
  version: z.number(),
  /** Tujuan tombol Maju bagi pengguna ini, atau null bila tidak ada yang boleh. */
  next: z.object({ key: clientStageKeySchema, label: z.string() }).nullable(),
  /** Tidak ada bagi yang tidak boleh melihat catatan klien. */
  followUp: followUpMarkerSchema.optional(),
});
export type CrmCard = z.infer<typeof crmCardSchema>;

export const crmColumnSchema = z.strictObject({
  key: z.string(),
  title: z.string(),
  total: z.number(),
  /** Batas `cards` yang dipakai pembacaan ini. */
  limit: z.number(),
  /** Terbaru lebih dulu. */
  cards: z.array(crmCardSchema).max(CRM_COLUMN_LIMIT),
  /** Yang diminta lewat `keep` dan berada di luar `cards`. Sudah termasuk dalam `total`. */
  kept: z.array(crmCardSchema).max(CRM_KEPT_LIMIT),
  /** Tahap di kolom ini, untuk membuka daftarnya di Data Klien. */
  stages: z.array(z.object({ key: clientStageKeySchema, label: z.string(), total: z.number() })),
});
export type CrmColumn = z.infer<typeof crmColumnSchema>;
export const crmColumnResponseSchema = z.object({ data: crmColumnSchema });

export const crmBoardSchema = z.strictObject({
  /** Menurut urutan yang diatur Super Admin. Tahap akhir dan klien terarsip tidak ada di sini. */
  columns: z.array(crmColumnSchema),
  figures: z.strictObject({
    /** Ditambahkan sejak Senin minggu ini (WIB), tidak terarsip. */
    newThisWeek: z.number(),
    /** Konversi Lead ke Akad (PHASE_4_PLAN 2E): `reached` dari `total` klien yang tidak terarsip. */
    agreement: z.object({ reached: z.number(), total: z.number() }),
    /** Klien di papan. Tidak ada bagi yang tidak boleh melihat catatan klien. */
    followUps: z.strictObject({ never: z.number(), overdue: z.number() }).optional(),
  }),
});
export type CrmBoard = z.infer<typeof crmBoardSchema>;
export const crmBoardResponseSchema = z.object({ data: crmBoardSchema });

const limit = z.coerce.number().int().min(1).max(CRM_COLUMN_LIMIT);
/**
 * ID klien yang tetap ditampilkan walau berada di luar batas kolomnya, dipisah koma. Hanya
 * permintaan: yang terarsip, di tahap akhir, atau tidak ada diabaikan tanpa pemberitahuan.
 */
const keep = z
  .string()
  .regex(/^([\w-]{1,64}(,[\w-]{1,64})*)?$/, "Daftar klien tidak dikenal.")
  .default("")
  .transform((text) => [...new Set(text.split(",").filter(Boolean))])
  .refine((ids) => ids.length <= CRM_KEPT_LIMIT, `Maksimal ${CRM_KEPT_LIMIT} klien.`);

export const crmBoardQuerySchema = z.strictObject({
  size: z.coerce
    .number()
    .refine((size) => CRM_COLUMN_SIZES.some((allowed) => allowed === size), "Pilih 5, 10, atau 20.")
    .default(CRM_COLUMN_SIZES[0]),
  /** Kolom yang sudah dimuat lebih banyak, misalnya `new:15,closing:10`. */
  more: z
    .string()
    .regex(/^([a-z_]{1,40}:\d{1,2}(,[a-z_]{1,40}:\d{1,2}){0,19})?$/, "Batas kolom tidak dikenal.")
    .default("")
    .transform((text) =>
      Object.fromEntries(
        text
          .split(",")
          .filter(Boolean)
          .map((item) => item.split(":")),
      ),
    )
    .pipe(z.record(z.string(), limit)),
  keep,
});
export type CrmBoardQuery = z.infer<typeof crmBoardQuerySchema>;

export const crmColumnQuerySchema = z.strictObject({ limit, keep });
export type CrmColumnQuery = z.infer<typeof crmColumnQuerySchema>;
