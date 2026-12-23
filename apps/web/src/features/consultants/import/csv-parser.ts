/** Satu baris data. `line` adalah nomor baris di berkas, seperti yang terlihat di penyunting teks. */
export type CsvRecord = { line: number; cells: string[] };
export type CsvProblem = { line: number; message: string };
export type CsvResult = { ok: true; records: CsvRecord[] } | { ok: false; problem: CsvProblem };

/** Excel berbahasa Indonesia menyimpan CSV dengan titik koma; tempelan dari spreadsheet memakai tab. */
const DELIMITERS = [",", ";", "\t"] as const;

/** Pemisah yang paling sering muncul di baris judul, di luar tanda kutip. */
function delimiterOf(text: string): string {
  const counts = new Map<string, number>(DELIMITERS.map((delimiter) => [delimiter, 0]));
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === "\n" || char === "\r")) break;
    else if (!quoted) {
      const seen = counts.get(char);
      if (seen !== undefined) counts.set(char, seen + 1);
    }
  }
  return DELIMITERS.reduce((best, next) =>
    (counts.get(next) ?? 0) > (counts.get(best) ?? 0) ? next : best,
  );
}

/**
 * Pembaca CSV kecil menurut RFC 4180: sel berkutip boleh memuat pemisah, baris baru, dan `""`.
 * Baris kosong dilewati. Kutip yang tidak lengkap ditolak, bukan ditebak, karena tebakan yang salah
 * menggeser isi semua kolom sesudahnya.
 */
export function parseCsv(source: string): CsvResult {
  const text = source.replace(/^\uFEFF/, "");
  const delimiter = delimiterOf(text);
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let cell = "";
  let line = 1;
  let startedAt = 1;
  let state: "start" | "plain" | "quoted" | "closed" = "start";

  const endCell = () => {
    cells.push(cell);
    cell = "";
    state = "start";
  };
  const endRecord = () => {
    const blank = cells.length === 0 && state === "start";
    endCell();
    if (!blank) records.push({ line: startedAt, cells });
    cells = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] as string;
    // CRLF dihitung satu baris.
    const newline = char === "\n" || char === "\r";
    const length = char === "\r" && text[index + 1] === "\n" ? 2 : 1;

    if (state === "quoted") {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else state = "closed";
      } else if (newline) {
        cell += "\n";
        line += 1;
        index += length - 1;
      } else cell += char;
      continue;
    }
    if (newline) {
      endRecord();
      line += 1;
      startedAt = line;
      index += length - 1;
    } else if (char === delimiter) endCell();
    else if (state === "closed") {
      // Spasi sesudah kutip penutup sering dihasilkan penyunting manual dan tidak bermakna.
      if (char !== " ")
        return { ok: false, problem: { line, message: "Ada teks sesudah tanda kutip penutup." } };
    } else if (char === '"') {
      if (state === "plain")
        return {
          ok: false,
          problem: { line, message: 'Tanda kutip di tengah sel harus ditulis ganda ("").' },
        };
      state = "quoted";
    } else {
      cell += char;
      state = "plain";
    }
  }
  if (state === "quoted")
    return {
      ok: false,
      problem: { line: startedAt, message: "Tanda kutip pembuka tidak pernah ditutup." },
    };
  if (cells.length > 0 || state !== "start") endRecord();
  return { ok: true, records };
}
