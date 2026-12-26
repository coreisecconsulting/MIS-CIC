import type { AuditAction } from "@cic/contracts";

/** Nama kejadian di layar. Kejadian yang belum ada di sini tampil dengan kunci aslinya. */
export const actionLabels: Record<AuditAction, string> = {
  "session.started": "Masuk",
  "session.denied": "Login ditolak",
  "session.revoked": "Sesi perangkat diakhiri",
  "user.created": "Pengguna ditambahkan",
  "user.updated": "Pengguna diubah",
  "master-option.created": "Pilihan ditambahkan",
  "master-option.updated": "Pilihan diubah",
  "master-option.reordered": "Urutan pilihan diubah",
  "consultant.created": "Profil konsultan dibuat",
  "consultant.linked": "Profil konsultan ditautkan ke akun",
  "consultant.updated": "Profil konsultan diubah",
  "consultant.archived": "Profil konsultan diarsipkan",
  "consultant.import-checked": "Berkas impor konsultan diperiksa",
  "consultant.imported": "Konsultan diimpor",
  "consultant.exported": "Ekspor konsultan dimulai",
  "consultant.export-finished": "Halaman terakhir ekspor konsultan terkirim",
  "consultant.restored": "Profil konsultan dipulihkan",
  "client.created": "Klien ditambahkan",
  "client.updated": "Data klien diubah",
  "client.archived": "Klien diarsipkan",
  "client.restored": "Klien dipulihkan",
  "client.stage-changed": "Tahap klien dipindahkan",
  "client.followup-created": "Follow up klien dijadwalkan",
  "client.followup-completed": "Follow up klien diselesaikan",
  "crm-stage.updated": "Pengaturan tahap klien diubah",
  "crm-column.updated": "Kolom papan CRM diubah",
  "crm-column.reordered": "Urutan kolom papan CRM diubah",
};

const targetLabels: Record<string, string> = {
  user: "Pengguna",
  "master-option": "Pilihan",
  consultant: "Konsultan",
  client: "Klien",
  "crm-stage": "Tahap klien",
  "crm-column": "Kolom papan CRM",
  "consultant-export": "Ekspor konsultan",
  "consultant-import": "Impor konsultan",
};

export const actionLabel = (action: string) =>
  (actionLabels as Record<string, string>)[action] ?? action;

export const targetLabel = (type: string) => targetLabels[type] ?? type;
