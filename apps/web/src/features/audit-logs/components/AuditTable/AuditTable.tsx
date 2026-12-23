import type { AuditEntry, AuditLogPage } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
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
  onActor: (actorId: string) => void;
  onMove: (direction: "before" | "after" | "latest", cursor?: string) => void;
};

const headers = ["Waktu (WIB)", "Pelaku", "Kejadian", "Data", "Rincian"];

function cells(entry: AuditEntry, onActor: Props["onActor"]) {
  return [
    <time key="time" dateTime={entry.occurredAt}>
      {dateTime.format(new Date(entry.occurredAt))}
    </time>,
    entry.actor ? (
      <Button
        key="actor"
        variant="ghost"
        size="sm"
        aria-label={`Tampilkan aktivitas ${entry.actor.name}`}
        onClick={() => entry.actor && onActor(entry.actor.id)}
      >
        {entry.actor.name}
      </Button>
    ) : (
      <span key="actor" className="text-ink-soft">
        Tamu atau sistem
      </span>
    ),
    <span key="action" className="font-medium">
      {actionLabel(entry.action)}
    </span>,
    <span key="target">
      {targetLabel(entry.target.type)}
      {entry.target.name && (
        <span className="block text-sm text-ink-soft">{entry.target.name}</span>
      )}
    </span>,
    entry.details.length > 0 ? (
      <dl key="details" className="text-sm">
        {entry.details.map((detail) => (
          <div key={detail.label} className="flex flex-wrap gap-1 max-desktop:justify-end">
            <dt className="text-ink-soft">{detail.label}:</dt>
            <dd>{detail.value}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <span key="details" className="text-ink-soft">
        -
      </span>
    ),
  ];
}

/**
 * Tabel di desktop, kartu di HP, dengan gaya `DataTable`. Halamannya berbeda: tombol lebih baru dan
 * lebih lama berdasarkan posisi, tanpa jumlah total, supaya riwayat yang panjang tidak perlu dihitung.
 */
export function AuditTable({ query, paged, onActor, onMove }: Props) {
  if (query.isPending) return <LoadingSkeleton variant="table" rows={5} />;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => query.refetch()} />;

  const { data: rows, meta } = query.data;
  return (
    <div aria-busy={query.isPlaceholderData}>
      {rows.length === 0 ? (
        <EmptyState title="Belum ada aktivitas yang cocok." />
      ) : (
        <table className="w-full rounded-card border border-line bg-surface text-left max-desktop:block">
          <caption className="sr-only">Riwayat aktivitas, terbaru lebih dulu</caption>
          <thead className="border-b border-line text-small text-ink-soft max-desktop:sr-only">
            <tr>
              {headers.map((header) => (
                <th key={header} scope="col" className="px-4 py-3 font-semibold">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line max-desktop:block">
            {rows.map((entry) => (
              <tr key={entry.id} className="max-desktop:block max-desktop:p-4">
                {cells(entry, onActor).map((cell, index) => (
                  <td
                    key={headers[index]}
                    className="break-words align-top desktop:px-4 desktop:py-2 max-desktop:flex max-desktop:justify-between max-desktop:gap-4 max-desktop:py-1"
                  >
                    <span aria-hidden="true" className="text-sm text-ink-soft desktop:hidden">
                      {headers[index]}
                    </span>
                    <span className="max-desktop:text-right">{cell}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <nav aria-label="Halaman riwayat" className="mt-4 flex flex-wrap justify-end gap-2">
        {paged && (
          <Button variant="secondary" onClick={() => onMove("latest")}>
            Terbaru
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={!meta.newer}
          onClick={() => meta.newer && onMove("after", meta.newer)}
        >
          Lebih baru
        </Button>
        <Button
          variant="secondary"
          disabled={!meta.older}
          onClick={() => meta.older && onMove("before", meta.older)}
        >
          Lebih lama
        </Button>
      </nav>
    </div>
  );
}
