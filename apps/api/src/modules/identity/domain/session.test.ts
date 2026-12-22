import { describe, expect, it } from "vitest";
import { isSessionAlive, needsTouch, SESSION_IDLE_MS } from "./session";

const session = { lastSeenAt: 1_000, expiresAt: 1_000 + 2 * SESSION_IDLE_MS };

describe("masa berlaku sesi", () => {
  it("habis setelah terlalu lama tidak aktif", () => {
    expect(isSessionAlive(session, 1_000 + SESSION_IDLE_MS - 1)).toBe(true);
    expect(isSessionAlive(session, 1_000 + SESSION_IDLE_MS)).toBe(false);
  });

  it("habis pada batas akhir walaupun masih aktif", () => {
    const active = { ...session, lastSeenAt: session.expiresAt - 1 };
    expect(isSessionAlive(active, session.expiresAt - 1)).toBe(true);
    expect(isSessionAlive(active, session.expiresAt)).toBe(false);
  });

  it("memperbarui waktu aktif paling sering tiap 15 menit", () => {
    expect(needsTouch(session, 1_000 + 14 * 60_000)).toBe(false);
    expect(needsTouch(session, 1_000 + 15 * 60_000)).toBe(true);
  });
});
