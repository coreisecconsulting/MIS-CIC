import { describe, expect, it } from "vitest";
import { CSV_BOM, csvCell, csvHeader, csvRows } from "./csv";

const char = (codePoint: number) => String.fromCodePoint(codePoint);
const hex = (codePoint: number) => `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`;

describe("perlindungan rumus", () => {
  // Nomor Unicode ditulis eksplisit: karakternya sendiri pernah rusak menjadi "?" karena encoding.
  const starts = [0x3d, 0x2b, 0x2d, 0x40, 0xff1d, 0xff0b, 0xff0d, 0xff20, 0x2212];
  const controls = [0x00, 0x09, 0x0a, 0x0d, 0x1f, 0x7f];

  it.each([...starts, ...controls].map((code) => [hex(code), code] as const))(
    "%s di awal sel diberi awalan apostrof",
    (_, code) => {
      const value = `${char(code)}SUM(1)`;
      const cell = csvCell(value);
      expect(cell).toBe(`"'${value}"`);
      expect(cell.codePointAt(1)).toBe(0x27);
      expect(cell.codePointAt(2)).toBe(code);
    },
  );

  it.each([
    ["spasi", 0x20],
    ["spasi tak terputus", 0xa0],
    ["spasi lebar penuh", 0x3000],
  ])("rumus sesudah %s tetap dilindungi", (_, space) => {
    for (const code of starts) {
      const value = `${char(space).repeat(2)}${char(code)}A1`;
      expect(csvCell(value)).toBe(`"'${value}"`);
    }
  });

  it.each([
    "? belum diketahui",
    "Ani = Budi",
    "a@contoh.test",
    "CIC-K-0001",
    " Ani",
    "'Aisyah",
    `Jos${char(0xe9)}`,
    char(0x1f600),
    "",
  ])("teks biasa %j tidak diubah", (value) => {
    expect(csvCell(value)).toBe(`"${value}"`);
  });
});

describe("CSV konsultan", () => {
  it("mengutip koma, kutip ganda, dan baris baru, serta mempertahankan UTF-8", () => {
    expect(csvCell(`Jos${char(0xe9)}, "A"\nBaru`)).toBe(`"Jos${char(0xe9)}, ""A""\nBaru"`);
    expect(csvCell(null)).toBe('""');
    expect(CSV_BOM.codePointAt(0)).toBe(0xfeff);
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
