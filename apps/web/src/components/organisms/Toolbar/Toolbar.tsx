import type { ReactNode } from "react";

/** Banyak filter: pencarian paling lebar, pilihan berbagi sisa baris, dan dua kolom di HP. */
const manyFilters =
  "desktop:[&>input]:basis-60 [&>select]:min-w-0 [&>select]:flex-1 [&>select]:basis-36 max-desktop:[&>select]:basis-[calc(50%-6px)]";

type Props = { children: ReactNode; manyFilters?: boolean };

/** Baris di atas tabel untuk pencarian, filter, dan tombol tambah. */
export function Toolbar({ children, manyFilters: many = false }: Props) {
  return (
    <div className={`mb-4 flex flex-wrap items-center gap-3 ${many ? manyFilters : ""}`}>
      {children}
    </div>
  );
}
