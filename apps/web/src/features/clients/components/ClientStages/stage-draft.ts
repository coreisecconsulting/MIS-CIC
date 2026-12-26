/**
 * Isian pindah tahap dan hasil terakhirnya. Disimpan di panel rincian, bukan di formulirnya, supaya
 * tidak hilang saat riwayat gagal dimuat ulang atau tidak ada lagi tujuan yang boleh.
 */
export type StageDraft = {
  to: string;
  reason: string;
  reasonProblem: string | undefined;
  problem: string | null;
  message: string | null;
  /** Versi klien saat perpindahan yang belum pasti dikirim. Selesai begitu versi lain terbaca. */
  uncertainVersion: number | null;
};
export const EMPTY_DRAFT: StageDraft = {
  to: "",
  reason: "",
  reasonProblem: undefined,
  problem: null,
  message: null,
  uncertainVersion: null,
};
