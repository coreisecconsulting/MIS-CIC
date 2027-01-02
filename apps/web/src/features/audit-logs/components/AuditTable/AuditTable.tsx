import { type AuditEntry, type AuditLogPage, PAGE_SIZES } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { type Column, TableFrame } from "@/components/organisms/DataTable";
import { actionLabel, targetLabel } from "../../labels";

const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Jakarta",
});

type Props = {
  query: UseQueryResult<AuditLogPage>;
  /** Ada posisi di alamat: tampilkan tombol kembali ke yang terbaru walau halamannya kosong. */
  paged: boolean;
  /** Null bila tidak diketahui. */
  page: number | null;
  onPageSizeChange: (pageSize: string) => void;
  onActor: (actorId: string) => void;
  onMove: (direction: "before" | "after" | "latest", cursor?: string) => void;
};

const pageSizes = PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} baris` }));

const columnsOf = (onActor: Props["onActor"]): Column<AuditEntry>[] => [
  {
    header: "Waktu (WIB)",
    cell: ({ occurredAt }) => (
      <time dateTime={occurredAt}>{dateTime.format(new Date(occurredAt))}</time>
    ),
  },
  {
    header: "Pelaku",
    cell: ({ actor }) =>
      actor ? (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Tampilkan aktivitas ${actor.name}`}
          onClick={() => onActor(actor.id)}
        >
          {actor.name}
        </Button>
      ) : (
        <span className="text-ink-soft">Tamu atau sistem</span>
      ),
  },
  {
    header: "Kejadian",
    cell: ({ action }) => <span className="font-medium">{actionLabel(action)}</span>,
  },
  {
    header: "Data",
    cell: ({ target }) => (
      <>
        {targetLabel(target.type)}
        {target.name && <span className="block text-sm text-ink-soft">{target.name}</span>}
      </>
    ),
  },
  {
    header: "Rincian",
    cell: ({ details }) =>
      details.length > 0 ? (
        <dl className="text-sm">
          {details.map(({ label, value }) => (
            <div key={label} className="flex flex-wrap gap-1 max-desktop:justify-end">
              <dt className="text-ink-soft">{label}:</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <span className="text-ink-soft">-</span>
      ),
  },
];

/**
 * Tabelnya sama dengan `DataTable`, tetapi halamannya menurut posisi catatan. Jumlah seluruhnya
 * sengaja tidak ada: menghitungnya berarti membaca semua riwayat setiap kali halaman dibuka.
 */
export function AuditTable(props: Props) {
  const { query, paged, page, onActor, onMove, onPageSizeChange } = props;
  if (query.isPending) return <LoadingSkeleton variant="table" rows={5} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => query.refetch()} />;

  const { data: rows, meta } = query.data;
  const footer = (
    <nav
      aria-label="Halaman riwayat"
      className="flex flex-wrap items-center justify-between gap-3 max-desktop:mt-4 desktop:border-t desktop:border-line desktop:px-4 desktop:py-3 desktop:[&_select]:text-sm"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-ink-soft">
          {page !== null && `Halaman ${page}, `}
          {rows.length} catatan
        </p>
        <FilterSelect
          label="Baris per halaman"
          value={String(meta.pageSize)}
          choices={pageSizes}
          onChange={onPageSizeChange}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {paged && (
          <Button variant="secondary" size="sm" onClick={() => onMove("latest")}>
            Terbaru
          </Button>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={!meta.newer || query.isPlaceholderData}
          onClick={() => meta.newer && onMove("after", meta.newer)}
        >
          Lebih baru
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={!meta.older || query.isPlaceholderData}
          onClick={() => meta.older && onMove("before", meta.older)}
        >
          Lebih lama
        </Button>
      </div>
    </nav>
  );
  if (rows.length === 0)
    return (
      <>
        <EmptyState title="Belum ada aktivitas yang cocok." />
        {footer}
      </>
    );
  return (
    <TableFrame
      caption="Riwayat aktivitas, terbaru lebih dulu"
      columns={columnsOf(onActor)}
      rows={rows}
      busy={query.isPlaceholderData}
      footer={footer}
    />
  );
}
