import type { DateException, MyAvailabilityResponse } from "@cic/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { formatDay } from "@/lib/calendar-day";
import { shiftHours } from "@/lib/shifts";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useRevokeException } from "../../api";
import { ExceptionForm } from "./ExceptionForm";

const kinds = {
  unavailable: { label: "Cuti", tone: "attention" },
  available: { label: "Buka khusus", tone: "success" },
} as const;

const range = ({ startsOn, endsOn }: DateException) =>
  startsOn === endsOn ? formatDay(startsOn) : `${formatDay(startsOn)} – ${formatDay(endsOn)}`;

export function DateExceptions({ availability }: { availability: MyAvailabilityResponse["data"] }) {
  const { exceptions, shifts, timeZone } = availability;
  const [adding, setAdding] = useState(false);
  const [revoking, setRevoking] = useState<DateException | null>(null);
  const revoke = useRevokeException();
  const toast = useToast();

  const hours = ({ shiftId }: DateException) => {
    if (shiftId === null) return "Sepanjang hari";
    const shift = shifts.find(({ id }) => id === shiftId);
    return shift ? `${shift.name}, ${shiftHours(shift, timeZone)}` : "Shift yang sudah tidak ada";
  };

  async function confirm() {
    if (!revoking || revoke.isPending) return;
    try {
      await revoke.mutateAsync(revoking.id);
      if (revoke.isCurrent()) toast(`${kinds[revoking.kind].label} dicabut.`);
    } catch (error) {
      // Galat lain tampil di atas daftar lewat `revoke.error`.
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
    }
    setRevoking(null);
  }

  return (
    <Panel
      title="Cuti dan buka khusus"
      actions={
        <Button
          onClick={() => {
            revoke.reset();
            setAdding(true);
          }}
        >
          <Plus aria-hidden="true" className="size-4" />
          Tambah tanggal
        </Button>
      }
    >
      <p className="mb-3 text-sm text-ink-soft">
        Untuk tanggal yang berbeda dari jadwal mingguan. Cuti selalu mengalahkan buka khusus.
      </p>
      {revoke.error && <ErrorNotice error={revoke.error} />}
      {exceptions.length === 0 ? (
        <p>Belum ada tanggal khusus mulai hari ini.</p>
      ) : (
        <ul className="divide-y divide-line">
          {exceptions.map((exception) => {
            const { label, tone } = kinds[exception.kind];
            return (
              <li
                key={exception.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {range(exception)} <StatusBadge tone={tone}>{label}</StatusBadge>
                  </p>
                  <p className="text-sm text-ink-soft">{hours(exception)}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Cabut ${label.toLowerCase()} ${range(exception)}, ${hours(exception)}`}
                  disabled={revoke.isPending}
                  onClick={() => {
                    revoke.reset();
                    setRevoking(exception);
                  }}
                >
                  Cabut
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {adding && <ExceptionForm availability={availability} onClose={() => setAdding(false)} />}
      {revoking && (
        <ConfirmDialog
          title={`Cabut ${kinds[revoking.kind].label.toLowerCase()}?`}
          message={`${range(revoking)}, ${hours(revoking)}. Sesudah dicabut, tanggal itu kembali mengikuti jadwal mingguan Anda.`}
          confirmLabel="Cabut"
          busy={revoke.isPending}
          onConfirm={confirm}
          onClose={() => {
            if (!revoke.isPending) setRevoking(null);
          }}
        />
      )}
    </Panel>
  );
}
