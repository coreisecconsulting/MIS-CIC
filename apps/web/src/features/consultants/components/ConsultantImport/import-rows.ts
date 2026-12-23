import {
  CONSULTANT_IMPORT_COLUMNS,
  type ConsultantImportResult,
  type ConsultantImportRow,
} from "@cic/contracts";
import type { ImportRow } from "../../import/consultant-import";

/** Satu baris berkas beserta keadaannya sekarang. Hanya disimpan di memori dialog. */
export type TrackedRow = {
  line: number;
  /** Null bila bentuknya sudah salah di browser, jadi tidak pernah dikirim. */
  data: ConsultantImportRow | null;
  status: "unchecked" | ConsultantImportResult["status"];
  issues: { column: string | null; message: string }[];
};

const HEADER_OF = new Map<string, string>(
  CONSULTANT_IMPORT_COLUMNS.map(({ key, header }) => [key, header]),
);

export const trackRows = (rows: readonly ImportRow[]): TrackedRow[] =>
  rows.map((row) =>
    row.status === "ready"
      ? { line: row.line, data: row.data, status: "unchecked", issues: [] }
      : { line: row.line, data: null, status: "failed", issues: row.issues },
  );

/** Jawaban server berurutan sama dengan baris yang dikirim. */
export function applyResults(
  rows: readonly TrackedRow[],
  sent: readonly TrackedRow[],
  results: readonly ConsultantImportResult[],
): TrackedRow[] {
  const byLine = new Map(sent.map(({ line }, index) => [line, results[index]]));
  return rows.map((row) => {
    const result = byLine.get(row.line);
    if (!result) return row;
    const issues = result.issues.map(({ field, message }) => ({
      column: HEADER_OF.get(field) ?? null,
      message,
    }));
    return { ...row, status: result.status, issues };
  });
}

export const countOf = (rows: readonly TrackedRow[], status: TrackedRow["status"]) =>
  rows.filter((row) => row.status === status).length;
