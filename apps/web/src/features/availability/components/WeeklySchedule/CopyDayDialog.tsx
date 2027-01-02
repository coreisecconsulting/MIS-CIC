import type { ConsultationShift, ShiftCell } from "@cic/contracts";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { CheckboxGroup } from "@/components/molecules/FormField";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { WEEKDAYS } from "@/lib/shifts";

type Props = {
  from: number;
  cells: readonly ShiftCell[];
  shifts: readonly ConsultationShift[];
  onCopy: (cells: ShiftCell[]) => void;
  onClose: () => void;
};

/** Isi hari tujuan diganti. Shift yang tidak berlaku di hari tujuan dilewati. */
export function CopyDayDialog({ from, cells, shifts, onCopy, onClose }: Props) {
  const [targets, setTargets] = useState<number[]>([]);
  const source = WEEKDAYS.find(({ value }) => value === from)?.label ?? "";
  const copied = shifts.filter(({ id }) =>
    cells.some(({ weekday, shiftId }) => weekday === from && shiftId === id),
  );

  const copy = () =>
    onCopy([
      ...cells.filter(({ weekday }) => !targets.includes(weekday)),
      ...targets.flatMap((weekday) =>
        copied
          .filter(({ weekdays }) => weekdays.includes(weekday))
          .map(({ id }) => ({ weekday, shiftId: id })),
      ),
    ]);

  return (
    <Dialog title={`Salin jadwal ${source}`} onClose={onClose}>
      <CheckboxGroup
        label="Ke hari"
        hint="Pilihan di hari tujuan diganti. Jadwal baru tersimpan sesudah Anda menekan Simpan jadwal."
        choices={WEEKDAYS.filter(({ value }) => value !== from).map(({ value, label }) => ({
          value: String(value),
          label,
        }))}
        onChange={({ target }) =>
          setTargets((days) =>
            target.checked
              ? [...days, Number(target.value)]
              : days.filter((day) => day !== Number(target.value)),
          )
        }
      />
      <DialogActions onClose={onClose}>
        <Button disabled={targets.length === 0} onClick={copy}>
          Salin
        </Button>
      </DialogActions>
    </Dialog>
  );
}
