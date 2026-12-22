import { describe, expect, it } from "vitest";
import { uuidV7 } from "./uuid-v7";

describe("uuidV7", () => {
  it("memakai format versi 7", () => {
    expect(uuidV7()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("menyimpan waktu pembuatan di 48 bit pertama", () => {
    const now = Date.UTC(2026, 11, 22, 6, 30);
    expect(Number.parseInt(uuidV7(now).replaceAll("-", "").slice(0, 12), 16)).toBe(now);
  });

  it("berurutan menurut waktu", () => {
    expect(uuidV7(1_000) < uuidV7(2_000)).toBe(true);
  });
});
