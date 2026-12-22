const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Usulan Q-11 untuk pengguna internal: habis setelah 12 jam tidak aktif, paling lama 7 hari. */
export const SESSION_IDLE_MS = 12 * HOUR;
export const SESSION_MAX_MS = 7 * 24 * HOUR;

/** Waktu aktif disimpan paling sering tiap 15 menit, supaya hemat penulisan database. */
const TOUCH_INTERVAL_MS = 15 * MINUTE;

type SessionTimes = { lastSeenAt: number; expiresAt: number };

export const isSessionAlive = ({ lastSeenAt, expiresAt }: SessionTimes, now: number): boolean =>
  now < expiresAt && now - lastSeenAt < SESSION_IDLE_MS;

export const needsTouch = ({ lastSeenAt }: SessionTimes, now: number): boolean =>
  now - lastSeenAt >= TOUCH_INTERVAL_MS;
