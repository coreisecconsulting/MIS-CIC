import type { ClientSummary, Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Link, type To } from "react-router";
import { StatusBadge } from "@/components/atoms/Badge";
import { type Column, DataTable } from "@/components/organisms/DataTable";
import { qualificationLabels, statusLabels } from "../../labels";
import { FollowUpBadge } from "../FollowUpBadge";

type Props = {
  query: UseQueryResult<Page<ClientSummary>>;
  /** Kolom pemilik hanya untuk yang boleh melihatnya; server juga tidak mengirimnya. */
  seesOwner: boolean;
  /** Begitu juga kolom follow up. */
  seesFollowUps: boolean;
  emptyMessage: string;
  detailOf: (id: string) => To;
  onOpen: (id: string) => void;
  onPageChange: (page: string) => void;
  onPageSizeChange: (pageSize: string) => void;
};

/** Daftar klien. Nama usaha adalah link ke rinciannya; klik di mana pun pada baris melakukan hal sama. */
export function ClientTable(props: Props) {
  const { query, seesOwner, seesFollowUps, detailOf, onOpen, ...table } = props;
  const columns: Column<ClientSummary>[] = [
    {
      header: "Usaha",
      cell: (row) => (
        <>
          <Link to={detailOf(row.id)} className="block font-semibold hover:text-brand-strong">
            {row.businessName}
          </Link>
          <span className="block text-small text-ink-soft">{row.code}</span>
        </>
      ),
    },
    ...(seesOwner
      ? [{ header: "Pemilik", cell: (row: ClientSummary) => row.ownerName ?? "–" }]
      : []),
    { header: "Bidang", cell: (row) => row.sector ?? "–" },
    { header: "Lokasi", cell: (row) => row.city ?? "–" },
    {
      header: "Tahap",
      cell: (row) => (
        <>
          {row.stage.label}
          <span className="mt-0.5 flex flex-wrap gap-1 whitespace-nowrap max-desktop:justify-end">
            <StatusBadge tone={statusLabels[row.status].tone}>
              {statusLabels[row.status].label}
            </StatusBadge>
            {row.archivedAt && <StatusBadge tone="attention">Terarsip</StatusBadge>}
          </span>
        </>
      ),
    },
    ...(seesFollowUps
      ? [
          {
            header: "Follow up",
            cell: (row: ClientSummary) =>
              row.followUp ? <FollowUpBadge marker={row.followUp} /> : "–",
          },
        ]
      : []),
    { header: "Kelayakan", cell: (row) => qualificationLabels[row.qualification] },
    { header: "PIC", cell: (row) => row.pic ?? "–" },
  ];

  return (
    <DataTable
      caption="Daftar klien"
      query={query}
      columns={columns}
      onRowClick={(row) => onOpen(row.id)}
      {...table}
    />
  );
}
