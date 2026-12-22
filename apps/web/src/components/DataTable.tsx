import { PAGE_SIZES, type Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { ErrorNotice } from "./ErrorNotice";
import { LoadingSkeleton } from "./LoadingSkeleton";
import { FilterSelect } from "./Toolbar";

export type Column<Row> = { header: string; cell: (row: Row) => ReactNode };

type Props<Row> = {
  /** Dibaca pembaca layar, misalnya "Daftar pengguna". */
  caption: string;
  query: UseQueryResult<Page<Row>>;
  columns: readonly Column<Row>[];
  emptyMessage: string;
  onPageChange: (page: string) => void;
  /** Bila diisi, muncul pilihan 10, 25, atau 50 baris sesuai `listQuerySchema`. */
  onPageSizeChange?: (pageSize: string) => void;
};

const pageSizes = PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} baris` }));

/** Paling banyak lima nomor halaman di sekitar halaman yang sedang dibuka. */
function pageNumbers(page: number, lastPage: number) {
  const first = Math.max(1, Math.min(page - 2, lastPage - 4));
  const last = Math.min(lastPage, first + 4);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/** Tabel di desktop, kartu di HP. Sudah mengurus keadaan memuat, gagal, kosong, dan halaman. */
export function DataTable<Row extends { id: string }>(props: Props<Row>) {
  const { caption, query, columns, emptyMessage, onPageChange, onPageSizeChange } = props;
  if (query.isPending) return <LoadingSkeleton variant="table" rows={5} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => query.refetch()} />;

  const { data: rows, meta } = query.data;
  const lastPage = Math.max(1, Math.ceil(meta.total / meta.pageSize));
  if (rows.length === 0 && meta.page === 1) return <EmptyState title={emptyMessage} />;
  return (
    <div aria-busy={query.isPlaceholderData}>
      <table className="w-full rounded-card border border-line bg-surface text-left max-desktop:block">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line text-small text-ink-soft max-desktop:sr-only">
          <tr>
            {columns.map(({ header }) => (
              <th key={header} scope="col" className="px-4 py-3 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line max-desktop:block">
          {rows.map((row) => (
            <tr key={row.id} className="max-desktop:block max-desktop:p-4">
              {columns.map(({ header, cell }) => (
                <td
                  key={header}
                  className="break-words desktop:px-4 desktop:py-2 max-desktop:flex max-desktop:justify-between max-desktop:gap-4 max-desktop:py-1"
                >
                  <span aria-hidden="true" className="text-sm text-ink-soft desktop:hidden">
                    {header}
                  </span>
                  <span className="max-desktop:text-right">{cell(row)}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <nav aria-label="Halaman" className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-ink-soft">
            {meta.total} data, halaman {meta.page} dari {lastPage}
          </p>
          {onPageSizeChange && (
            <FilterSelect
              label="Baris per halaman"
              value={String(meta.pageSize)}
              choices={pageSizes}
              onChange={onPageSizeChange}
            />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={meta.page <= 1}
            onClick={() => onPageChange(String(meta.page - 1))}
          >
            Sebelumnya
          </Button>
          {lastPage > 1 &&
            pageNumbers(meta.page, lastPage).map((number) => (
              <Button
                key={number}
                variant={number === meta.page ? "primary" : "secondary"}
                className="min-w-11 desktop:min-w-10"
                aria-label={`Halaman ${number}`}
                aria-current={number === meta.page ? "page" : undefined}
                onClick={() => number !== meta.page && onPageChange(String(number))}
              >
                {number}
              </Button>
            ))}
          <Button
            variant="secondary"
            disabled={meta.page >= lastPage}
            onClick={() => onPageChange(String(meta.page + 1))}
          >
            Berikutnya
          </Button>
        </div>
      </nav>
    </div>
  );
}
