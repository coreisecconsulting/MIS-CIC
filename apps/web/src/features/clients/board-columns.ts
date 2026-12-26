import { CRM_COLUMN_SIZES, type CrmBoard, type CrmCard, type CrmColumn } from "@cic/contracts";

/** Jawaban papan, beserta klien yang diminta tetap tampil saat papan itu dibaca. */
export type BoardRead = { data: CrmBoard; keep: readonly string[] };

/** Semua kartu yang tampil di satu kolom: yang dipertahankan di atas, lalu yang biasa. */
export const cardsOf = ({ kept, cards }: CrmColumn): CrmCard[] => [...kept, ...cards];

/** Alamat papan. Kolom yang sudah dimuat lebih banyak tetap sebanyak itu sesudah dibaca ulang. */
export function boardPath(
  size: number,
  board: CrmBoard | undefined,
  keep: readonly string[],
): string {
  const more = (board?.columns ?? []).filter(({ limit }) => limit > size);
  const query = new URLSearchParams();
  if (size !== CRM_COLUMN_SIZES[0]) query.set("size", String(size));
  if (more.length > 0) query.set("more", more.map(({ key, limit }) => `${key}:${limit}`).join());
  if (keep.length > 0) query.set("keep", keep.join());
  const text = query.toString();
  return text ? `/crm/board?${text}` : "/crm/board";
}

export const replaceColumn = (board: CrmBoard, column: CrmColumn): CrmBoard => ({
  ...board,
  columns: board.columns.map((item) => (item.key === column.key ? column : item)),
});

/**
 * Memasang kolom yang baru dibaca. Null bila tidak cocok dengan papan yang tampil: ada kartu yang
 * meninggalkan kolom ini, atau yang masih tampil di kolom lain. Kliennya sudah berpindah sejak papan
 * dibaca, jadi seluruh papan harus dibaca ulang supaya kartunya tidak hilang atau tampil dua kali.
 */
export function mergeColumn(board: CrmBoard, column: CrmColumn): CrmBoard | null {
  const ids = new Set(cardsOf(column).map(({ id }) => id));
  const fits = board.columns.every((item) =>
    cardsOf(item).every(({ id }) => ids.has(id) === (item.key === column.key)),
  );
  return fits ? replaceColumn(board, column) : null;
}
