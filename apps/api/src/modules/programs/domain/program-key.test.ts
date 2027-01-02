import { programKeySchema } from "@cic/contracts";
import { expect, it } from "vitest";
import { programKey } from "./program-key";

it.each([
  ["Review & Redrafting Akad", "review_redrafting_akad"],
  ["Assessment Kesyar'ian", "assessment_kesyar_ian"],
  ["  Café  ", "cafe"],
  ["30 Hari Kaffah", "layanan_30_hari_kaffah"],
  ["日本", null],
])("%s menjadi %s", (name, key) => expect(programKey(name)).toBe(key));

it("nama terpanjang pun menghasilkan kunci yang sah", () => {
  for (const name of ["a".repeat(80), `${"a".repeat(59)} b`, `9${" a".repeat(39)}`])
    expect(programKeySchema.safeParse(programKey(name)).success).toBe(true);
});
