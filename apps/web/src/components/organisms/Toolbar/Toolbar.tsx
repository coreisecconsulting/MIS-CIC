import type { ReactNode } from "react";

/** Baris di atas tabel untuk pencarian, filter, dan tombol tambah. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-3">{children}</div>;
}
