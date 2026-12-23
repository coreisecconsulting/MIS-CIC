import type { ConsultantExportRow } from "@cic/contracts";

export const CSV_BOM = "\uFEFF";

/**
 * Karakter yang membuat aplikasi spreadsheet menjalankan sel sebagai rumus. Ditulis sebagai nomor
 * Unicode, bukan karakternya, supaya tidak rusak bila berkas ini tersimpan dengan encoding lain.
 */
const FORMULA_STARTS: ReadonlySet<number> = new Set([
  0x3d, // =
  0x2b, // +
  0x2d, // -
  0x40, // @
  0xff1d, // = lebar penuh
  0xff0b, // + lebar penuh
  0xff0d, // - lebar penuh
  0xff20, // @ lebar penuh
  0x2212, // tanda minus
]);

/** Benar bila sel diawali karakter kontrol, atau rumus sesudah spasi di depannya. */
function startsLikeFormula(text: string): boolean {
  const first = text.codePointAt(0);
  if (first === undefined) return false;
  if (first < 0x20 || first === 0x7f) return true;
  const visible = text.trimStart().codePointAt(0);
  return visible !== undefined && FORMULA_STARTS.has(visible);
}

/** Lindungi formula dengan awalan apostrof, lalu escape RFC 4180. */
export function csvCell(value: string | null): string {
  const text = value ?? "";
  const safe = startsLikeFormula(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

const line = (fields: (string | null)[]) => `${fields.map(csvCell).join(",")}\r\n`;

export function csvHeader(contacts: boolean): string {
  return line([
    "kode_konsultan",
    ...(contacts ? ["email"] : []),
    "nama_lengkap",
    ...(contacts ? ["wa"] : []),
    "panggilan",
    "jenis_kelamin",
    "kode_kota",
    "kode_asal_kelas",
    "kode_angkatan",
    "tanggal_bergabung",
    "kode_expertise",
    "kode_bidang_keahlian",
    "kode_provinsi_wilayah_tugas",
    "aktivitas",
  ]);
}

export function csvRows(rows: readonly ConsultantExportRow[], contacts: boolean): string {
  return rows
    .map((row) =>
      line([
        row.code,
        ...(contacts ? ["email" in row ? row.email : null] : []),
        row.name,
        ...(contacts ? ["phoneE164" in row ? row.phoneE164 : null] : []),
        row.nickname,
        row.gender,
        row.cityCode,
        row.classOriginCode,
        row.cohortCode,
        row.joinedOn,
        row.expertiseCodes,
        row.businessSectorCodes,
        row.serviceProvinceCodes,
        row.currentActivity,
      ]),
    )
    .join("");
}
