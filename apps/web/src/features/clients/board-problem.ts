import type { CrmBoard, CrmCard } from "@cic/contracts";
import { cardsOf } from "./board-columns";
import { isStale, isUnknownResult, problemOf } from "./write-problems";

/** Kegagalan tombol Maju, beserta keadaan kartunya saat pesannya dibuat. */
export type BoardProblem = {
  card: CrmCard;
  error: unknown;
  text: string;
  /** Versi kartu di papan. `gone`: tidak tampil di papan. `unread`: papan terbaru belum terbaca. */
  seen: number | "gone" | "unread";
};

export const findCard = (board: CrmBoard | undefined, id: string): CrmCard | undefined =>
  board?.columns.flatMap(cardsOf).find((card) => card.id === id);

/** Tahapnya mungkin sudah berpindah, jadi peringatannya tidak dihapus oleh tindakan di kartu lain. */
export const mayHaveMoved = ({ error }: BoardProblem): boolean =>
  isUnknownResult(error) || isStale(error);

/**
 * Maju selalu satu langkah dari keadaan terbaru. Bila kliennya ternyata sudah berpindah, menekannya
 * lagi memindahkannya dua tahap, dan riwayatnya tidak bisa dihapus. Karena itu pesannya mengikuti
 * papan terbaru, dan tidak menyuruh mengulang bila tahapnya mungkin sudah berubah. `board` undefined
 * berarti papan terbaru belum terbaca.
 */
export function boardProblemOf(
  card: CrmCard,
  error: unknown,
  board: CrmBoard | undefined,
): BoardProblem {
  const now = findCard(board, card.id);
  const seen = board ? (now?.version ?? "gone") : "unread";
  return { card, error, seen, text: textOf(card, error, now) };
}

function textOf(card: CrmCard, error: unknown, now: CrmCard | undefined): string {
  const isUnknown = isUnknownResult(error);
  if (!isUnknown && !isStale(error)) return problemOf(error);
  if (now && now.version !== card.version)
    return `Klien ini sudah berubah, dan sekarang di tahap ${now.stage.label}. Tekan Maju lagi hanya bila memang ingin memindahkannya dari sana.`;
  if (now && isUnknown)
    return "Sepertinya belum tersimpan karena gangguan. Periksa tahapnya, lalu coba lagi.";
  const reason = isUnknown ? "Belum pasti tersimpan." : "Klien ini sudah diubah.";
  return `${reason} Periksa tahapnya di Data Klien sebelum memindahkannya lagi.`;
}

/**
 * Menyesuaikan pesan dengan papan terbaru: `null` bila kartunya sudah berubah lagi sesudahnya. Yang
 * semula tampak belum tersimpan bisa ternyata tersimpan belakangan, jadi pesannya diganti.
 */
export function settleProblem(
  problem: BoardProblem,
  board: CrmBoard | undefined,
): BoardProblem | null {
  const { card, error, seen } = problem;
  if (!board) return problem;
  const now = findCard(board, card.id)?.version ?? "gone";
  if (now === seen) return problem;
  const mayBeLate = (seen === card.version || seen === "gone") && isUnknownResult(error);
  return seen === "unread" || mayBeLate ? boardProblemOf(card, error, board) : null;
}
