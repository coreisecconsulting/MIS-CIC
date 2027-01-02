import { z } from "zod";
import { pageSchema } from "./list";
import { HIDDEN_IN_PARAGRAPH, HIDDEN_MESSAGE, visibleText } from "./text";

/** Ikon yang bisa dipilih. Gambarnya ada di `service-icons.ts` aplikasi web. */
export const serviceIconSchema = z.enum([
  "briefcase",
  "clipboard-check",
  "building",
  "file-search",
  "map-pin",
  "store",
  "workflow",
  "refresh",
  "file-pen",
  "messages",
]);
export type ServiceIcon = z.infer<typeof serviceIconSchema>;

/** Kunci tetap sebuah layanan. Keberadaannya diperiksa server, bukan kontrak ini. */
export const programKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,59}$/, "Layanan tidak dikenal.");

/** Paling banyak layanan, termasuk yang nonaktif. Daftarnya dikirim utuh, tanpa halaman. */
export const PROGRAM_LIMIT = 100;

/** Satu layanan di Master Layanan: satu sumber untuk landing, portal, pengajuan, dan CRM. */
export const programSchema = z.strictObject({
  id: z.string(),
  key: programKeySchema,
  name: z.string(),
  summary: z.string().nullable(),
  icon: serviceIconSchema,
  /** Tampil di halaman depan. */
  isPublic: z.boolean(),
  /** Bisa diajukan member dari portal. */
  isRequestable: z.boolean(),
  /** Yang nonaktif hilang dari halaman depan dan formulir; data lamanya tetap. */
  isActive: z.boolean(),
  version: z.number().int().positive(),
});
export type Program = z.infer<typeof programSchema>;
export const programPageSchema = pageSchema(programSchema);
export const programResponseSchema = z.object({ data: programSchema });

export const createProgramSchema = z.strictObject({
  name: visibleText(2, 80, "Isi minimal 2 huruf."),
  /** Kosong berarti tanpa keterangan. */
  summary: z
    .string()
    .trim()
    .max(300, "Maksimal 300 huruf.")
    .refine((value) => !HIDDEN_IN_PARAGRAPH.test(value), HIDDEN_MESSAGE),
  icon: serviceIconSchema,
  isPublic: z.boolean(),
  isRequestable: z.boolean(),
});
export type CreateProgram = z.infer<typeof createProgramSchema>;

const version = z.number().int().positive();
/** Yang tidak dikirim tidak berubah. `version` adalah versi yang sedang dilihat pengguna. */
export const updateProgramSchema = createProgramSchema
  .partial()
  .extend({ isActive: z.boolean().optional(), version });
export type UpdateProgram = z.infer<typeof updateProgramSchema>;

export const moveProgramSchema = z.strictObject({ direction: z.enum(["up", "down"]), version });
export type MoveProgram = z.infer<typeof moveProgramSchema>;

/** Pilihan saringan di daftar pengajuan, termasuk yang nonaktif supaya data lama tetap bisa dicari. */
export const requestProgramsResponseSchema = z.object({
  data: z.array(z.strictObject({ key: programKeySchema, name: z.string() })),
});
export type RequestProgram = z.infer<typeof requestProgramsResponseSchema>["data"][number];

/** Seluruh isi yang boleh tampil ke publik di `GET /api/v1/public/landing/services`. */
export const publicServicesResponseSchema = z.strictObject({
  data: z
    .array(
      z.strictObject({
        key: programKeySchema,
        name: z.string().min(1),
        summary: z.string().nullable(),
        icon: serviceIconSchema,
      }),
    )
    .max(PROGRAM_LIMIT),
});
export type PublicService = z.infer<typeof publicServicesResponseSchema>["data"][number];
