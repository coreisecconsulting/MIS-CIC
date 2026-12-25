import { ApiError } from "@/lib/api-client";

/** Pesan di samping tombol yang baru ditekan. */
export function problemOf(error: unknown): string {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  return error.code === "STALE_VERSION"
    ? "Klien ini sudah diubah orang lain. Data terbaru sudah dimuat; periksa, lalu coba lagi."
    : error.message;
}

/** Koneksi putus atau server terganggu: datanya mungkin sudah tersimpan. */
export const isUnknownResult = (error: unknown): boolean =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

/**
 * Pesan untuk pengguna yang sudah meninggalkan layarnya. Yang belum pasti tersimpan tidak disuruh
 * langsung diulang.
 */
export function problemAfterLeaving(error?: unknown): string {
  return error !== undefined && isUnknownResult(error)
    ? "Belum pasti tersimpan. Periksa data kliennya dulu sebelum mengulang."
    : "Data klien belum disimpan. Buka lagi, lalu ulangi.";
}
