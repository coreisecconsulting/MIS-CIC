import { z } from "zod";
import { createConsultantSchema } from "./consultants";
import { REQUEST_MAX_BYTES } from "./request-limits";

/**
 * Kolom template impor konsultan (Q-35, CONSULTANT_MODULE_DESIGN bagian 11). Nama kolomnya sama
 * dengan berkas ekspor, supaya hasil ekspor bisa disunting lalu diimpor lagi.
 */
export const CONSULTANT_IMPORT_COLUMNS = [
  { key: "email", header: "email" },
  { key: "name", header: "nama_lengkap" },
  { key: "phoneE164", header: "wa" },
  { key: "nickname", header: "panggilan" },
  { key: "gender", header: "jenis_kelamin" },
  { key: "cityCode", header: "kode_kota" },
  { key: "classOriginCode", header: "kode_asal_kelas" },
  { key: "cohortCode", header: "kode_angkatan" },
  { key: "joinedOn", header: "tanggal_bergabung" },
  { key: "expertiseCodes", header: "kode_expertise" },
  { key: "businessSectorCodes", header: "kode_bidang_keahlian" },
  { key: "serviceProvinceCodes", header: "kode_provinsi_wilayah_tugas" },
  { key: "currentActivity", header: "aktivitas" },
] as const;
export type ConsultantImportKey = (typeof CONSULTANT_IMPORT_COLUMNS)[number]["key"];

/** Kode pilihan dari Kategori & Pilihan, misalnya `keuangan-syariah`. Keberadaannya diperiksa server. */
const optionCode = z
  .string()
  .regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u, "Tulis kode pilihan, misalnya keuangan-syariah.")
  .max(100, "Kode pilihan terlalu panjang.");
const unique = (values: string[]) => new Set(values).size === values.length;
const duplicate = "Kode tidak boleh berulang.";
const { shape } = createConsultantSchema;

/** Satu baris impor yang sudah dinormalkan. Batasnya sama dengan formulir konsultan. */
export const consultantImportRowSchema = z.strictObject({
  email: shape.email,
  name: shape.name,
  phoneE164: shape.phoneE164,
  nickname: shape.nickname,
  gender: shape.gender,
  cityCode: shape.cityCode,
  classOriginCode: optionCode,
  cohortCode: optionCode,
  joinedOn: shape.joinedOn,
  expertiseCodes: z
    .array(optionCode)
    .min(1, "Isi minimal satu kode expertise.")
    .max(20, "Paling banyak 20 kode expertise.")
    .refine(unique, duplicate),
  businessSectorCodes: z
    .array(optionCode)
    .max(20, "Paling banyak 20 kode bidang keahlian.")
    .refine(unique, duplicate),
  serviceProvinceCodes: shape.serviceProvinceCodes,
  currentActivity: shape.currentActivity.unwrap(),
}) satisfies z.ZodType<Record<ConsultantImportKey, unknown>>;
export type ConsultantImportRow = z.infer<typeof consultantImportRowSchema>;

/** Dikecilkan dari 20 berdasarkan pengukuran CPU lokal (CONSULTANT_MODULE_DESIGN bagian 11). */
export const CONSULTANT_IMPORT_CHUNK = 10;

/**
 * Batas ukuran satu permintaan, sama dengan endpoint lain. Potongan sah terbesar, dengan setiap
 * isian sepanjang batasnya dan hurufnya tiga byte, sekitar 150 KB (diuji); potongan biasa sekitar 5 KB.
 */
export const CONSULTANT_IMPORT_MAX_BYTES = REQUEST_MAX_BYTES;

/** `dryRun` memeriksa semuanya tanpa menulis apa pun. */
export const consultantImportRequestSchema = z.strictObject({
  dryRun: z.boolean(),
  rows: z.array(consultantImportRowSchema).min(1).max(CONSULTANT_IMPORT_CHUNK),
});
export type ConsultantImportRequest = z.infer<typeof consultantImportRequestSchema>;

/**
 * Hasil per baris, dengan urutan yang sama seperti permintaan.
 * - `ready`: lolos pemeriksaan. Saat menyimpan, berarti belum tersimpan karena baris lain gagal.
 * - `imported`: tersimpan.
 * - `exists`: sudah menjadi konsultan dengan data yang sama; dilewati.
 * - `archived`: sama seperti `exists`, tetapi profilnya terarsip. Tidak pernah dipulihkan di sini.
 */
export const consultantImportResultSchema = z.strictObject({
  status: z.enum(["ready", "imported", "exists", "archived", "failed"]),
  code: z.string().nullable(),
  issues: z.array(
    z.strictObject({
      field: z.enum(CONSULTANT_IMPORT_COLUMNS.map(({ key }) => key)),
      message: z.string(),
    }),
  ),
});
export type ConsultantImportResult = z.infer<typeof consultantImportResultSchema>;
export const consultantImportResponseSchema = z.strictObject({
  data: z.array(consultantImportResultSchema),
});
