import { z } from "zod";

export const loginOptionsSchema = z.object({
  data: z.object({
    google: z.boolean(),
    /** Akun contoh, hanya terisi di komputer lokal. */
    localUsers: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
});
export type LoginOptions = z.infer<typeof loginOptionsSchema>["data"];

export const localLoginSchema = z.strictObject({ userId: z.string().min(1) });

/** Alasan login ditolak, dikirim ke halaman login lewat `/app/masuk?gagal=...`. */
export const loginFailureSchema = z.enum([
  "belum-terdaftar",
  "akun-nonaktif",
  "akun-google-berbeda",
  "dibatalkan",
  "gangguan",
  "belum-disiapkan",
]);
export type LoginFailure = z.infer<typeof loginFailureSchema>;
