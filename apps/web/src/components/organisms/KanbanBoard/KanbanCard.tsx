import type { ReactNode } from "react";

type Props = { cardKey: string; children: ReactNode };

/** Kotak satu kartu. Bisa difokus lewat kode supaya fokus bisa kembali ke sini sesudah pindah kolom. */
export function KanbanCard({ cardKey, children }: Props) {
  return (
    <li
      data-card-key={cardKey}
      tabIndex={-1}
      className="mt-2.5 rounded-xl border border-line bg-surface p-3 wrap-anywhere"
    >
      {children}
    </li>
  );
}
