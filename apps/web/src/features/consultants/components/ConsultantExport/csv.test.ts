import { describe, expect, it } from "vitest";
import { CSV_BOM, csvCell, csvHeader, csvRows } from "./csv";

describe("CSV konsultan", () => {
  it.each(["=SUM(1)", "+62812", "-1", "@A", "\tA", "\rA", "  =A", "?A"])(
    "menonaktifkan rumus %s",
    (value) => expect(csvCell(value)).toBe(`"'${value}"`),
  );

  it("mengutip koma, kutip ganda dan baris baru serta mempertahankan UTF-8", () => {
    expect(csvCell('Jos?, "A"\nBaru')).toBe('"Jos?, ""A""\nBaru"');
    expect(csvCell(null)).toBe('""');
    expect(CSV_BOM.charCodeAt(0)).toBe(0xfeff);
    expect(csvHeader(true)).toContain('"email","nama_lengkap","wa"');
    expect(csvHeader(false)).not.toMatch(/"email"|"wa"|catatan/);
    expect(csvHeader(false).endsWith("\r\n")).toBe(true);
    expect(csvRows([], false)).toBe("");
  });

  it("memetakan kode opsi dan mengabaikan kolom tambahan", () => {
    const row = {
      code: "CIC-K-0001",
      name: "Nama",
      nickname: "N",
      gender: "female" as const,
      cityCode: "3201",
      classOriginCode: "AKBS",
      cohortCode: "B01",
      joinedOn: "2026-01-01",
      expertiseCodes: "A;B",
      businessSectorCodes: "X",
      serviceProvinceCodes: "32;33",
      currentActivity: "Kegiatan",
      internalNotes: "RAHASIA",
      email: "e@contoh.test",
      phoneE164: "+62812",
    };
    expect(csvRows([row], false)).toBe(
      '"CIC-K-0001","Nama","N","female","3201","AKBS","B01","2026-01-01","A;B","X","32;33","Kegiatan"\r\n',
    );
    expect(csvRows([row], true)).toContain("e@contoh.test");
    expect(csvRows([row], true)).toContain("'+62812");
    expect(csvRows([row], true)).not.toContain("RAHASIA");
  });
});
