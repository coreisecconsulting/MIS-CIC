/**
 * Bentuk data landing page. Komponen hanya menerima data lewat props ini; isinya datang dari
 * `content.ts` (isi halaman biasa) atau `fixtures/preview.ts` (data contoh mode pratinjau).
 * Phase 9 mengisi bagian yang sama dari data sungguhan.
 */
export type LandingLink = { label: string; href: string };
export type LandingSection = { id: string; label: string };
export type LandingFigure = { value: string; label: string };

export type ConsultantProfile = {
  name: string;
  place: string;
  expertise: readonly string[];
};

/** Berkas peta provinsi berlisensi beserta atribusi yang wajib tampil di dekat peta. */
export type LandingMap = { url: string; credit: string; creditHref: string };

export type ConsultantDirectory = {
  /** Jumlah konsultan per kode provinsi dua digit (`provinces.code`, kode wilayah Kemendagri). */
  provinceCounts: Readonly<Record<string, number>>;
  topRegions: readonly { name: string; count: number }[];
  expertise: readonly string[];
  people: readonly ConsultantProfile[];
  note: string;
  /** Peta provinsi. Tanpa ini bagian Konsultan menampilkan keterangan, bukan peta. */
  map?: LandingMap | undefined;
};

export type ContactDetail = { term: string; value: string };

/** Semua bagian yang hanya tampil di mode pratinjau, karena datanya belum ada atau belum disetujui. */
export type LandingPreview = {
  notice: string;
  sections: readonly LandingSection[];
  register: LandingLink;
  hero: {
    primary: LandingLink;
    secondary: LandingLink;
    stats: readonly [LandingFigure, LandingFigure];
  };
  impact: { figures: readonly LandingFigure[]; note: string };
  consultants: ConsultantDirectory;
  contact: { lead: string; action: LandingLink; details: readonly ContactDetail[] };
  footer: readonly LandingLink[];
};
