import { describe, expect, it } from "vitest";
import { optionCode } from "./option-code";

describe("optionCode", () => {
  it.each([
    ["Legal & Akad", "legal-akad"],
    ["  AKBS Angkatan 3 ", "akbs-angkatan-3"],
    ["Café", "cafe"],
  ])("mengubah %s menjadi %s", (label, code) => {
    expect(optionCode(label)).toBe(code);
  });
});
