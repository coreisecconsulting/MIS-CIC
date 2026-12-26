import type { FollowUpMarker } from "@cic/contracts";
import { StatusBadge, type StatusTone } from "@/components/atoms/Badge";
import { formatDay } from "../../labels";

const looks: Record<FollowUpMarker["status"], { label: string; tone: StatusTone }> = {
  never: { label: "Belum di-follow up", tone: "attention" },
  scheduled: { label: "Berikutnya", tone: "info" },
  today: { label: "Jatuh tempo hari ini", tone: "attention" },
  overdue: { label: "Terlambat", tone: "danger" },
  unscheduled: { label: "Tanpa jadwal", tone: "neutral" },
};

/** Penanda follow up satu klien. Dihitung server menurut tanggal WIB, jadi tidak ditebak di sini. */
export function FollowUpBadge({ marker: { status, dueOn } }: { marker: FollowUpMarker }) {
  const { label, tone } = looks[status];
  const needsDate = dueOn !== null && status !== "today";
  return (
    <StatusBadge tone={tone}>{needsDate ? `${label} ${formatDay(dueOn)}` : label}</StatusBadge>
  );
}
