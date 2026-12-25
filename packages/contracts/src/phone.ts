import { z } from "zod";

/** Pemisah yang biasa diketik orang dan aman dibuang: spasi, tanda hubung, titik, kurung. */
const SEPARATORS = /[\s\-.()]/g;

/** Format E.164: tanda +, kode negara tanpa nol di depan, total 8–15 angka. */
const E164 = /^\+[1-9][0-9]{7,14}$/;

/**
 * Nomor WhatsApp dalam format internasional E.164, misalnya `+6281234567890`. Satu-satunya
 * aturan nomor telepon di aplikasi; dipakai oleh semua isian dan disimpan apa adanya di
 * `users.phone_e164`.
 *
 * Tanda + dan kode negara wajib. Nomor lokal seperti `0812…` ditolak, bukan ditebak negaranya.
 */
export const phoneE164Schema = z
  .string()
  .trim()
  .max(32, "Nomor WA terlalu panjang.")
  .transform((value) => value.replace(SEPARATORS, ""))
  .pipe(
    z
      .string()
      .regex(
        E164,
        "Tulis nomor WA lengkap dengan kode negara, diawali +, misalnya +62 812 3456 7890.",
      ),
  );

/** Nomor disimpan sebagai +62812…; orang mencarinya sebagai 0812…, 62812…, atau 812…. */
export function phoneSearchDigits(q: string): string | null {
  const compact = q.replace(/[\s\-.()]/g, "");
  return /^\+?[0-9]{4,}$/.test(compact) ? compact.replace(/^(\+|0)/, "") : null;
}
