import type { FollowUp } from "@cic/contracts";
import { StatusBadge } from "@/components/atoms/Badge";
import { channelLabels, formatDay } from "../../labels";

const time = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

/** Yang sudah selesai atau dihentikan, terbaru lebih dulu. */
export function FollowUpHistory({ history }: { history: readonly FollowUp[] }) {
  if (history.length === 0) return null;
  return (
    <ol aria-label="Riwayat follow up" className="mt-4 grid gap-3">
      {history.map((item) => {
        const isDone = item.state === "done";
        const notes = [
          ["Hasil", item.summary],
          ["Tindak lanjut", item.nextAction],
          ["Tanpa jadwal berikutnya", item.noNextReason],
        ].filter(([, text]) => text);
        return (
          <li key={item.id} className="border-l-2 border-line pl-3">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              <StatusBadge tone={isDone ? "success" : "neutral"}>
                {isDone ? "Selesai" : "Dihentikan"}
              </StatusBadge>
              {item.channel ? channelLabels[item.channel] : "Tidak sempat dilakukan"}
            </p>
            <p className="mt-1 text-small text-ink-soft">
              {item.closedAt && `${time.format(new Date(item.closedAt))}. `}
              Jatuh tempo {formatDay(item.dueOn)}. PIC {item.pic.label}.
            </p>
            {notes.map(([label, text]) => (
              <p key={label} className="mt-1 whitespace-pre-line break-words">
                <span className="text-ink-soft">{label}: </span>
                {text}
              </p>
            ))}
          </li>
        );
      })}
    </ol>
  );
}
