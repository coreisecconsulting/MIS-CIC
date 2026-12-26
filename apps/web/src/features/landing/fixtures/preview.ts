import indonesiaMap from "../assets/indonesia-provinces.svg?url";
import type { LandingPreview } from "../landing.types";

/**
 * DATA CONTOH untuk mode pratinjau (`vite --mode demo`). Bukan data CORe ISEC.
 * Tidak ikut build produksi: hanya dimuat bila `import.meta.env.MODE === "demo"`.
 *
 * Angka dan sebaran mengikuti data contoh bawaan prototipe supaya tampilannya bisa dibandingkan.
 * Nama orang diganti "Konsultan Contoh …"; kontak memakai nilai contoh yang tidak bisa dihubungi.
 */
export const landingPreview: LandingPreview = {
  notice:
    "Pratinjau demo. Angka, peta, konsultan, dan kontak di halaman ini adalah contoh, bukan data CORe ISEC.",
  sections: [
    { id: "profil", label: "Profil" },
    { id: "dampak", label: "Dampak" },
    { id: "konsultan", label: "Konsultan" },
    { id: "kontak", label: "Kontak" },
  ],
  register: { label: "Gabung member", href: "#kontak" },
  hero: {
    primary: { label: "Ajukan konsultasi", href: "#kontak" },
    secondary: { label: "Lihat konsultan", href: "#konsultan" },
    stats: [
      { value: "6", label: "usaha didampingi" },
      { value: "40", label: "konsultan di 13 provinsi" },
    ],
  },
  impact: {
    figures: [
      { value: "6", label: "Usaha didampingi" },
      { value: "3", label: "Proyek pendampingan" },
      { value: "40", label: "Konsultan bersedia" },
      { value: "13", label: "Provinsi" },
    ],
    note: "Angka contoh untuk demo, bukan data CORe ISEC.",
  },
  consultants: {
    // Kunci: kode provinsi dua digit.
    provinceCounts: {
      "52": 2, // Nusa Tenggara Barat
      "34": 4, // DI Yogyakarta
      "33": 3, // Jawa Tengah
      "36": 4, // Banten
      "35": 4, // Jawa Timur
      "73": 1, // Sulawesi Selatan
      "31": 1, // DKI Jakarta
      "32": 4, // Jawa Barat
      "14": 4, // Riau
      "12": 2, // Sumatera Utara
      "13": 5, // Sumatera Barat
      "18": 5, // Lampung
      "64": 1, // Kalimantan Timur
    },
    topRegions: [
      { name: "Sumatera Barat", count: 5 },
      { name: "Lampung", count: 5 },
      { name: "Jawa Timur", count: 4 },
      { name: "DI Yogyakarta", count: 4 },
      { name: "Riau", count: 4 },
      { name: "Jawa Barat", count: 4 },
    ],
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
    ],
    note: "Nama dan profil konsultan di atas adalah contoh.",
    map: {
      url: indonesiaMap,
      credit: "Peta: geoBoundaries, © kontributor OpenStreetMap, batas provinsi 2017.",
      creditHref: "https://www.openstreetmap.org/copyright",
    },
  },
  contact: {
    lead: "Buat akun member, ajukan konsultasi, dan pantau progresnya dari mana saja.",
    action: { label: "Gabung member", href: "/app/masuk" },
    details: [
      { term: "WhatsApp", value: "+62 8xx-xxxx-xxxx (contoh)" },
      { term: "Email", value: "halo@contoh.example (contoh)" },
      { term: "Alamat", value: "Surabaya, Jawa Timur (contoh)" },
      { term: "Layanan", value: "Senin–Sabtu, 07.00–17.00 WIB (contoh)" },
      { term: "Konsultan", value: "Bergabung lewat undangan Tim Pusat" },
    ],
  },
  footer: [
    { label: "Masuk member", href: "/app/masuk" },
    { label: "Masuk konsultan", href: "/app/masuk" },
  ],
};
