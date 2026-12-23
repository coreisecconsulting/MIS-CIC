import { describe, expect, it } from "vitest";
import { csvRows } from "./components/ConsultantExport/csv";
import { guardFormulas, unguardFormulas } from "./csv-guard";

const CONTROL = "\\u0000-\\u001f\\u007f";
const FORMULA_START = new RegExp(
  `^[\\s${CONTROL}]*[\\u003d\\u002b\\u002d\\u0040\\uff1d\\uff0b\\uff0d\\uff20\\u2212]`,
  "u",
);

/**
 * Membaca CSV seperti spreadsheet dengan pemisah tertentu: kutip hanya berlaku bila tepat di awal
 * sel, dan isi sesudah kutip penutup dibaca apa adanya. Ini tiruan, bukan Excel sungguhan.
 */
function cellsOf(text: string, separator: string): string[] {
  const cells: string[] = [];
  let at = 0;
  while (at <= text.length) {
    let cell = "";
    if (text[at] === '"') {
      at++;
      while (at < text.length) {
        if (text[at] !== '"') cell += text[at++];
        else if (text[at + 1] === '"') {
          cell += '"';
          at += 2;
        } else {
          at++;
          break;
        }
      }
    }
    while (at < text.length && ![separator, "\r", "\n"].includes(text[at] ?? ""))
      cell += text[at++];
    cells.push(cell);
    at++;
  }
  return cells;
}

const line = (currentActivity: string, name = "Nama", nickname = "N") =>
  csvRows(
    [
      {
        code: "CIC-K-0001",
        name,
        nickname,
        gender: "male",
        cityCode: "3201",
        classOriginCode: "a",
        cohortCode: "b",
        joinedOn: "2026-01-01",
        expertiseCodes: "sdm;pajak",
        businessSectorCodes: "",
        serviceProvinceCodes: "32;31",
        currentActivity,
      },
    ],
    false,
  );
const formulas = (csv: string, separator: string) =>
  cellsOf(csv, separator).filter((cell) => FORMULA_START.test(cell));
const DIALECTS = [",", ";", "\t"];

describe("rumus di dalam sel", () => {
  it.each([
    ["titik koma", "Mengajar;=1+1;x"],
    ["titik koma dan spasi", "Mengajar;  =1+1;x"],
    ["titik koma dan kutip", 'Mengajar;"=1+1";x'],
    ["titik koma berurutan", "Mengajar;;=1+1;x"],
    ["tab", "Mengajar\t=1+1\tx"],
    ["baris baru", "Mengajar\n=1+1;x"],
    ["CRLF", "Mengajar\r\n@SUM(1);x"],
    ["karakter kontrol", "Mengajar;\u0001=1+1;x"],
    ["lebar penuh", "Mengajar;\uff1d1+1;x"],
    ["minus Unicode", "Mengajar;\u22121;x"],
    ["spasi tak terputus", "Mengajar;\u00a0+1;x"],
    ["di awal sel", "=1+1"],
    ["spasi dan karakter kontrol di awal sel", " \u0001=1+1"],
  ])("sesudah %s tidak pernah memulai sel di spreadsheet mana pun", (_, text) => {
    for (const separator of DIALECTS) {
      expect(formulas(line(text), separator)).toEqual([]);
      expect(formulas(line("x", text), separator)).toEqual([]);
    }
  });

  it("serangan yang ditemukan: aktivitas konsultan di Excel berpemisah titik koma", () => {
    expect(line("Mengajar;=1+1;x")).toContain(`"Mengajar;'=1+1;x"`);
    expect(cellsOf(line("Mengajar;=1+1;x"), ";")).toContain("'=1+1");
  });

  it("5.000 teks acak dengan benih tetap tidak menghasilkan sel rumus", () => {
    const alphabet = [...';;\t\n\r,""\'  =+-@ab1', "\uff1d", "\u2212", "\u0001", "\u00a0"];
    let seed = 20261223;
    const next = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return Math.floor((seed / 2147483648) * max);
    };
    const text = () =>
      Array.from({ length: next(12) }, () => alphabet[next(alphabet.length)]).join("");
    for (let round = 0; round < 5000; round++) {
      const parts = [text(), text(), text()] as const;
      const csv = line(...parts);
      for (const separator of DIALECTS)
        expect(formulas(csv, separator), JSON.stringify([separator, parts])).toEqual([]);
    }
  });
});

describe("teks biasa", () => {
  it.each([
    "Mengajar; menulis; riset",
    "Pajak 10% + PPN",
    "a@contoh.test; b@contoh.test",
    "Baris satu\nBaris dua",
    "Ani = Budi",
    "Harga; 5-10 juta",
    "'Aisyah; 'Umar",
  ])("%j tidak diubah", (text) => {
    expect(guardFormulas(text)).toBe(text);
    expect(unguardFormulas(text)).toBe(text);
  });

  it.each(["Mengajar;=1+1;x", "Tugas\n- Pajak\n- SDM", "=1+1", "\t=1", "+62 812", ';"=1"'])(
    "%j kembali seperti semula saat diimpor lagi",
    (text) => {
      expect(guardFormulas(text)).not.toBe(text);
      expect(unguardFormulas(guardFormulas(text))).toBe(text);
    },
  );
});
