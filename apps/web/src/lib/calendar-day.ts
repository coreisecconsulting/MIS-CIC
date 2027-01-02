const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
/** Tanggal kalender YYYY-MM-DD. Bukan titik waktu, jadi tidak digeser zona waktu. */
export const formatDay = (date: string) => day.format(new Date(`${date}T00:00:00Z`));

const weekday = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
/** Seperti `formatDay`, dengan nama hari dan tanpa tahun: "Senin, 28 Des". */
export const formatWeekday = (date: string) => weekday.format(new Date(`${date}T00:00:00Z`));

/** Hari sesudah tanggal kalender ini. */
export const dayAfter = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

const wib = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
/** Tanggal WIB hari ini, YYYY-MM-DD. Hanya untuk isian; server memeriksanya lagi. */
export const todayInWib = () => wib.format(new Date());
