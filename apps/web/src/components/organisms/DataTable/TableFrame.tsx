import type { ReactNode } from "react";

export type Column<Row> = { header: string; cell: (row: Row) => ReactNode };

type Props<Row> = {
  caption: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  /** Data sebelumnya masih tampil selagi halaman baru dimuat. */
  busy: boolean;
  onRowClick?: ((row: Row) => void) | undefined;
  /** Kaki tabel, misalnya tombol halaman. */
  footer: ReactNode;
};

/** Bentuk tabel di desktop dan kartu di HP, tanpa mengatur pemuatan atau jenis halamannya. */
export function TableFrame<Row extends { id: string }>(props: Props<Row>) {
  const { caption, columns, rows, busy, onRowClick, footer } = props;
  return (
    <div
      aria-busy={busy}
      className="transition-opacity aria-busy:opacity-60 desktop:rounded-card desktop:border desktop:border-line desktop:bg-surface"
    >
      {/* Layar yang tidak cukup lebar menggulir tabelnya saja, bukan seluruh halaman. */}
      <div className="desktop:overflow-x-auto desktop:rounded-t-card">
        <table className="w-full text-left max-desktop:block desktop:text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-line bg-canvas text-xs text-ink-soft max-desktop:sr-only">
            <tr>
              {columns.map(({ header }) => (
                <th
                  key={header}
                  scope="col"
                  className="px-4 py-2.5 font-semibold whitespace-nowrap"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="desktop:divide-y desktop:divide-line max-desktop:grid max-desktop:gap-3">
            {rows.map((row) => (
              <tr
                key={row.id}
                className={`max-desktop:block max-desktop:rounded-card max-desktop:border max-desktop:border-line max-desktop:bg-surface max-desktop:p-4 ${onRowClick ? "cursor-pointer hover:bg-brand-soft/40" : ""}`}
                {...(onRowClick && {
                  onClick: ({ target }) => {
                    const inner = target instanceof Element && target.closest("a, button");
                    // Menyorot teks untuk disalin bukan klik.
                    if (!inner && !window.getSelection()?.toString()) onRowClick(row);
                  },
                })}
              >
                {/* Di HP kolom pertama menjadi judul kartunya; sisanya label dan nilai. */}
                {columns.map(({ header, cell }) => (
                  <td
                    key={header}
                    className="group/sel break-words desktop:px-4 desktop:py-2.5 max-desktop:flex max-desktop:justify-between max-desktop:gap-4 max-desktop:py-1 max-desktop:first:mb-2 max-desktop:first:border-b max-desktop:first:border-line max-desktop:first:pt-0 max-desktop:first:pb-3"
                  >
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-sm text-ink-soft group-first/sel:hidden desktop:hidden"
                    >
                      {header}
                    </span>
                    <span className="min-w-0 max-desktop:text-right max-desktop:group-first/sel:text-left">
                      {cell(row)}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}
