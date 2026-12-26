import { onlineManager } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";

/** Yang biasa selesai jauh di bawah satu detik. Sesudah ini hasilnya dianggap belum pasti. */
const ANSWER_LIMIT_MS = 30_000;
/** Pengiriman yang tertahan lebih lama dari ini sejak ditekan tidak lagi dikirim. */
const DISPATCH_LIMIT_MS = 1000;
const NOT_SENT = "NOT_SENT";

export const OFFLINE_REASON = "Tidak ada koneksi internet. Sambungkan lagi, lalu ulangi.";
/** Untuk klien yang perpindahan sebelumnya belum pasti: "belum dipindahkan" bisa keliru. */
export const LAST_NOT_SENT =
  "Perpindahan terakhir tidak dikirim karena tidak ada koneksi. Periksa tahapnya sebelum mengulang.";

/** Pasti belum sampai ke server, jadi tahapnya pasti belum berubah oleh tindakan ini. */
export const isNotSent = (error: unknown): boolean =>
  error instanceof ApiError && error.code === NOT_SENT;

export const isOffline = (): boolean => !onlineManager.isOnline();

/** Satu kali menekan tombol. Tidak bisa dipakai lagi sesudah koneksinya sempat putus. */
export type Press = { at: number; wasInterrupted: () => boolean };

/**
 * Mengirim perpindahan tahap tepat satu kali, sekarang atau tidak sama sekali.
 *
 * TanStack Query menahan penulisan selagi offline dan mengirimnya sendiri begitu tersambung. Layar
 * sudah menolaknya lebih dulu, tetapi koneksi bisa putus sesaat sesudah itu. Karena itu diperiksa
 * lagi di sini, tepat sebelum terkirim: bila sempat putus sejak ditekan, juga bila langsung pulih,
 * pengguna harus menekannya lagi.
 *
 * Sesudah terkirim, tidak ada jawaban bukan berarti gagal: permintaannya tidak dibatalkan dan masih
 * bisa tersimpan. Galatnya dibuat sama dengan koneksi putus, supaya diperlakukan belum pasti.
 */
export async function dispatchOnce<T>(press: Press, send: () => Promise<T>): Promise<T> {
  if (press.wasInterrupted() || Date.now() - press.at > DISPATCH_LIMIT_MS)
    throw new ApiError(`Klien belum dipindahkan. ${OFFLINE_REASON}`, 0, NOT_SENT);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ApiError("Server belum menjawab.", 0, "TIMEOUT")),
      ANSWER_LIMIT_MS,
    );
  });
  try {
    return await Promise.race([send(), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Memulai satu perpindahan, dan mengawasi koneksinya sejak tombolnya ditekan.
 *
 * Selagi menunggu, browser meminta konfirmasi bila halamannya ditutup atau dimuat ulang. Hanya
 * perlindungan tambahan: browser boleh tidak menampilkannya, dan penulisannya tetap berjalan.
 */
export async function pressOnce<T>(
  isStill: () => boolean,
  start: (press: Press) => Promise<T>,
): Promise<T> {
  let interrupted = isOffline();
  const stopWatching = onlineManager.subscribe((isOnline) => {
    if (!isOnline) interrupted = true;
  });
  const ask = (event: BeforeUnloadEvent) => {
    if (isStill()) event.preventDefault();
  };
  window.addEventListener("beforeunload", ask);
  try {
    return await start({ at: Date.now(), wasInterrupted: () => interrupted });
  } finally {
    stopWatching();
    window.removeEventListener("beforeunload", ask);
  }
}
