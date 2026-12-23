import type { ConsultantSummary, Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Link, type To } from "react-router";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge } from "@/components/atoms/Badge";
import { type Column, DataTable } from "@/components/organisms/DataTable";

type Props = {
  query: UseQueryResult<Page<ConsultantSummary>>;
  detailOf: (id: string) => To;
  onOpen: (id: string) => void;
  onPageChange: (page: string) => void;
  onPageSizeChange: (pageSize: string) => void;
};

/** Daftar konsultan. Nama adalah link ke rinciannya; klik di mana pun pada baris melakukan hal sama. */
export function ConsultantTable({ query, detailOf, onOpen, ...paging }: Props) {
  const columns: Column<ConsultantSummary>[] = [
    {
      header: "Nama",
      cell: (row) => (
        <span className="inline-flex items-center gap-2.5 text-left">
          <Avatar name={row.name} size="sm" decorative />
          <span className="min-w-0">
            <Link to={detailOf(row.id)} className="block font-semibold hover:text-brand-strong">
              {row.name}
            </Link>
            <span className="block text-small text-ink-soft">{row.code}</span>
          </span>
        </span>
      ),
    },
    {
      header: "Provinsi",
      cell: (row) => (
        <>
          {row.provinceName}
          <span className="block text-small text-ink-soft">{row.cityName}</span>
        </>
      ),
    },
    {
      header: "Kelas",
      cell: (row) => <span className="wide:whitespace-nowrap">{row.cohortLabel}</span>,
    },
    {
      header: "Expertise",
      cell: (row) => (
        <span className="inline-flex flex-wrap gap-1 max-desktop:justify-end">
          {row.expertise.map((label) => (
            <StatusBadge key={label} tone="info">
              {label}
            </StatusBadge>
          ))}
        </span>
      ),
    },
    {
      header: "Status",
      cell: (row) => (
        <span className="inline-flex flex-wrap gap-1 max-desktop:justify-end">
          <StatusBadge tone={row.isAvailable ? "neutral" : "attention"}>
            {row.isAvailable ? "Bersedia" : "Tidak bersedia"}
          </StatusBadge>
          {row.archivedAt && <StatusBadge tone="attention">Terarsip</StatusBadge>}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      caption="Daftar konsultan"
      query={query}
      columns={columns}
      emptyMessage="Tidak ada konsultan yang cocok."
      onRowClick={(row) => onOpen(row.id)}
      {...paging}
    />
  );
}
