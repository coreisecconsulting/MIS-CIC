import { describe, expect, it } from "vitest";
import { startOfWeek } from "./week";

const at = (text: string) => Date.parse(text);

describe("awal minggu", () => {
  it.each([
    ["Senin tepat tengah malam WIB", "2026-12-21T00:00:00+07:00", "2026-12-21T00:00:00+07:00"],
    ["satu milidetik sebelumnya", "2026-12-20T23:59:59.999+07:00", "2026-12-14T00:00:00+07:00"],
    ["Jumat siang", "2026-12-25T12:00:00+07:00", "2026-12-21T00:00:00+07:00"],
    ["Minggu malam", "2026-12-27T23:30:00+07:00", "2026-12-21T00:00:00+07:00"],
    [
      "Senin dini hari WIB, masih Minggu di UTC",
      "2026-12-27T18:00:00Z",
      "2026-12-28T00:00:00+07:00",
    ],
    ["melewati tahun baru", "2027-01-01T08:00:00+07:00", "2026-12-28T00:00:00+07:00"],
  ])("%s", (_, now, start) => {
    expect(new Date(startOfWeek(at(now))).toISOString()).toBe(new Date(at(start)).toISOString());
  });
});
