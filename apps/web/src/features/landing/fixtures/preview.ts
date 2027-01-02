import {
  Building2,
  ClipboardCheck,
  FilePen,
  FileSearch,
  Landmark,
  MapPinned,
  RefreshCw,
  Sprout,
  Store,
  Warehouse,
  Workflow,
} from "lucide-react";
import { consultantMap } from "../consultant-map";
import { publicContact } from "../contact";
import { landingContent } from "../content";
import type { LandingPreview } from "../landing.types";

/**
 * DATA CONTOH untuk mode pratinjau (`vite --mode demo`). Bukan data CORe ISEC.
 * Tidak ikut build produksi: hanya dimuat bila `import.meta.env.MODE === "demo"`.
 *
 * Angka dan sebaran mengikuti data contoh bawaan prototipe supaya tampilannya bisa dibandingkan.
 * Klaim, mitra, dan testimoni mengikuti gambar acuan SPRINT-LP-01 dan belum disetujui.
 * Nama orang diganti "Konsultan Contoh …"; kontak memakai nilai contoh yang tidak bisa dihubungi.
 */
export const landingPreview: LandingPreview = {
  notice:
    "Pratinjau demo. Angka, klaim, mitra, testimoni, peta, dan konsultan di halaman ini adalah contoh, bukan data CORe ISEC. Kontaknya resmi.",
  sections: [
    { id: "profil", label: "Profil" },
    { id: "dampak", label: "Dampak" },
    { id: "konsultan", label: "Konsultan" },
    { id: "kontak", label: "Kontak" },
  ],
  register: { label: "Gabung member", href: "#kontak" },
  hero: {
    label: "Konsultan bisnis syariah",
    title: "Tata Keuangan, SDM & Akad Bisnis Anda",
    highlight: "Sesuai Prinsip Syariah",
    lead: "Pendampingan praktis dan komprehensif untuk UMKM hingga perusahaan: Initial Business Check, Pre-Assessment, hingga eksekusi bersama alumni AKBS se-Indonesia.",
    trust: "Dipercaya pelaku usaha di Indonesia (contoh)",
    primary: { label: "Ajukan konsultasi", href: "#kontak" },
    secondary: { label: "Pelajari layanan kami", href: "#layanan" },
  },
  partners: {
    title: "Telah dipercaya oleh (contoh)",
    items: [
      { name: "Mitra Contoh A", icon: Building2 },
      { name: "Mitra Contoh B", icon: Store },
      { name: "Mitra Contoh C", icon: Warehouse },
      { name: "Mitra Contoh D", icon: Landmark },
      { name: "Mitra Contoh E", icon: Sprout },
    ],
  },
  about: {
    eyebrow: "TENTANG CORe ISEC",
    title: "Mengapa Memilih CORe ISEC Consulting?",
    lead: "Lembaga konsultan bisnis syariah yang membantu UMKM hingga perusahaan menata keuangan, SDM, akad kemitraan, dan strategi usaha.",
    highlights: [
      "Kepatuhan Syariah 100%",
      "Konsultan Alumni AKBS",
      "Solusi Berbasis Data",
      "Pendampingan End-to-End",
    ],
  },
  journey: {
    steps: [
      { title: "Gabung Member", detail: "Registrasi & pendaftaran melalui portal" },
      { title: "Konsultasi Awal", detail: "Pemetaan kebutuhan & temu awal" },
      { title: "Pre-Assessment", detail: "Audit, analisis & diagnosis kondisi usaha" },
      { title: "Presentasi Hasil", detail: "Pemaparan solusi & rekomendasi akad" },
      { title: "Pendampingan", detail: "Implementasi & monitoring berkala" },
    ],
  },
  // Mode demo tidak punya server, jadi daftarnya disalin dari isi awal Master Layanan.
  services: {
    ...landingContent.services,
    items: [
      { title: "Assessment Kesyar'ian Bisnis", icon: ClipboardCheck, accent: "brand" },
      { title: "Shariah Corporate Re-Modeling", icon: Building2, accent: "accent" },
      { title: "Pre-Assessment Business Syariah", icon: FileSearch, accent: "ink" },
      { title: "Offline Business Diagnostic Visit", icon: MapPinned, accent: "brand" },
      { title: "Opening & Stabilization Program", icon: Store, accent: "accent" },
      { title: "Penataan Sistem Bisnis & Pendampingan Eksekusi", icon: Workflow, accent: "ink" },
      { title: "SBMC Kaffah Conversion (30 Hari)", icon: RefreshCw, accent: "brand" },
      { title: "Review & Redrafting Akad Syariah", icon: FilePen, accent: "accent" },
    ],
  },
  // `consultants` dan `provinces` sama dengan isi direktori di bawah; dijaga preview.test.tsx.
  statistics: { businesses: 6, projects: 3, consultants: 40, provinces: 13 },
  impact: {
    note: "Angka contoh untuk demo, bukan data CORe ISEC.",
    quote: {
      text: "Sangat terbantu dalam menata akad kemitraan & keuangan syariah kami.",
      source: "Usaha Contoh (testimoni contoh)",
    },
  },
  consultants: {
    expertise: [
      "Keuangan Syariah",
      "SDM",
      "Pemasaran",
      "Operasional",
      "Legal & Akad",
      "Strategi Bisnis",
    ],
    people: [
      {
        name: "Konsultan Contoh A",
        place: "Surabaya, Jawa Timur",
        expertise: ["Keuangan Syariah", "SDM"],
      },
      { name: "Konsultan Contoh B", place: "Medan, Sumatera Utara", expertise: ["Legal & Akad"] },
      { name: "Konsultan Contoh C", place: "Padang, Sumatera Barat", expertise: ["SDM"] },
      {
        name: "Konsultan Contoh D",
        place: "Pekalongan, Jawa Tengah",
        expertise: ["Strategi Bisnis"],
      },
      { name: "Konsultan Contoh E", place: "Bandar Lampung, Lampung", expertise: ["SDM"] },
      {
        name: "Konsultan Contoh F",
        place: "Bukittinggi, Sumatera Barat",
        expertise: ["Pemasaran", "Strategi Bisnis"],
      },
      {
        name: "Konsultan Contoh G",
        place: "Sleman, DI Yogyakarta",
        expertise: ["Keuangan Syariah"],
      },
      {
        name: "Konsultan Contoh H",
        place: "Makassar, Sulawesi Selatan",
        expertise: ["Operasional", "Pemasaran"],
      },
      {
        name: "Konsultan Contoh I",
        place: "Sleman, DI Yogyakarta",
        expertise: ["Keuangan Syariah"],
      },
      {
        name: "Konsultan Contoh J",
        place: "Bandar Lampung, Lampung",
        expertise: ["Keuangan Syariah", "Legal & Akad"],
      },
      {
        name: "Konsultan Contoh K",
        place: "Bantul, DI Yogyakarta",
        expertise: ["Pemasaran", "Keuangan Syariah"],
      },
      {
        name: "Konsultan Contoh L",
        place: "Kediri, Jawa Timur",
        expertise: ["Legal & Akad", "Keuangan Syariah"],
      },
      {
        name: "Konsultan Contoh M",
        place: "Serang, Banten",
        expertise: ["Keuangan Syariah", "Pemasaran"],
      },
      {
        name: "Konsultan Contoh N",
        place: "Bandar Lampung, Lampung",
        expertise: ["Keuangan Syariah", "SDM"],
      },
      { name: "Konsultan Contoh O", place: "Bandar Lampung, Lampung", expertise: ["SDM"] },
      { name: "Konsultan Contoh P", place: "Pekanbaru, Riau", expertise: ["SDM", "Legal & Akad"] },
      { name: "Konsultan Contoh Q", place: "Bekasi, Jawa Barat", expertise: ["SDM", "Pemasaran"] },
      { name: "Konsultan Contoh R", place: "Pekanbaru, Riau", expertise: ["Legal & Akad", "SDM"] },
      {
        name: "Konsultan Contoh S",
        place: "Sleman, DI Yogyakarta",
        expertise: ["SDM", "Operasional"],
      },
      {
        name: "Konsultan Contoh T",
        place: "Mataram, Nusa Tenggara Barat",
        expertise: ["Pemasaran", "Strategi Bisnis"],
      },
      {
        name: "Konsultan Contoh U",
        place: "Bukittinggi, Sumatera Barat",
        expertise: ["Pemasaran"],
      },
      {
        name: "Konsultan Contoh V",
        place: "Bogor, Jawa Barat",
        expertise: ["Strategi Bisnis", "Pemasaran"],
      },
      { name: "Konsultan Contoh W", place: "Medan, Sumatera Utara", expertise: ["Pemasaran"] },
      {
        name: "Konsultan Contoh X",
        place: "Kediri, Jawa Timur",
        expertise: ["Strategi Bisnis", "Operasional"],
      },
      {
        name: "Konsultan Contoh Y",
        place: "Mataram, Nusa Tenggara Barat",
        expertise: ["Operasional", "Legal & Akad"],
      },
      {
        name: "Konsultan Contoh Z",
        place: "Tangerang, Banten",
        expertise: ["Operasional", "Pemasaran"],
      },
      {
        name: "Konsultan Contoh AA",
        place: "Pekanbaru, Riau",
        expertise: ["Pemasaran", "Operasional"],
      },
      {
        name: "Konsultan Contoh AB",
        place: "Jakarta Selatan, DKI Jakarta",
        expertise: ["Operasional"],
      },
      {
        name: "Konsultan Contoh AC",
        place: "Bandung, Jawa Barat",
        expertise: ["Legal & Akad", "Operasional"],
      },
      {
        name: "Konsultan Contoh AD",
        place: "Padang, Sumatera Barat",
        expertise: ["Strategi Bisnis", "Legal & Akad"],
      },
      { name: "Konsultan Contoh AE", place: "Bandung, Jawa Barat", expertise: ["Strategi Bisnis"] },
      {
        name: "Konsultan Contoh AF",
        place: "Samarinda, Kalimantan Timur",
        expertise: ["Strategi Bisnis"],
      },
      {
        name: "Konsultan Contoh AG",
        place: "Semarang, Jawa Tengah",
        expertise: ["Keuangan Syariah"],
      },
      { name: "Konsultan Contoh AH", place: "Surakarta, Jawa Tengah", expertise: ["Pemasaran"] },
      { name: "Konsultan Contoh AI", place: "Serang, Banten", expertise: ["SDM"] },
      { name: "Konsultan Contoh AJ", place: "Tangerang, Banten", expertise: ["Legal & Akad"] },
      { name: "Konsultan Contoh AK", place: "Malang, Jawa Timur", expertise: ["Operasional"] },
      { name: "Konsultan Contoh AL", place: "Pekanbaru, Riau", expertise: ["Strategi Bisnis"] },
      {
        name: "Konsultan Contoh AM",
        place: "Padang, Sumatera Barat",
        expertise: ["Keuangan Syariah"],
      },
      { name: "Konsultan Contoh AN", place: "Metro, Lampung", expertise: ["Operasional"] },
    ],
    note: "Nama dan profil konsultan di atas adalah contoh.",
    map: consultantMap,
  },
  callToAction: {
    title: "Siap Menata Bisnis Anda Sesuai Syariah?",
    lead: "Buat akun member, ajukan konsultasi, dan pantau progresnya dari mana saja bersama konsultan alumni AKBS.",
    actions: [
      { label: "Gabung member sekarang", href: "/portal/masuk" },
      { label: "Jadwalkan konsultasi", href: "/portal/masuk" },
    ],
  },
  contact: publicContact,
  footer: {
    about: "Konsultan bisnis syariah untuk UMKM hingga perusahaan.",
    portal: [
      { label: "Masuk member", href: "/portal/masuk" },
      { label: "Masuk konsultan", href: "/app/masuk" },
    ],
  },
};
