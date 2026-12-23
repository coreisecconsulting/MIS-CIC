# Tools and Dependencies

**Status:** proposed · **Tanggal verifikasi:** 22 Desember 2026
Versi dan lisensi dibaca dari npm registry. Semua alat di bawah open-source dan gratis, kecuali disebut lain. Versi yang benar-benar terpasang ada di `package.json` dan `pnpm-lock.yaml`.

Status: **Wajib** (Phase 1–2), **Saat dibutuhkan** (dipasang di fase yang memakainya), **Ditunda**.

## 1. Runtime dan bahasa

| Alat | Versi | Fungsi | Alasan | Alternatif | Workers | Lisensi | Risiko | Status |
|---|---|---|---|---|---|---|---|---|
| Node.js 24 LTS | 24.24.0 | Menjalankan alat pengembangan | Memenuhi syarat semua alat di bawah | Node 26 LTS | Hanya di laptop dan CI | MIT | Rendah | Wajib |
| pnpm | 12.30.1 | Package manager dan workspace | Ketat terhadap dependency yang tidak dideklarasikan | npm workspaces | - | MIT | Rendah | Wajib |
| TypeScript | 6.0.3 | Bahasa dan pemeriksaan tipe | Didukung semua alat; lihat TECH_STACK_ANALYSIS | 7.1.2 | Ya | Apache-2.0 | Perlu naik versi nanti | Wajib |
| Wrangler | 4.173.1 | Dev lokal, migration, deploy | Alat resmi | `cf` CLI yang lebih baru | Ya | MIT/Apache-2.0 | Rendah | Wajib |

## 2. Backend

| Alat | Versi | Fungsi | Alasan | Alternatif | Lisensi | Risiko | Status |
|---|---|---|---|---|---|---|---|
| hono | 5.0.3 | Router dan middleware | Nol dependency, dibuat untuk Workers | Native Workers | MIT | Versi mayor baru; cadangan 4.13.27 | Wajib |
| zod | 4.6.7 | Validasi input dan env | Satu schema untuk API dan form. Cloudflare menyarankan 4.5.0 ke atas karena pemakaian memori | valibot | MIT | Schema besar menambah waktu startup | Wajib |
| @hono/zod-validator | 0.9.1 | Menghubungkan Zod dan Hono | Resmi dan kecil | Middleware sendiri | MIT | Rendah | Phase 2 |
| drizzle-orm | 0.45.4 | Query dan skema | Lihat ADR-0004 | Kysely, D1 native | Apache-2.0 | Menuju 1.0 | Wajib |
| drizzle-kit | 0.31.11 | Membuat rancangan SQL | Pasangan drizzle-orm | SQL manual | MIT | Hasil harus ditinjau | Ditunda: migration ditulis langsung dalam SQL |
| jose | 6.3.1 | Verifikasi ID token dan JWT service account | Nol dependency, berjalan di Workers | openid-client | MIT | Rendah | Phase 2 |

**Authorization** ditulis sendiri sebagai policy TypeScript kecil. Library seperti CASL tidak menambah nilai, karena scope kita bergantung pada query database. **better-auth** tidak dipakai: fiturnya jauh melebihi satu penyedia login, dan skema sesinya menjadi milik library.

## 3. Frontend

| Alat | Versi | Fungsi | Alasan | Alternatif | Lisensi | Risiko | Status |
|---|---|---|---|---|---|---|---|
| react, react-dom | 19.3.1 | UI | Lihat ADR-0003 | Vue | MIT | Rendah | Wajib |
| vite, @vitejs/plugin-react | 8.4.3, 6.3.1 | Build | Cepat, hasil statis | - | MIT | Rendah | Wajib |
| react-router | 8.5.4 | Routing SPA | Matang | TanStack Router | MIT | Rendah | Wajib |
| @tanstack/react-query | 5.108.7 | Server state | Cache, dedup, polling yang berhenti saat tab tersembunyi | Fetch manual | MIT | Rendah | Wajib |
| tailwindcss, @tailwindcss/vite | 4.3.5 | Styling | Token konsisten, tanpa CSS mati | CSS Modules | MIT | Class panjang | Wajib |
| shadcn (CLI) dan radix-ui | 4.24.1, 1.9.1 | Komponen aksesibel | Kode disalin ke repository, jadi bisa disesuaikan | MUI | MIT | Pembaruan komponen manual | Ditunda: elemen bawaan browser (`dialog`, `select`) sudah cukup |
| lucide-react | 1.92.0 | Ikon | Tree-shakeable | - | ISC | Rendah | Wajib |
| react-hook-form, @hookform/resolvers | 7.93.0, 7.0.20 | Form | Ringan untuk form panjang, memakai Zod | TanStack Form | MIT | Rendah | Phase 3 |
| recharts | 3.11.3 | Donat, corong, tren | Deklaratif; dimuat lazy | SVG sendiri | MIT | Bundle besar | Phase 11 |

- **Client state management:** tidak ada library. Filter dan halaman disimpan di URL, data server di TanStack Query, sisanya `useState`. Zustand ditunda.
- **Data table:** komponen `DataTable` sendiri di atas elemen tabel, karena filter, sort, dan pagination terjadi di server. TanStack Table ditunda.
- **Tanggal:** `Intl.DateTimeFormat` dengan zona Asia/Jakarta. Library tanggal ditunda.
- **Peta:** SVG statis tanpa library peta, dari geoBoundaries IDN ADM1 (OpenStreetMap, lisensi ODbL 1.0, wajib atribusi). 34 bentuk batas 2017; empat provinsi pemekaran 2022 dijumlahkan ke bentuk induknya. Sumber, versi, dan cara membuat ulang: [INDONESIA_MAP](../07-prototype/indonesia-map/INDONESIA_MAP.md).

## 4. Excel, CSV, dan PDF

| Alat | Versi | Fungsi | Alasan | Lisensi | Status |
|---|---|---|---|---|---|
| read-excel-file | 9.3.31 | Membaca `.xlsx` di browser | Masih dirawat | MIT | Phase 3 |
| write-excel-file | 4.1.21 | Membuat template dan ekspor di browser | Masih dirawat | MIT | Phase 3 |
| papaparse | 5.7.2 | CSV | Menangani kutip dan pemisah dengan benar | MIT | Phase 3 |
| Cetak browser (CSS print) | - | PDF notulensi | Tanpa library dan tanpa CPU Worker | - | Phase 11 |

Tidak dipakai: `xlsx` (rilis npm terakhir 2022) dan `exceljs` (rilis terakhir 2023).

## 5. Kualitas dan pengujian

| Alat | Versi | Fungsi | Alasan | Alternatif | Lisensi | Status |
|---|---|---|---|---|---|---|
| @biomejs/biome | 2.6.11 | Lint dan format | Satu alat, satu konfigurasi | ESLint dan Prettier | MIT/Apache-2.0 | Wajib |
| dependency-cruiser | 18.9.1 | Batas modul dan circular dependency | Aturan arsitektur menjadi otomatis | eslint-plugin-boundaries | MIT | Wajib |
| vitest | 5.1.2 | Unit dan integration test | Satu runner untuk API dan web | Jest | MIT | Wajib |
| @cloudflare/vitest-plugin | 1.11.3 | Test di runtime Workers dengan D1 lokal | Pengganti resmi vitest-pool-workers | Miniflare langsung | MIT | Wajib |
| @testing-library/react, jsdom | 16.3.3, 31.3.0 | Test komponen | Standar | happy-dom | MIT | Wajib |
| @playwright/test | 1.66.0 | End-to-end | Menguji ukuran HP dan desktop | Cypress | Apache-2.0 | Phase 2 |
| @axe-core/playwright | 4.14.1 | Aksesibilitas | Otomatis di e2e | - | MPL-2.0 | Phase R |
| k6 (binary, bukan paket npm) | unverified | Uji beban | Skrip sederhana | autocannon | AGPL-3.0 | Phase R |
| lefthook | 2.3.3 | Git hooks | Cepat, satu file | husky | MIT | Wajib |

**Perbedaan dari spesifikasi:** 10.3 menyebut Prettier dan ESLint. Kami mengusulkan Biome agar satu alat menggantikan keduanya.

## 6. Operasional

| Kategori | Pilihan | Biaya | Status |
|---|---|---|---|
| CI/CD | GitHub Actions | Gratis dalam kuota; kuota repository privat unverified | Wajib |
| Logging | `console` JSON ke Workers Logs lewat logger kecil sendiri | Gratis sampai 500 MB per hari | Wajib |
| Monitoring | Metrik Workers dan D1 di dashboard Cloudflare, serta halaman status integrasi di aplikasi | Gratis | Phase 5 |
| Error tracking | Workers Issues; Sentry ditunda | Plan Workers Issues unverified | Phase R |
| Keamanan dependency | `pnpm audit` dan Dependabot | Gratis | Wajib |
| Dokumentasi API | Tabel endpoint di Markdown dan schema Zod di `contracts` | Gratis | Wajib |
| OpenAPI | @hono/zod-openapi 1.6.5 | Gratis | Ditunda sampai ada pemakai API lain |
| Inspeksi database | `wrangler d1 execute --local` dan Drizzle Studio | Gratis | Wajib |

## 7. Aturan menambah dependency

Dependency baru perlu alasan di PR: masalah yang dipecahkan, ukuran bundle, rilis terakhir, lisensi, dan alasan tidak ditulis sendiri. Lisensi GPL dan AGPL tidak boleh masuk ke kode aplikasi. Versi dikunci lewat lockfile, dan rilis baru ditunggu minimal 7 hari, kecuali perbaikan keamanan. Aturan 7 hari ini ditegakkan oleh `minimumReleaseAge` di `pnpm-workspace.yaml`, dan skrip instalasi paket dimatikan.
