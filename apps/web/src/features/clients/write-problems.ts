import { ApiError } from "@/lib/api-client";
import { isNotSent } from "./stage-dispatch";

/** Pesan di samping tombol yang baru ditekan. */
export function problemOf(error: unknown): string {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  return isStale(error)
    ? "Klien ini sudah diubah orang lain. Data terbaru sudah dimuat; periksa, lalu coba lagi."
    : error.message;
}

/** Kliennya sudah berubah sejak dibaca. */
export const isStale = (error: unknown): boolean =>
  error instanceof ApiError && error.code === "STALE_VERSION";

/** Koneksi putus atau server terganggu: datanya mungkin sudah tersimpan. */
export const isUnknownResult = (error: unknown): boolean =>
  !isNotSent(error) && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500);

/**
 * Pesan untuk pengguna yang sudah meninggalkan layarnya. Yang belum pasti tersimpan tidak disuruh
 * langsung diulang.
 */
export function problemAfterLeaving(error?: unknown): string {
  // Yang mengubahnya bisa jadi percobaan pengguna sendiri yang tersimpan belakangan.
  if (isStale(error)) return "Klien ini sudah berubah. Periksa datanya dulu sebelum mengulang.";
  return error !== undefined && isUnknownResult(error)
    ? "Belum pasti tersimpan. Periksa data kliennya dulu sebelum mengulang."
    : "Data klien belum disimpan. Buka lagi, lalu ulangi.";
}
