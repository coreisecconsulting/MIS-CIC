import type { IndonesianTimeZone } from "@cic/contracts";

/** Hari menurut ISO, dihitung dalam WIB. */
export const WEEKDAYS = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 7, label: "Minggu" },
] as const;

export const weekdayNames = (weekdays: readonly number[]): string =>
  weekdays.length === WEEKDAYS.length
    ? "Setiap hari"
    : WEEKDAYS.filter(({ value }) => weekdays.includes(value))
        .map(({ label }) => label)
        .join(", ");

/** Selisih menit dari WIB. */
const AHEAD: Record<IndonesianTimeZone, number> = { WIB: 0, WITA: 60, WIT: 120 };
const MIDNIGHT = 1440;

/** Menit sejak 00.00 menjadi "09.30". */
export const clock = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}.${String(minute % 60).padStart(2, "0")}`;

type Hours = { startMinute: number; endMinute: number };

/**
 * Jam shift di zona pembacanya, ditambah WIB bila berbeda: "11.00–13.00 WIT (09.00–11.00 WIB)".
 * Harinya tetap hari WIB, jadi jam setempat yang sudah lewat tengah malam disebut hari berikutnya.
 */
export function shiftHours({ startMinute, endMinute }: Hours, zone: IndonesianTimeZone): string {
  const wib = `${clock(startMinute)}–${clock(endMinute)} WIB`;
  if (zone === "WIB") return wib;
  const start = startMinute + AHEAD[zone];
  const end = endMinute + AHEAD[zone];
  const isNextDay = start >= MIDNIGHT;
  const from = clock(start % MIDNIGHT);
  const to = clock(end > MIDNIGHT ? end - MIDNIGHT : end);
  return `${from}–${to} ${zone}${isNextDay ? " hari berikutnya" : ""} (${wib})`;
}
