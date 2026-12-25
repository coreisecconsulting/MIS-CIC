import { useEffect, useRef } from "react";
import { ApiError } from "@/lib/api-client";

/** Pesan di samping tombol yang baru ditekan. */
export function problemOf(error: unknown): string {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  return error.code === "STALE_VERSION"
    ? "Klien ini sudah diubah orang lain. Data terbaru sudah dimuat; periksa, lalu coba lagi."
    : error.message;
}

/**
 * Pesan untuk pengguna yang sudah meninggalkan layarnya. Bila koneksi putus atau server terganggu,
 * datanya mungkin sudah tersimpan, jadi pengguna tidak disuruh langsung mengulang.
 */
export function problemAfterLeaving(error?: unknown): string {
  const isUnknown =
    error !== undefined &&
    (!(error instanceof ApiError) || error.status === 0 || error.status >= 500);
  return isUnknown
    ? "Belum pasti tersimpan. Periksa data kliennya dulu sebelum mengulang."
    : "Data klien belum disimpan. Buka lagi, lalu ulangi.";
}

/** Penulisan tetap berjalan walau komponennya sudah ditutup. Nilainya false sesudah itu. */
export function useIsOpen() {
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  return isOpen;
}
