import type { LucideIcon } from "lucide-react";

/**
 * Bentuk data landing page. Komponen hanya menerima data lewat props; isinya datang dari
 * `content.ts` (halaman biasa) atau `fixtures/preview.ts` (data contoh mode pratinjau). Bagian yang
 * datanya tidak diisi tidak digambar.
 */
export type LandingLink = { label: string; href: string };
export type LandingSection = { id: string; label: string };

/**
 * Satu sumber angka untuk Hero dan Dampak. `null` berarti belum ada angka yang disetujui: angkanya
 * tidak tampil, dan tidak pernah diganti nol. Dibaca lewat `landingFigures` di `statistics.ts`.
 */
export type LandingStatistics = {
  businesses: number | null;
  projects: number | null;
  consultants: number | null;
  provinces: number | null;
};
export type LandingFigureKey = keyof LandingStatistics;
export type LandingFigure = { key: LandingFigureKey; value: number; label: string };

export type LandingHero = {
  label: string;
  title: string;
  /** Penutup judul, ditulis dengan gradien. */
  highlight: string;
  lead: string;
  trust?: string | undefined;
  primary: LandingLink;
  secondary?: LandingLink | undefined;
};

export type LandingHeading = { eyebrow: string; title: string; lead?: string | undefined };
export type LandingPartner = { name: string; icon: LucideIcon };
export type LandingStep = { title: string; detail?: string | undefined };

export type ServiceAccent = "brand" | "accent" | "ink";
export type LandingService = {
  title: string;
  summary?: string | undefined;
  icon: LucideIcon;
  accent: ServiceAccent;
};

export type LandingQuote = { text: string; source: string };

export type ConsultantProfile = {
  publicId?: string;
  province?: { code: string; name: string };
  name: string;
  /** "Kota, Provinsi", atau nama provinsi saja. */
  place: string;
  /** Tampil sebagai "Spesialisasi". */
  expertise: readonly string[];
  /** Tampil sebagai "Bidang Industri". Kosong berarti bagiannya tidak digambar. */
  industries?: readonly string[];
};

/** Berkas peta provinsi berlisensi beserta atribusi yang wajib tampil di dekat peta. */
export type LandingMap = { url: string; credit: string; creditHref: string };

/**
 * Direktori konsultan. Peta, ranking, saringan, dan kartu semuanya dihitung dari `people`.
 */
export type ConsultantDirectory = {
  expertise: readonly string[];
  people: readonly ConsultantProfile[];
  note: string;
  /** Peta provinsi. Tanpa ini bagian Konsultan menampilkan keterangan, bukan peta. */
  map?: LandingMap | undefined;
};

export type LandingDirectorySource = {
  load: (signal: AbortSignal) => Promise<ConsultantDirectory>;
  /** Terpisah dari `load`, supaya peta tetap tampil tanpa profil. */
  map: LandingMap;
  notice?: string;
};

/** Kontak resmi, satu sumber untuk bagian Kontak dan footer. Yang tidak diisi tidak tampil. */
export type LandingContact = {
  whatsapp?: { number: string; href: string } | undefined;
  email?: string | undefined;
  website?: LandingLink | undefined;
  address?: { place: string; area: string } | undefined;
  socials?: readonly SocialAccount[] | undefined;
};
export type SocialPlatform = "instagram" | "youtube";
/** `handle` tanpa "@". */
export type SocialAccount = { platform: SocialPlatform; handle: string };

export type LandingContent = {
  sections: readonly LandingSection[];
  register?: LandingLink | undefined;
  hero: LandingHero;
  partners?: { title: string; items: readonly LandingPartner[] } | undefined;
  about: LandingHeading & { highlights?: readonly string[] | undefined };
  journey: { steps: readonly LandingStep[]; note?: string | undefined };
  /** Tanpa `items`, daftarnya dibaca dari Master Layanan. */
  services: LandingHeading & { items?: readonly LandingService[] | undefined };
  statistics: LandingStatistics;
  impact?: { note: string; quote?: LandingQuote | undefined } | undefined;
  consultants?: ConsultantDirectory | undefined;
  callToAction: {
    title: string;
    lead: string;
    actions?: readonly LandingLink[] | undefined;
  };
  contact: LandingContact;
  footer: { about: string; portal: readonly LandingLink[] };
};

/** Isi mode pratinjau: bentuknya sama, ditambah penanda bahwa semuanya contoh. */
export type LandingPreview = LandingContent & { notice: string };
