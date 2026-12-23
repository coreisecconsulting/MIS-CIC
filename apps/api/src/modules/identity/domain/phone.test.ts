import { phoneE164Schema } from "@cic/contracts";
import { describe, expect, it } from "vitest";

describe("nomor WA (E.164)", () => {
  it.each([
    ["+6281234567890", "+6281234567890"],
    [" +62 812-3456-7890 ", "+6281234567890"],
    ["+62 (812) 3456.7890", "+6281234567890"],
    ["+60123456789", "+60123456789"],
    ["+14155552671", "+14155552671"],
    ["+447911123456", "+447911123456"],
  ])("menerima %s dan menyimpannya sebagai %s", (input, canonical) => {
    expect(phoneE164Schema.parse(input)).toBe(canonical);
  });

  it.each([
    ["081234567890", "nomor lokal tanpa kode negara tidak ditebak negaranya"],
    ["6281234567890", "tanpa tanda +"],
    ["+0812345678", "kode negara tidak boleh diawali 0"],
    ["+6212345", "terlalu pendek"],
    ["+6281234567890123", "lebih dari 15 angka"],
    ["+62 812 abc 7890", "huruf"],
    ["++6281234567890", "tanda + ganda"],
    ["", "kosong"],
    ["+62".padEnd(40, "1"), "terlalu panjang sebelum dibersihkan"],
  ])("menolak %s (%s)", (input) => {
    expect(phoneE164Schema.safeParse(input).success).toBe(false);
  });
});
