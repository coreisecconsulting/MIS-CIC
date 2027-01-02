import type { ConsultationShift, IndonesianTimeZone, ShiftCell } from "@cic/contracts";
import type { ReactNode } from "react";
import { shiftHours, WEEKDAYS } from "@/lib/shifts";

type Props = {
  /** Shift yang aktif, menurut urutan tampilnya. */
  shifts: readonly ConsultationShift[];
  /** Zona pembacanya. Harinya selalu hari WIB. */
  timeZone: IndonesianTimeZone;
  value: readonly ShiftCell[];
  onChange: (cells: ShiftCell[]) => void;
  disabled?: boolean;
  /** Tindakan per hari, misalnya menyalin ke hari lain. */
  dayAction?: (weekday: number, label: string) => ReactNode;
};

const isSame = (a: ShiftCell, b: ShiftCell) => a.weekday === b.weekday && a.shiftId === b.shiftId;

/**
 * Kisi hari × shift. Satu hari per baris, juga di HP; kotak shift turun ke bawah bila tidak muat.
 * Shift yang tidak berlaku di hari itu tetap mengisi tempatnya di desktop supaya kolomnya sejajar.
 */
export function ShiftGrid({ shifts, timeZone, value, onChange, disabled, dayAction }: Props) {
  const toggle = (cell: ShiftCell, isChecked: boolean) =>
    onChange(isChecked ? [...value, cell] : value.filter((other) => !isSame(other, cell)));

  return (
    <div className="divide-y divide-line">
      {WEEKDAYS.map(({ value: weekday, label }) => (
        <fieldset key={weekday} disabled={disabled} className="py-3 first:pt-0 last:pb-0">
          <legend className="float-left mb-2 flex min-h-11 w-full items-center justify-between gap-3 font-medium desktop:mb-0 desktop:w-24 desktop:justify-start">
            {label}
          </legend>
          {/* `clear` di HP: kotaknya di bawah nama hari. Di desktop keduanya sebaris. */}
          <div className="clear-left flex flex-wrap gap-2 desktop:clear-none">
            {shifts.map((shift) =>
              shift.weekdays.includes(weekday) ? (
                <label
                  key={shift.id}
                  className="flex min-h-11 w-[calc(50%-0.25rem)] cursor-pointer items-start gap-2 rounded-control border border-line-strong px-2.5 py-2 text-sm has-checked:border-brand has-checked:bg-brand-soft has-disabled:cursor-not-allowed has-disabled:opacity-60 desktop:w-40"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-5 shrink-0 accent-brand"
                    checked={value.some((cell) => isSame(cell, { weekday, shiftId: shift.id }))}
                    onChange={(event) =>
                      toggle({ weekday, shiftId: shift.id }, event.target.checked)
                    }
                  />
                  <span>
                    <span className="block font-medium">{shift.name}</span>{" "}
                    <span className="block text-xs text-ink-soft">
                      {shiftHours(shift, timeZone)}
                    </span>
                  </span>
                </label>
              ) : (
                <span
                  key={shift.id}
                  className="flex min-h-11 w-40 items-center rounded-control border border-dashed border-line px-3 text-sm text-ink-soft max-desktop:hidden"
                >
                  Tidak ada layanan
                </span>
              ),
            )}
            {dayAction?.(weekday, label)}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
