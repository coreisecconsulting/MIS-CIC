const DAY = 24 * 60 * 60 * 1000;
const WIB = 7 * 60 * 60 * 1000;

/** Tanggal kalender WIB, berbentuk YYYY-MM-DD. */
export const dateInWib = (now: number): string => new Date(now + WIB).toISOString().slice(0, 10);

/** Senin pukul 00.00 WIB di minggu yang memuat `now`. */
export function startOfWeek(now: number): number {
  const day = Math.floor((now + WIB) / DAY);
  // 1 Januari 1970 adalah hari Kamis, jadi hari ke-4 sesudahnya Senin.
  const sinceMonday = (((day - 4) % 7) + 7) % 7;
  return (day - sinceMonday) * DAY - WIB;
}
