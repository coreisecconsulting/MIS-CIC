import {
  CONSULTANT_IMPORT_COLUMNS,
  type ConsultantImportKey,
  type ConsultantImportRow,
  consultantImportRowSchema,
} from "@cic/contracts";
import { parseCsv } from "./csv-parser";

/** Batas teknis sementara, supaya berkas yang salah tidak membuat browser berhenti merespons. */
export const MAX_IMPORT_ROWS = 1000;
export const MAX_IMPORT_CHARACTERS = 2_000_000;

export type RowIssue = {
  /** Judul kolom di berkas, atau null bila menyangkut seluruh baris. */
  column: string | null;
  kind: "required" | "invalid" | "formula" | "duplicate" | "shape";
  /** Tidak pernah memuat isi sel, supaya aman ditampilkan dan disalin. */
  message: string;
};
export type ImportRow =
  | { line: number; status: "ready"; data: ConsultantImportRow }
  | { line: number; status: "failed"; issues: RowIssue[] };
export type FileProblem = {
  kind: "empty" | "encoding" | "size" | "syntax" | "header";
  line: number | null;
  message: string;
};
export type ImportPreview =
  | { ok: false; problems: FileProblem[] }
  | { ok: true; rows: ImportRow[]; ready: number; failed: number; ignoredColumns: string[] };

const HEADERS = new Map<string, ConsultantImportKey>(
  CONSULTANT_IMPORT_COLUMNS.map(({ key, header }) => [header, key]),
);
const HEADER_OF = Object.fromEntries(
  CONSULTANT_IMPORT_COLUMNS.map(({ key, header }) => [key, header]),
) as Record<ConsultantImportKey, string>;
/** Ada di berkas ekspor. Kode dibuat server dan tidak dipakai ulang, jadi isinya diabaikan. */
const IGNORED_HEADERS = new Set(["kode_konsultan"]);
const OPTIONAL = new Set<ConsultantImportKey>(["businessSectorCodes", "currentActivity"]);
const LISTS = new Set<ConsultantImportKey>([
  "expertiseCodes",
  "businessSectorCodes",
  "serviceProvinceCodes",
]);
const GENDERS: Record<string, "male" | "female"> = {
  male: "male",
  "laki-laki": "male",
  l: "male",
  female: "female",
  perempuan: "female",
  p: "female",
};

// Karakter lebar penuh ditulis sebagai escape, supaya tidak rusak bila berkas ini salah encoding.
const FULLWIDTH = "\\uFF1D\\uFF0B\\uFF0D\\uFF20\\u2212";
/** Awalan `'` yang dipasang ekspor (atau pengguna) di depan sel yang mirip rumus. */
const GUARDED = new RegExp(`^'(?=[\\t\\r\\n]|\\s*[=+@${FULLWIDTH}-])`, "u");
/** Sel yang pasti rumus. `+` dan `-` tidak termasuk, karena sah untuk WA dan aktivitas. */
const FORMULA = /^[=@\uFF1D\uFF20]/u;
const SPREADSHEET_ERROR = /^#(?:REF!|NAME\?|VALUE!|N\/A|DIV\/0!|NULL!|NUM!)/i;
const SCIENTIFIC = /^\+?\d(?:[.,]\d+)?E\+?\d+$/i;

const clean = (cell: string) => cell.trim().replace(GUARDED, "").trim();
const headerName = (cell: string) =>
  clean(cell)
    .toLowerCase()
    .replace(/[\s_]+/g, "_");
/** Kode Kemendagri sering ditulis bertitik, misalnya 32.01. */
const regionCode = (value: string) => value.replace(/^(\d{2})\.(\d{2})$/, "$1$2");

function readHeader(cells: string[]) {
  const problems: FileProblem[] = [];
  const keys: (ConsultantImportKey | null)[] = [];
  const ignored: string[] = [];
  const seen = new Set<string>();
  const add = (message: string) => problems.push({ kind: "header", line: 1, message });

  for (const [index, cell] of cells.entries()) {
    const name = headerName(cell);
    const key = HEADERS.get(name) ?? null;
    if (!name) add(`Judul kolom ke-${index + 1} kosong.`);
    else if (seen.has(name)) add(`Kolom "${name}" muncul lebih dari sekali.`);
    else if (IGNORED_HEADERS.has(name)) ignored.push(name);
    // Dipotong, karena baris pertama yang bukan judul bisa berisi data orang.
    else if (!key) add(`Kolom ke-${index + 1} tidak dikenal. Pakai judul kolom dari template.`);
    seen.add(name);
    keys.push(key);
  }
  const missing = CONSULTANT_IMPORT_COLUMNS.filter(({ header }) => !seen.has(header));
  if (missing.length > 0)
    add(`Kolom belum ada: ${missing.map(({ header }) => header).join(", ")}.`);
  return { problems, keys, ignored };
}

function normalize(key: ConsultantImportKey, value: string): unknown {
  if (LISTS.has(key))
    return value
      .split(";")
      .map((item) => regionCode(item.trim().toLowerCase()))
      .filter(Boolean);
  if (key === "gender") return GENDERS[value.toLowerCase()] ?? value;
  if (key === "cityCode") return regionCode(value);
  if (key === "classOriginCode" || key === "cohortCode") return value.toLowerCase();
  if (key === "currentActivity") return value || null;
  return value;
}

/** Kesalahan yang khas dari spreadsheet, dengan pesan yang lebih jelas daripada pesan kontrak. */
function spreadsheetIssue(
  key: ConsultantImportKey,
  value: string,
): Omit<RowIssue, "column"> | null {
  if (FORMULA.test(value) || SPREADSHEET_ERROR.test(value))
    return {
      kind: "formula",
      message: "Berisi rumus atau galat spreadsheet. Isi dengan teks biasa.",
    };
  if (key === "phoneE164" && SCIENTIFIC.test(value))
    return {
      kind: "invalid",
      message: "Nomor berubah menjadi angka Excel. Format kolomnya sebagai teks, lalu isi ulang.",
    };
  if (key === "gender" && !(value.toLowerCase() in GENDERS))
    return { kind: "invalid", message: "Isi laki-laki atau perempuan." };
  if (key === "joinedOn" && !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return {
      kind: "invalid",
      message: "Tulis tanggal sebagai TAHUN-BULAN-HARI, misalnya 2026-01-31.",
    };
  return null;
}

function readRow(line: number, cells: string[], keys: (ConsultantImportKey | null)[]): ImportRow {
  if (cells.length !== keys.length)
    return {
      line,
      status: "failed",
      issues: [
        {
          column: null,
          kind: "shape",
          message: `Berisi ${cells.length} kolom, seharusnya ${keys.length}. Periksa koma dan tanda kutip.`,
        },
      ],
    };
  const issues: RowIssue[] = [];
  const row: Partial<Record<ConsultantImportKey, unknown>> = {};
  const flagged = new Set<PropertyKey>();
  const flag = (key: ConsultantImportKey, issue: Omit<RowIssue, "column">) => {
    if (flagged.has(key)) return;
    flagged.add(key);
    issues.push({ column: HEADER_OF[key], ...issue });
  };
  keys.forEach((key, index) => {
    if (!key) return;
    const value = clean(cells[index] ?? "");
    row[key] = normalize(key, value);
    if (!value && !OPTIONAL.has(key)) flag(key, { kind: "required", message: "Wajib diisi." });
    const issue = value ? spreadsheetIssue(key, value) : null;
    if (issue) flag(key, issue);
  });
  const result = consultantImportRowSchema.safeParse(row);
  if (!result.success)
    for (const { path, message } of result.error.issues)
      flag(path[0] as ConsultantImportKey, { kind: "invalid", message });
  if (issues.length === 0 && result.success) return { line, status: "ready", data: result.data };
  return { line, status: "failed", issues };
}

/**
 * Email dan WA yang sudah muncul di baris sebelumnya. Dihitung juga terhadap baris yang gagal karena
 * hal lain, supaya hasilnya tidak berubah-ubah saat baris itu diperbaiki.
 */
function markDuplicates(
  rows: ImportRow[],
  records: { cells: string[] }[],
  keys: (ConsultantImportKey | null)[],
): ImportRow[] {
  const { email, phoneE164 } = consultantImportRowSchema.shape;
  const checks = [
    {
      key: "email",
      label: "Email",
      read: (value: string) => email.safeParse(value).data?.toLowerCase(),
    },
    { key: "phoneE164", label: "WA", read: (value: string) => phoneE164.safeParse(value).data },
  ] as const;
  const firstLine = new Map<string, number>();
  return rows.map((row, index) => {
    const cells = records[index]?.cells ?? [];
    if (cells.length !== keys.length) return row;
    const issues: RowIssue[] = [];
    for (const { key, label, read } of checks) {
      const value = read(clean(cells[keys.indexOf(key)] ?? ""));
      if (!value) continue;
      const first = firstLine.get(`${key} ${value}`);
      if (first === undefined) firstLine.set(`${key} ${value}`, row.line);
      else
        issues.push({
          column: HEADER_OF[key],
          kind: "duplicate",
          message: `${label} sama dengan baris ${first}.`,
        });
    }
    if (issues.length === 0) return row;
    const previous = row.status === "failed" ? row.issues : [];
    return { line: row.line, status: "failed", issues: [...previous, ...issues] };
  });
}

/**
 * Memeriksa berkas impor di browser tanpa mengirim apa pun. Server tetap memeriksa ulang semuanya,
 * termasuk hal yang tidak bisa diketahui di sini: kode pilihan dan wilayah, serta email dan WA yang
 * sudah dipakai akun lain.
 */
export function previewConsultantImport(source: string): ImportPreview {
  const fail = (
    kind: FileProblem["kind"],
    message: string,
    line: number | null = null,
  ): ImportPreview => ({ ok: false, problems: [{ kind, line, message }] });

  if (source.length > MAX_IMPORT_CHARACTERS)
    return fail("size", "Berkas terlalu besar. Bagi menjadi beberapa berkas.");
  // Karakter pengganti muncul bila berkas bukan UTF-8; huruf aslinya sudah hilang dan tidak ditebak.
  if (source.includes("\uFFFD") || source.includes("\0"))
    return fail(
      "encoding",
      "Berkas tidak tersimpan sebagai UTF-8. Simpan ulang sebagai CSV UTF-8.",
    );
  const parsed = parseCsv(source);
  if (!parsed.ok) return fail("syntax", parsed.problem.message, parsed.problem.line);

  const [header, ...body] = parsed.records;
  if (!header) return fail("empty", "Berkas kosong.");
  const { problems, keys, ignored } = readHeader(header.cells);
  if (problems.length > 0)
    return { ok: false, problems: problems.map((problem) => ({ ...problem, line: header.line })) };
  // Baris yang hanya berisi pemisah adalah sisa format spreadsheet, bukan data.
  const records = body.filter(({ cells }) => cells.some((cell) => cell.trim()));
  if (records.length === 0) return fail("empty", "Belum ada baris data di bawah judul kolom.");
  if (records.length > MAX_IMPORT_ROWS)
    return fail(
      "size",
      `Paling banyak ${MAX_IMPORT_ROWS} baris per berkas. Bagi menjadi beberapa berkas.`,
    );

  const rows = markDuplicates(
    records.map(({ line, cells }) => readRow(line, cells, keys)),
    records,
    keys,
  );
  const ready = rows.filter((row) => row.status === "ready").length;
  return { ok: true, rows, ready, failed: rows.length - ready, ignoredColumns: ignored };
}
