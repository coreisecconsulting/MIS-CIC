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
};

export function KanbanColumn<Item>({ column, itemKey, renderCard }: Props<Item>) {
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
        <ul>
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
    </section>
  );
}
