import { runsOn, type Shift } from "./availability";
import { datesBetween, localTime, weekdayOf } from "./time-zone";

const DAY = 24 * 60 * 60 * 1000;

/** Tanggal WIB hari ini. Semua tanggal jadwal dihitung dalam WIB, apa pun zona pembacanya. */
export const todayInWib = (now: number): string => localTime(now, "WIB").date;

/** Benar bila shift berlaku sedikitnya di satu hari dalam rentang itu. */
export const runsWithin = (
  shift: Pick<Shift, "weekdayMask">,
  startsOn: string,
  endsOn: string,
): boolean => datesBetween(startsOn, endsOn).some((date) => runsOn(shift, weekdayOf(date)));

/** Banyaknya hari dari `today` ke `date`; negatif bila sudah lewat. */
export const daysAhead = (today: string, date: string): number =>
  (Date.parse(date) - Date.parse(today)) / DAY;
