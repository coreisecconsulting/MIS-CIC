import { CONSULTANT_IMPORT_COLUMNS } from "@cic/contracts";
import { describe, expect, it } from "vitest";
import {
  type ImportRow,
  MAX_IMPORT_CHARACTERS,
  MAX_IMPORT_ROWS,
  previewConsultantImport,
} from "./consultant-import";

const HEADER = CONSULTANT_IMPORT_COLUMNS.map(({ header }) => header);
const valid: Record<string, string> = {
  email: "ani@contoh.test",
  nama_lengkap: "Ani Contoh",
  wa: "+62 812-0000-0001",
  panggilan: "Ani",
  jenis_kelamin: "Perempuan",
  kode_kota: "32.01",
  kode_asal_kelas: "AKBS",
  kode_angkatan: "akbs-angkatan-3",
  tanggal_bergabung: "2026-01-31",
  kode_expertise: "SDM; keuangan-syariah",
  kode_bidang_keahlian: "",
  kode_provinsi_wilayah_tugas: "32;31",
  aktivitas: "",
};
const quote = (cell: string) => `"${cell.replaceAll('"', '""')}"`;
const file = (...changes: Record<string, string>[]) =>
  [HEADER, ...changes.map((change) => HEADER.map((name) => ({ ...valid, ...change })[name] ?? ""))]
    .map((cells) => cells.map(quote).join(","))
    .join("\r\n");
const other = { email: "budi@contoh.test", wa: "+6281200000002" };

function preview(source: string) {
  const result = previewConsultantImport(source);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  return result;
}
const issuesOf = (row: ImportRow | undefined) => (row?.status === "failed" ? row.issues : []);
const issues = (change: Record<string, string>) => issuesOf(preview(file(change)).rows[0]);
const problems = (source: string) => {
  const result = previewConsultantImport(source);
  return result.ok ? [] : result.problems;
};

describe("baris yang siap", () => {
  it("dinormalkan ke bentuk kontrak", () => {
    const result = preview(file({}));
    expect(result).toMatchObject({ ready: 1, failed: 0, ignoredColumns: [] });
    expect(result.rows).toEqual([
      {
        line: 2,
        status: "ready",
        data: {
          email: "ani@contoh.test",
          name: "Ani Contoh",
          phoneE164: "+6281200000001",
          nickname: "Ani",
          gender: "female",
          cityCode: "3201",
          classOriginCode: "akbs",
          cohortCode: "akbs-angkatan-3",
          joinedOn: "2026-01-31",
          expertiseCodes: ["sdm", "keuangan-syariah"],
          businessSectorCodes: [],
          serviceProvinceCodes: ["32", "31"],
          currentActivity: null,
        },
      },
    ]);
  });

  it("urutan kolom bebas, dan judul boleh berhuruf besar atau berspasi", () => {
    const shuffled = [...HEADER].reverse();
    const source = [
      shuffled.map((name) => name.toUpperCase().replaceAll("_", " ")),
      shuffled.map((name) => valid[name] ?? ""),
    ]
      .map((cells) => cells.map(quote).join(";"))
      .join("\n");
    expect(preview(source).ready).toBe(1);
  });

  it("hasil ekspor bisa diimpor lagi: awalan pelindung dilepas dan kode konsultan diabaikan", () => {
    const names = ["kode_konsultan", ...HEADER];
    const values = {
      ...valid,
      kode_konsultan: "CIC-K-0001",
      wa: "'+6281200000001",
      aktivitas: "'-",
    };
    const source = `\uFEFF${[
      names,
      names.map((name) => (values as Record<string, string>)[name] ?? ""),
    ]
      .map((cells) => cells.map(quote).join(","))
      .join("\r\n")}\r\n`;
    const result = preview(source);
    expect(result.ignoredColumns).toEqual(["kode_konsultan"]);
    expect(result.rows[0]).toMatchObject({
      status: "ready",
      data: { phoneE164: "+6281200000001", currentActivity: "-" },
    });
  });

  it("apostrof biasa di depan nama tidak dilepas", () => {
    expect(preview(file({ panggilan: "'Aisyah" })).rows[0]).toMatchObject({
      data: { nickname: "'Aisyah" },
    });
  });

  it("hasilnya sama setiap kali dijalankan", () => {
    const source = file({}, { email: "salah" }, {});
    expect(previewConsultantImport(source)).toEqual(previewConsultantImport(source));
  });
});

describe("kesalahan per baris", () => {
  it("setiap kolom wajib yang kosong ditandai sekali; kolom pilihan boleh kosong", () => {
    const empty = Object.fromEntries(HEADER.map((name) => [name, ""]));
    const found = issues({ ...empty, aktivitas: "ada" });
    expect(found.map(({ column }) => column)).toEqual(
      HEADER.filter((name) => name !== "kode_bidang_keahlian" && name !== "aktivitas"),
    );
    expect(new Set(found.map(({ kind }) => kind))).toEqual(new Set(["required"]));
  });

  it.each([
    ["email", "bukan-email", "invalid"],
    ["nama_lengkap", "A", "invalid"],
    ["wa", "081200000001", "invalid"],
    ["wa", "6,28E+12", "invalid"],
    ["jenis_kelamin", "x", "invalid"],
    ["kode_kota", "Bogor", "invalid"],
    ["kode_asal_kelas", "akbs, batch", "invalid"],
    ["tanggal_bergabung", "31/01/2026", "invalid"],
    ["tanggal_bergabung", "2026-02-30", "invalid"],
    ["kode_expertise", "sdm;sdm", "invalid"],
    ["kode_expertise", ";", "invalid"],
    ["kode_provinsi_wilayah_tugas", "Jawa Barat", "invalid"],
    ["aktivitas", "x".repeat(501), "invalid"],
    ["nama_lengkap", '=HYPERLINK("x")', "formula"],
    ["aktivitas", "\uFF1DSUM(1)", "formula"],
    ["aktivitas", "@SUM(1)", "formula"],
    ["kode_kota", "#REF!", "formula"],
  ])("%s = %s", (column, value, kind) => {
    const found = issues({ [column]: value });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ column, kind });
  });

  it("rumus yang diberi awalan apostrof tetap dikenali", () => {
    expect(issues({ aktivitas: "'=SUM(1)" })[0]?.kind).toBe("formula");
  });

  it("aktivitas berawalan tanda hubung atau tambah adalah teks biasa", () => {
    for (const aktivitas of ["- Pendamping UMKM", "+ Pengajar"])
      expect(preview(file({ aktivitas })).rows[0]).toMatchObject({
        data: { currentActivity: aktivitas },
      });
  });

  it("beberapa kesalahan di satu baris dilaporkan bersama", () => {
    expect(issues({ email: "x", wa: "0812", kode_kota: "1" }).map(({ column }) => column)).toEqual([
      "email",
      "wa",
      "kode_kota",
    ]);
  });

  it("jumlah kolom yang tidak cocok, dan baris lain tetap dibaca", () => {
    const result = preview(`${file({})}\r\nhanya,tiga,sel\r\n${file(other).split("\r\n")[1]}`);
    expect(result.rows.map(({ line, status }) => [line, status])).toEqual([
      [2, "ready"],
      [3, "failed"],
      [4, "ready"],
    ]);
    expect(issuesOf(result.rows[1])[0]).toMatchObject({ column: null, kind: "shape" });
  });

  it("pesan tidak pernah memuat isi sel", () => {
    const secret = "rahasia-sekali";
    const everything = Object.fromEntries(HEADER.map((name) => [name, `=${secret} E+`]));
    const text = JSON.stringify([
      previewConsultantImport(file(everything)),
      previewConsultantImport(`${secret},0812\n1,2`),
    ]);
    expect(text).not.toContain(secret);
  });
});

describe("duplikat di dalam berkas", () => {
  it("email (tanpa membedakan huruf besar) dan WA (tanpa pemisah) menunjuk baris pertama", () => {
    const result = preview(
      file(
        {},
        { email: "ANI@Contoh.test", wa: "+6281200000001" },
        { ...other, wa: "+62 812 0000 0001" },
      ),
    );
    expect(result).toMatchObject({ ready: 1, failed: 2 });
    expect(issuesOf(result.rows[1])).toEqual([
      { column: "email", kind: "duplicate", message: "Email sama dengan baris 2." },
      { column: "wa", kind: "duplicate", message: "WA sama dengan baris 2." },
    ]);
    expect(issuesOf(result.rows[2])).toEqual([
      { column: "wa", kind: "duplicate", message: "WA sama dengan baris 2." },
    ]);
  });

  it("dihitung juga terhadap baris yang gagal karena hal lain", () => {
    const result = preview(file({ kode_kota: "x" }, { wa: other.wa }));
    expect(issuesOf(result.rows[1])).toMatchObject([{ column: "email", kind: "duplicate" }]);
  });

  it("email kosong atau salah tidak dianggap duplikat", () => {
    const result = preview(file({ email: "x" }, { ...other, email: "x" }));
    for (const row of result.rows)
      expect(issuesOf(row).map(({ kind }) => kind)).toEqual(["invalid"]);
  });
});

describe("berkas yang ditolak seluruhnya", () => {
  it.each([
    ["kosong", "", "empty"],
    ["hanya judul", file(), "empty"],
    ["hanya judul dan pemisah", `${file()}\n${",".repeat(HEADER.length - 1)}`, "empty"],
    ["bukan UTF-8", file({ panggilan: "Jos\uFFFD" }), "encoding"],
    ["kutip rusak", `${file()}\n"a`, "syntax"],
    ["terlalu besar", "x".repeat(MAX_IMPORT_CHARACTERS + 1), "size"],
  ])("%s", (_, source, kind) => {
    expect(problems(source)).toMatchObject([{ kind }]);
  });

  it("terlalu banyak baris", () => {
    const rows = (count: number) =>
      `${HEADER.join(",")}\n${"a,".repeat(HEADER.length - 1)}a\n`.concat(
        `${"a,".repeat(HEADER.length - 1)}a\n`.repeat(count - 1),
      );
    expect(preview(rows(MAX_IMPORT_ROWS)).rows).toHaveLength(MAX_IMPORT_ROWS);
    expect(problems(rows(MAX_IMPORT_ROWS + 1))).toMatchObject([{ kind: "size" }]);
  });

  it("judul kolom kurang, ganda, kosong, atau tidak dikenal dilaporkan sekaligus", () => {
    const names = HEADER.filter((name) => name !== "wa" && name !== "aktivitas");
    const messages = problems(`${[...names, "email", "", "catatan"].join(",")}\n1`).map(
      ({ message }) => message,
    );
    expect(messages).toEqual([
      'Kolom "email" muncul lebih dari sekali.',
      "Judul kolom ke-13 kosong.",
      "Kolom ke-14 tidak dikenal. Pakai judul kolom dari template.",
      "Kolom belum ada: wa, aktivitas.",
    ]);
  });
});
