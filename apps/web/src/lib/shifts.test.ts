import { describe, expect, it } from "vitest";
import { shiftHours, weekdayNames } from "./shifts";

describe("jam shift di zona pembacanya", () => {
  const morning = { startMinute: 540, endMinute: 660 };
  it.each([
    [morning, "WIB", "09.00–11.00 WIB"],
    [morning, "WITA", "10.00–12.00 WITA (09.00–11.00 WIB)"],
    [morning, "WIT", "11.00–13.00 WIT (09.00–11.00 WIB)"],
    [{ startMinute: 1290, endMinute: 1380 }, "WITA", "22.30–24.00 WITA (21.30–23.00 WIB)"],
    [{ startMinute: 1290, endMinute: 1380 }, "WIT", "23.30–01.00 WIT (21.30–23.00 WIB)"],
    [
      { startMinute: 1380, endMinute: 1440 },
      "WIT",
      "01.00–02.00 WIT hari berikutnya (23.00–24.00 WIB)",
    ],
  ] as const)("%j di %s", (hours, zone, text) => {
    expect(shiftHours(hours, zone)).toBe(text);
  });
});

it("nama hari diurutkan, dan tujuh hari disingkat", () => {
  expect(weekdayNames([5, 1])).toBe("Senin, Jumat");
  expect(weekdayNames([1, 2, 3, 4, 5, 6, 7])).toBe("Setiap hari");
});
