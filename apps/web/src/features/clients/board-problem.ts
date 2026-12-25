import type { CrmBoard, CrmCard } from "@cic/contracts";
import { isUnknownResult, problemOf } from "./write-problems";

/** Kegagalan tombol Maju, beserta keadaan kartunya saat pesannya dibuat. */
export type BoardProblem = {
  card: CrmCard;
  text: string;
  /**
   * Versi kartu sesudah papan dimuat ulang. `gone`: tidak ada lagi di papan. `unread`: papannya gagal
   * dimuat, jadi keadaannya belum diketahui.
   */
  seen: number | "gone" | "unread";
};

export const findCard = (board: CrmBoard | undefined, id: string): CrmCard | undefined =>
  board?.columns.flatMap(({ cards }) => cards).find((card) => card.id === id);

/**
 * Maju selalu satu langkah dari keadaan terbaru. Bila jawabannya hilang padahal sudah tersimpan,
 * menekannya lagi memindahkan klien dua tahap, dan riwayatnya tidak bisa dihapus. Karena itu hasil
 * yang tidak pasti dicocokkan dengan papan yang baru. `board` undefined berarti gagal dimuat.
 */
export function boardProblemOf(
  card: CrmCard,
  error: unknown,
  board: CrmBoard | undefined,
): BoardProblem {
  const now = findCard(board, card.id);
  const seen = board ? (now?.version ?? "gone") : "unread";
  if (!isUnknownResult(error)) return { card, seen, text: problemOf(error) };
  if (now?.version === card.version)
    return { card, seen, text: "Belum tersimpan karena gangguan. Coba lagi." };
  if (now)
    return {
      card,
      seen,
      text: `Jawaban server tidak sampai, dan klien ini sekarang di tahap ${now.stage.label}. Tekan Maju lagi hanya bila memang ingin memindahkannya dari sana.`,
    };
  return {
    card,
    seen,
    text: "Belum pasti tersimpan. Buka rinciannya dan periksa tahapnya sebelum memindahkan lagi.",
  };
}

/** Pesan lama hilang begitu kartunya berubah lagi sesudahnya. */
export function isStillTrue({ card, seen }: BoardProblem, board: CrmBoard | undefined): boolean {
  if (!board || seen === "unread") return true;
  const now = findCard(board, card.id);
  return seen === "gone" ? now === undefined : now?.version === seen;
}
