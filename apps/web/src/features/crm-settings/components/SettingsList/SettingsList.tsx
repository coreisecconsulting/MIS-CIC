import type { ReactNode } from "react";
import { Button } from "@/components/atoms/Button";

type Item = { key: string; label: string };
type Props<Row extends Item> = {
  items: readonly Row[];
  /** Keterangan kecil di bawah nama. */
  describe: (item: Row) => string;
  /** Tombol sebelum Ubah, misalnya urutan. */
  before?: (item: Row, index: number) => ReactNode;
  onEdit: (item: Row) => void;
};

/** Daftar pendek bernomor dengan tombol Ubah di setiap barisnya. */
export function SettingsList<Row extends Item>({ items, describe, before, onEdit }: Props<Row>) {
  return (
    <ol className="divide-y divide-line">
      {items.map((item, index) => (
        <li key={item.key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
          <span className="min-w-0 flex-1 basis-40">
            <span className="block font-medium break-words">
              {index + 1}. {item.label}
            </span>
            <span className="block text-small text-ink-soft">{describe(item)}</span>
          </span>
          <span className="inline-flex gap-2">
            {before?.(item, index)}
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Ubah ${item.label}`}
              onClick={() => onEdit(item)}
            >
              Ubah
            </Button>
          </span>
        </li>
      ))}
    </ol>
  );
}
