import { type ReactNode, useId } from "react";
import { KanbanCard } from "./KanbanCard";

export type KanbanColumnData<Item> = {
  key: string;
  title: string;
  items: readonly Item[];
  /** Jumlah sebenarnya, bila daftar dari server dipotong oleh batasnya. */
  total?: number;
};

type Props<Item> = {
  column: KanbanColumnData<Item>;
  itemKey: (item: Item) => string;
  renderCard: (item: Item) => ReactNode;
  footer?: ReactNode;
};

export function KanbanColumn<Item>({ column, itemKey, renderCard, footer }: Props<Item>) {
  const titleId = useId();
  const { title, items, total = items.length } = column;
  return (
    <section aria-labelledby={titleId} className="min-h-30 rounded-card bg-canvas p-3">
      <h2 id={titleId} className="flex items-center justify-between gap-2 text-sm font-bold">
        {title}
        <span className="rounded-full bg-surface px-2.5 py-0.5 font-medium text-ink-soft">
          {total}
          <span className="sr-only"> kartu</span>
        </span>
      </h2>
      {items.length === 0 ? (
        <p className="mt-2.5 text-sm text-ink-soft">Kosong</p>
      ) : (
        // Di desktop kolom yang panjang bergulir sendiri. Di HP tidak, supaya gulirnya tidak bersarang.
        // Jarak kecilnya memberi tempat bagi garis fokus.
        <ul className="desktop:-mx-1 desktop:max-h-[75dvh] desktop:overflow-y-auto desktop:px-1 desktop:pb-1">
          {items.map((item) => (
            <KanbanCard key={itemKey(item)} cardKey={itemKey(item)}>
              {renderCard(item)}
            </KanbanCard>
          ))}
        </ul>
      )}
      {total > items.length && (
        <p className="mt-2.5 text-sm text-ink-soft">
          Menampilkan {items.length} dari {total}.
        </p>
      )}
      {footer}
    </section>
  );
}
