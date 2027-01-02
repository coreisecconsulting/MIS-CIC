import type { MyAvailabilityResponse, ShiftCell } from "@cic/contracts";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import { ShiftGrid } from "@/components/organisms/ShiftGrid";
import { ApiError } from "@/lib/api-client";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useSaveWeekly } from "../../api";
import { CopyDayDialog } from "./CopyDayDialog";

type Props = {
  availability: MyAvailabilityResponse["data"];
  /** Benar bila versinya sudah berubah di tempat lain, salah lagi saat penyimpanan berikutnya. */
  onConflict: (isConflict: boolean) => void;
};

const signature = (cells: readonly ShiftCell[]) =>
  cells
    .map(({ weekday, shiftId }) => `${weekday}:${shiftId}`)
    .sort()
    .join();

export function WeeklySchedule({ availability, onConflict }: Props) {
  const { version, timeZone, weekly, shifts } = availability;
  const [cells, setCells] = useState<ShiftCell[]>(weekly);
  const [copying, setCopying] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const save = useSaveWeekly();
  const toast = useToast();
  const active = shifts.filter(({ isActive }) => isActive);
  const isChanged = signature(cells) !== signature(weekly);

  async function submit() {
    setProblem(null);
    onConflict(false);
    try {
      await save.mutateAsync({ version, cells });
      if (save.isCurrent()) toast("Jadwal mingguan disimpan.");
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (error instanceof ApiError && error.code === "STALE_VERSION") onConflict(true);
      else setProblem(error instanceof ApiError ? error.message : "Terjadi kesalahan. Coba lagi.");
    }
  }

  return (
    <Panel
      title="Jadwal mingguan"
      footer={
        <div className="flex flex-wrap items-center gap-3">
          <Button busy={save.isPending} disabled={!isChanged} onClick={submit}>
            Simpan jadwal
          </Button>
          <Button
            variant="secondary"
            disabled={!isChanged || save.isPending}
            onClick={() => setCells(weekly)}
          >
            Batalkan perubahan
          </Button>
          {problem ? (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          ) : (
            isChanged && <p className="text-sm text-ink-soft">Ada perubahan yang belum disimpan.</p>
          )}
        </div>
      }
    >
      {version === 0 && (
        <p className="mb-4 rounded-card border border-accent px-4 py-3">
          Jadwal Anda belum diisi. Centang shift yang bisa Anda layani, lalu simpan.
        </p>
      )}
      {active.length === 0 ? (
        <p>Belum ada shift yang dibuka. Hubungi Tim Pusat.</p>
      ) : (
        <ShiftGrid
          shifts={active}
          timeZone={timeZone}
          value={cells}
          onChange={setCells}
          disabled={save.isPending}
          dayAction={(weekday, label) =>
            cells.some((cell) => cell.weekday === weekday) && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Salin jadwal ${label} ke hari lain`}
                onClick={() => setCopying(weekday)}
              >
                Salin ke hari lain
              </Button>
            )
          }
        />
      )}
      {copying !== null && (
        <CopyDayDialog
          from={copying}
          cells={cells}
          shifts={active}
          onCopy={(next) => {
            setCells(next);
            setCopying(null);
          }}
          onClose={() => setCopying(null)}
        />
      )}
    </Panel>
  );
}
