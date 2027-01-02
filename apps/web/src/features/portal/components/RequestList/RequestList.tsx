import type { OwnRequests } from "@cic/contracts";
import { StatusBadge } from "@/components/atoms/Badge";
import { requestStatuses } from "@/lib/request-status";
import { portalSteps } from "../../portal-steps";

const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

/** Pengajuan milik Member: layanan, tanggal kirim, dan statusnya. */
export function RequestList({ requests }: { requests: OwnRequests["requests"] }) {
  return (
    <ul className="divide-y divide-line">
      {requests.map(({ id, programName, status, createdAt }) => (
        <li
          key={id}
          className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1.5 py-3 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <h3 className="wrap-anywhere font-semibold">{programName}</h3>
            <time className="text-sm text-ink-soft" dateTime={createdAt}>
              {date.format(new Date(createdAt))}
            </time>
          </div>
          <StatusBadge tone={requestStatuses[status].tone}>
            {requestStatuses[status].label}
          </StatusBadge>
        </li>
      ))}
    </ul>
  );
}

/** Langkah layanan dari CRM. Tidak ada sebelum pengajuan pertama. */
export function CurrentStep({ step }: { step: OwnRequests["step"] }) {
  return (
    step && (
      <p className="mb-3 rounded-control bg-brand-soft px-4 py-3 text-sm font-medium text-brand-strong">
        Tahap saat ini: {portalSteps[step]}
      </p>
    )
  );
}
