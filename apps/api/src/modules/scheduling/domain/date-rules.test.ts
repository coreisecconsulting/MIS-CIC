import { describe, expect, it } from "vitest";
import { weekdayMaskOf } from "./availability";
import { daysAhead, runsWithin, todayInWib } from "./date-rules";

describe("hari ini dalam WIB", () => {
  it.each([
    ["2026-12-31T16:59:59.999Z", "2026-12-31"],
    ["2026-12-31T17:00:00.000Z", "2027-01-01"],
    ["2027-02-28T17:00:00.000Z", "2027-03-01"],
  ])("%s adalah %s", (at, date) => {
    expect(todayInWib(Date.parse(at))).toBe(date);
  });
});

describe("shift berlaku di rentang tanggal", () => {
  // 15 Januari 2027 adalah Jumat.
  const withoutFriday = { weekdayMask: weekdayMaskOf([1, 2, 3, 4, 6, 7]) };
  it("sedikitnya satu hari sudah cukup", () => {
    expect(runsWithin(withoutFriday, "2027-01-15", "2027-01-15")).toBe(false);
    expect(runsWithin(withoutFriday, "2027-01-15", "2027-01-16")).toBe(true);
  });
});

it("selisih hari melewati pergantian tahun", () => {
  expect(daysAhead("2026-12-31", "2027-01-02")).toBe(2);
  expect(daysAhead("2027-01-01", "2026-12-31")).toBe(-1);
});
