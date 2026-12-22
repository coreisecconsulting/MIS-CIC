import type { Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Pagination } from "./Pagination";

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
      <Pagination
        meta={meta}
        lastPage={lastPage}
        onPageChange={onPageChange}
        {...(onPageSizeChange ? { onPageSizeChange } : {})}
      />
    </div>
  );
}
