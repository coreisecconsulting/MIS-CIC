import type { Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useEffect, useRef } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Pagination } from "./Pagination";
import { type Column, TableFrame } from "./TableFrame";

type Props<Row> = {
  /** Dibaca pembaca layar, misalnya "Daftar pengguna". */
  caption: string;
  query: UseQueryResult<Page<Row>>;
  columns: readonly Column<Row>[];
  emptyMessage: string;
  onPageChange: (page: string) => void;
  /** Bila diisi, muncul pilihan 10, 25, atau 50 baris sesuai `listQuerySchema`. */
  onPageSizeChange?: (pageSize: string) => void;
  /**
   * Jalan pintas untuk tetikus dan sentuhan. Baris wajib punya link atau tombol dengan tujuan yang
   * sama, supaya bisa dibuka lewat papan ketik dan pembaca layar.
   */
  onRowClick?: (row: Row) => void;
};

/** Tabel di desktop, kartu di HP. Sudah mengurus keadaan memuat, gagal, kosong, dan halaman. */
export function DataTable<Row extends { id: string }>(props: Props<Row>) {
  const { caption, query, columns, emptyMessage, onPageChange, onPageSizeChange, onRowClick } =
    props;
  // Halaman di luar jangkauan, misalnya setelah baris terakhir di halaman itu dinonaktifkan atau dari
  // URL lama: pindah ke halaman terakhir yang ada. Menunggu data sungguhan, bukan data halaman sebelumnya.
  const meta = query.data?.meta;
  const beyondLastPage =
    query.isSuccess &&
    !query.isPlaceholderData &&
    query.data.data.length === 0 &&
    meta !== undefined &&
    meta.page > 1;
  const lastPageNumber = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;
  const changePage = useRef(onPageChange);
  changePage.current = onPageChange;
  useEffect(() => {
    if (beyondLastPage) changePage.current(String(lastPageNumber));
  }, [beyondLastPage, lastPageNumber]);

  if (query.isPending || beyondLastPage) return <LoadingSkeleton variant="table" rows={5} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => query.refetch()} />;

  const { data: rows } = query.data;
  if (rows.length === 0) return <EmptyState icon={Inbox} title={emptyMessage} />;
  return (
    <TableFrame
      caption={caption}
      columns={columns}
      rows={rows}
      busy={query.isPlaceholderData}
      onRowClick={onRowClick}
      footer={
        <Pagination
          meta={query.data.meta}
          lastPage={lastPageNumber}
          onPageChange={onPageChange}
          {...(onPageSizeChange ? { onPageSizeChange } : {})}
        />
      }
    />
  );
}
