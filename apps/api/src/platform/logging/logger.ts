type Level = "info" | "warn" | "error";
type LogValue = string | number | boolean | null | undefined;

/**
 * Satu baris JSON per kejadian. Jangan mencatat token, cookie, isi body, email,
 * nomor WA, nama klien, atau nominal.
 */
export function log(level: Level, event: string, details: Record<string, LogValue> = {}): void {
  console[level](JSON.stringify({ level, event, ...details }));
}
