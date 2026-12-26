import { type ReactNode, useLayoutEffect, useRef } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { KanbanColumn, type KanbanColumnData } from "./KanbanColumn";

type Props<Item> = {
  /** Nama papan untuk pembaca layar, misalnya "Papan CRM". */
  label: string;
  columns: readonly KanbanColumnData<Item>[];
  itemKey: (item: Item) => string;
  /** Isi kartu, termasuk tombol pindahnya. Papan ini tidak mengenal aturan tahap. */
  renderCard: (item: Item) => ReactNode;
  /** Bagian bawah kolom, misalnya tombol untuk memuat kartu berikutnya. */
  renderFooter?: (columnKey: string) => ReactNode;
  /** Hanya untuk pemuatan pertama. Saat memuat ulang, biarkan kartu lama tetap tampil. */
  loading?: boolean;
};

/** Kolom bersisian yang digeser mendatar di layar sempit. Pindah kolom lewat tombol di kartu. */
export function KanbanBoard<Item>({
  label,
  columns,
  itemKey,
  renderCard,
  renderFooter,
  loading = false,
}: Props<Item>) {
  const board = useRef<HTMLElement>(null);
  const focusedCard = useRef<string | null>(null);

  // Kartu yang pindah kolom dibuat ulang oleh React, jadi tombol yang baru ditekan ikut hilang dan
  // fokus jatuh ke awal halaman. Kembalikan ke kartunya, atau ke papan bila kartunya sudah tidak ada.
  useLayoutEffect(() => {
    if (focusedCard.current === null || document.activeElement !== document.body) return;
    const cards = board.current?.querySelectorAll<HTMLElement>("[data-card-key]") ?? [];
    const card = [...cards].find(({ dataset }) => dataset.cardKey === focusedCard.current);
    (card ?? board.current)?.focus();
    // `focus()` puas walau kartunya baru tampak sebagian. jsdom tidak punya `scrollIntoView`.
    card?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  });

  if (loading) return <LoadingSkeleton variant="board" label={`Memuat ${label}…`} rows={4} />;
  return (
    <section
      ref={board}
      aria-label={label}
      // Bisa difokus supaya papan tanpa kartu pun tetap bisa digeser dengan papan ketik.
      // biome-ignore lint/a11y/noNoninteractiveTabindex: wadah gulir perlu bisa difokus (WCAG 2.1.1)
      tabIndex={0}
      onFocus={({ target }) => {
        const card = target.closest<HTMLElement>("[data-card-key]");
        focusedCard.current = card?.dataset.cardKey ?? null;
      }}
      onBlur={({ target }) => {
        // Chrome juga mengirim blur saat tombolnya dinonaktifkan selama menyimpan. Pengguna belum pergi.
        if (!target.matches(":disabled")) focusedCard.current = null;
      }}
      // `relative` menahan teks `sr-only` di kolom supaya tidak melebarkan halaman.
      className="relative grid auto-cols-[minmax(220px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2.5"
    >
      {columns.map((column) => (
        <KanbanColumn
          key={column.key}
          column={column}
          itemKey={itemKey}
          renderCard={renderCard}
          footer={renderFooter?.(column.key)}
        />
      ))}
    </section>
  );
}
