/**
 * Isi landing page. Diambil dari isi bawaan prototipe dan **belum disetujui** sebagai teks
 * resmi: daftar persetujuannya ada di docs/07-prototype/COMPONENT_INVENTORY.md bagian 9.
 * Phase 9 memindahkan isi ini ke setelan landing (`app_settings`, FR-LND-01).
 *
 * Sengaja tidak ada: angka dampak, profil konsultan, dan kontak (nomor WhatsApp, email, alamat,
 * jam layanan). Angka dan profil menunggu data sungguhan di Phase 9 serta Q-04; kontak menunggu
 * persetujuan pemilik proyek.
 */
export const landingContent = {
  hero: {
    label: "Konsultan bisnis syariah",
    title: "Tata bisnis Anda bersama konsultan syariah",
    lead: "Initial Business Check, Pre-Assessment, dan pendampingan oleh konsultan alumni AKBS di berbagai daerah.",
  },
  about:
    "Lembaga konsultan bisnis syariah yang membantu UMKM hingga perusahaan menata keuangan, SDM, akad kemitraan, dan strategi usaha.",
  steps: ["Gabung member", "Konsultasi awal", "Assessment", "Presentasi hasil", "Pendampingan"],
  stepsNote: "Pendaftaran member dan pengajuan konsultasi lewat website belum dibuka.",
  contact:
    "Layanan digital CORe ISEC sedang dipersiapkan. Pendaftaran member dan pengajuan konsultasi lewat website ini belum dibuka.",
  services: [
    {
      title: "Initial Business Check",
      text: "Pemeriksaan awal kondisi usaha: keuangan, SDM, operasional, dan kepatuhan syariah.",
    },
    {
      title: "Pre-Assessment",
      text: "Penilaian mendalam sebelum pendampingan, lengkap dengan rekomendasi prioritas.",
    },
    {
      title: "Pendampingan",
      text: "Konsultan mendampingi penerapan rekomendasi sampai berjalan, lalu follow up rutin.",
    },
  ],
} as const;

/** Bagian halaman yang bisa dituju dari menu. Id-nya dipakai sebagai alamat `#…`. */
export const landingSections = [
  { id: "profil", label: "Profil" },
  { id: "kontak", label: "Kontak" },
] as const;

/** Halaman masuk dashboard yang sudah ada. */
export const loginHref = "/app/masuk";
