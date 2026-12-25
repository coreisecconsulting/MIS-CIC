import { z } from "zod";
import { clientStageKeySchema } from "./client-stages";

/** Kartu paling banyak per kolom. Jumlah sebenarnya ada di `total`. */
export const CRM_COLUMN_LIMIT = 50;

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
});
export type CrmCard = z.infer<typeof crmCardSchema>;

export const crmBoardSchema = z.strictObject({
  /** Menurut urutan yang diatur Super Admin. Tahap akhir dan klien terarsip tidak ada di sini. */
  columns: z.array(
    z.strictObject({
      key: z.string(),
      title: z.string(),
      total: z.number(),
      cards: z.array(crmCardSchema).max(CRM_COLUMN_LIMIT),
    }),
  ),
  figures: z.strictObject({
    /** Ditambahkan sejak Senin minggu ini (WIB), tidak terarsip. */
    newThisWeek: z.number(),
    /** Konversi Lead ke Akad (PHASE_4_PLAN 2E): `reached` dari `total` klien yang tidak terarsip. */
    agreement: z.object({ reached: z.number(), total: z.number() }),
  }),
});
export type CrmBoard = z.infer<typeof crmBoardSchema>;
export const crmBoardResponseSchema = z.object({ data: crmBoardSchema });
