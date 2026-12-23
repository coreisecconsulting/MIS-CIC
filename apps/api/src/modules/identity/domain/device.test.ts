import { describe, expect, it } from "vitest";
import { describeDevice, deviceSummary } from "./device";

describe("deskripsi perangkat", () => {
  it.each([
    ["Mozilla/5.0 (Windows NT 10.0) Chrome/125.0 Edg/125.0", "Edge", "Windows"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome/123.0", "Chrome", "Android"],
    ["iPhone like Mac OS X Version/17.0 Mobile Safari/604.1", "Safari", "iOS"],
    ["Firefox/100.0", "Firefox", null],
    ["bot rahasia", null, null],
    [null, null, null],
  ])("hanya menyimpan nama yang dikenali dari %s", (ua, browser, os) => {
    expect(describeDevice(ua)).toEqual({ browser, os });
    expect(describeDevice(deviceSummary(ua))).toEqual({ browser, os });
  });
});
