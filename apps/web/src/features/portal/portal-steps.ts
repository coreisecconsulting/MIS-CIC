import type { PortalStep } from "@cic/contracts";

/** Nama langkah layanan yang dilihat Member, sama di Beranda dan Pengajuan. */
export const portalSteps: Record<PortalStep, string> = {
  request: "Pengajuan",
  follow_up: "Tindak lanjut",
  initial_consultation: "Konsultasi awal",
  assessment: "Assessment",
  result_presentation: "Presentasi hasil",
  agreement: "Akad proyek",
  engagement: "Pendampingan",
  extended_engagement: "Pendampingan lanjutan",
  completed: "Selesai",
};
