import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv-parser";

const cells = (source: string) => {
  const result = parseCsv(source);
  if (!result.ok) throw new Error(result.problem.message);
  return result.records.map((record) => record.cells);
};
const lines = (source: string) => {
  const result = parseCsv(source);
  return result.ok ? result.records.map((record) => record.line) : [];
};

describe("parseCsv", () => {
  it.each([
    ["LF", "a,b\n1,2\n"],
    ["CRLF", "a,b\r\n1,2\r\n"],
    ["CR", "a,b\r1,2"],
    ["BOM", "\uFEFFa,b\n1,2"],
    ["titik koma", "a;b\n1;2"],
    ["tab", "a\tb\n1\t2"],
    ["kutip di semua sel", '"a","b"\n"1","2"'],
  ])("membaca %s dengan hasil yang sama", (_, source) => {
    expect(cells(source)).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("sel berkutip memuat pemisah, kutip, dan baris baru", () => {
    expect(cells('a,b\n"x,y","dia ""Ani""\r\nbaris dua"')).toEqual([
      ["a", "b"],
      ["x,y", 'dia "Ani"\nbaris dua'],
    ]);
  });

  it("pemisah ditentukan dari baris judul, di luar kutip", () => {
    expect(cells('"a;b;c",d\n"1;2",3')).toEqual([
      ["a;b;c", "d"],
      ["1;2", "3"],
    ]);
  });

  it("mempertahankan sel kosong, spasi, dan huruf non-ASCII", () => {
    expect(cells('a,b,c\n, José ,""')).toEqual([
      ["a", "b", "c"],
      ["", " José ", ""],
    ]);
    expect(cells("a,b\n,")).toEqual([
      ["a", "b"],
      ["", ""],
    ]);
  });

  it("nomor baris mengikuti berkas, termasuk setelah baris kosong dan sel berbaris banyak", () => {
    expect(lines('a\n\n"1\n2\n3"\r\n\r\n4')).toEqual([1, 3, 7]);
  });

  it("berkas kosong menghasilkan daftar kosong", () => {
    for (const source of ["", "\uFEFF", "\n\r\n"]) expect(cells(source)).toEqual([]);
  });

  it.each([
    ["kutip tidak ditutup", 'a,b\n1,"2\n3,4', 2],
    ["teks sesudah kutip penutup", 'a,b\n\n"1"x,2', 3],
    ["kutip di tengah sel", 'a,b\n1"2,3', 2],
  ])("menolak %s dengan nomor barisnya", (_, source, line) => {
    const result = parseCsv(source);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problem.line).toBe(line);
  });
});
