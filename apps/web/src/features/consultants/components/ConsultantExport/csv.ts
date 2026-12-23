import type { ConsultantExportRow } from "@cic/contracts";

export const CSV_BOM = "\uFEFF";

/** Lindungi formula, termasuk setelah spasi awal, sebelum escape RFC 4180. */
export function csvCell(value: string | null): string {
  const text = value ?? "";
  const safe = /^[\t\r\n]|^\s*[=+@????-]/u.test(text) ? `'${text}` : text;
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
