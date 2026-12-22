# Progress

Diperbarui di akhir setiap sesi kerja. Catat hanya yang benar-benar sudah terjadi.

## Status saat ini

| Fase | Status |
|---|---|
| 0 — Discovery & Architecture Planning | Selesai, disetujui 22 Desember 2026 |
| 1 — Base Project & Engineering Foundation | Kerangka selesai dan lulus test di lokal. CI dan deploy development belum berjalan |
| 2 — Authentication, Authorization & Master Data | Sebagian: login, peran, pengguna, dan Kategori & Pilihan selesai di lokal |
| 2A — Prototype Analysis & UI Mapping | Selesai; digabung ke `development` dan `main` (PR #4). Pemeriksaan terhadap spesifikasi asli tertunda |
| 2B — UI Foundation | 2B.1 digabung (PR #6). 2B.2 (komponen bersama) disetujui dan diajukan lewat Pull Request ke `development`. 2B.3–2B.5 belum dimulai |
| 3 sampai 11, dan R | Belum dimulai |

## Catatan

### 22 Desember 2026 — Phase 2B.2 komponen bersama

- Branch `feature/ui-components` dibuat dari `origin/development` (`26f838b`, sesudah PR #6). Pemeriksaan awal: 94 test API dan 20 test web lulus, tidak ada yang dilewati.
- **Diperbarui** (prop lama tetap berlaku): `Button`, `fields`, `Toolbar`, `StatusBadge`, `PageHeader`, `DataTable`, `Dialog`, `toast`, `ErrorNotice`.
- **Komponen baru:** `Avatar`, `Panel`, `EmptyState`, `LoadingSkeleton`. Rinciannya di [COMPONENT_INVENTORY](../07-prototype/COMPONENT_INVENTORY.md) bagian 5.
- **Aksesibilitas:**
  - V-05 dan V-08 diterapkan;
  - 34 pasangan warna pada keadaan komponen lulus;
  - fokus kembali ke tombol pembuka setelah dialog ditutup, atau ke `main` bila tombol itu sudah hilang (masalah yang sudah ada sebelumnya, terbukti di browser, diperbaiki);
  - tidak ada token warna baru.
- **Test:**
  - 31 test komponen baru (termasuk 1 test regresi untuk fokus cadangan `Dialog`), total 51 test web dan 94 test API lulus;
  - `test/setup.ts` menaikkan batas tunggu Testing Library dari 1 menjadi 3 detik (disetujui bersyarat). Bukti dan ketidakpastiannya ada di [UI_FOUNDATION_PLAN](../07-prototype/UI_FOUNDATION_PLAN.md) bagian 2B.2. Akar masalahnya belum terbukti.
- **Pemeriksaan di browser lokal** (Chrome headless, 1280, 768, 375 px):
  - Super Admin membuka Pengguna serta Kategori & Pilihan; semua baris dan tindakan ada;
  - Konsultan mendapat "Tidak punya akses";
  - tidak ada gulir mendatar.
- **Ukuran build:** CSS dari 18,81 menjadi 22,67 kB (gzip dari 4,66 menjadi 5,40); JS komponen bersama dari 45,04 menjadi 47,44 kB; `app` dari 241,85 menjadi 242,20 kB.
- **Ditunda (disetujui):** `onRowClick` (Phase 3, utamakan link atau tombol yang jelas), `TextAreaField`, pemilih ukuran halaman di halaman (2B.4).
- **Untuk 2B.5:** verifikasi kotak centang bawaan browser dan pengujian aksesibilitas yang lebih luas. Kepatuhan WCAG penuh belum dapat diklaim.
- **Langkah berikutnya:** Pull Request 2B.2 ke `development`. 2B.3 dimulai setelah Pull Request itu digabung.

### 22 Desember 2026 — Phase 2B.1 token desain

- Branch `feature/ui-tokens` dibuat dari `origin/development` (`eeee7b8`). Pemeriksaan awal: `pnpm check` lulus, 94 test API dan 20 test web, tidak ada yang gagal atau dilewati.
- **Token yang diterapkan** di `apps/web/src/styles/global.css`: warna prototipe (palet terang), font Inter dan Montserrat yang disimpan sendiri, ukuran huruf, sudut, bayangan, breakpoint `wide`, lebar 1280 px, animasi, dan utility. Rinciannya di [UI_DESIGN_SYSTEM](../07-prototype/UI_DESIGN_SYSTEM.md) bagian 10.
- **File yang diubah:**
  - `global.css`;
  - `Button.tsx`: satu kelas hover tombol bahaya, agar kontras tetap lulus;
  - `theme-color` di tiga file HTML, ditambah preload font;
  - enam file baru di `apps/web/public/fonts`: empat font dan dua lisensi OFL.
- **Hasil pemeriksaan:**
  - `pnpm check` lulus dengan angka test yang sama;
  - CSS bertambah dari 17,22 kB menjadi 18,81 kB;
  - aplikasi dicoba lokal di 1280 dan 375 px dengan Chrome headless lewat skrip sementara di luar repository: Super Admin membuka Pengguna serta Kategori & Pilihan dengan isi dan tombol yang sama, Konsultan mendapat "Tidak punya akses", tidak ada gulir mendatar, font termuat dari file lokal, dan fokus papan ketik terlihat.
- **Temuan aksesibilitas:** batas isian dan tombol sekunder masih di bawah 3:1 sampai V-05 diterapkan di 2B.2; oranye `accent` hanya 2,87:1, jadi tidak boleh menjadi satu-satunya penanda.
- **Ditunda:**
  - ke 2B.2: V-05 (`line-strong` di isian), V-08 (ukuran kontrol), dan `on-brand` di Button;
  - ke 2B.3: V-10 (lebar 1280 px di `AppLayout`), warna favicon yang masih hijau sementara, dan latar halaman putih atau `canvas`.
- Pemilik proyek menyetujui 2B.1 untuk commit dan Pull Request. Temuan aksesibilitas menjadi acceptance criteria wajib 2B.2 ([UI_FOUNDATION_PLAN](../07-prototype/UI_FOUNDATION_PLAN.md) bagian 2B.2). Verifikasi aksesibilitas Phase 2B belum lulus seluruhnya.
- Strategi cache font dan mode gelap ditunda sebagai perbaikan terpisah.
- **Langkah berikutnya:** Pull Request 2B.1 ke `development`. 2B.2 dimulai setelah Pull Request itu digabung.

### 22 Desember 2026 — Phase 2A ditutup

- PR #2 (fondasi, login, aturan kolaborasi) digabung ke `development`.
- Prototipe HTML dianalisis sebagai acuan UI di branch `feature/prototype-analysis`. Hasilnya enam dokumen draf di [docs/07-prototype](../07-prototype/PROTOTYPE_ANALYSIS.md), ditambah Q-28 sampai Q-32 dan pemetaan layar di REQUIREMENTS_TRACEABILITY.
- Prototipe tidak di-commit karena repository publik. Lihat [PROTOTYPE_PRIVACY_REVIEW](../07-prototype/PROTOTYPE_PRIVACY_REVIEW.md).
- Keputusan pemilik proyek (K-01–K-18 di [PROTOTYPE_GAP_ANALYSIS](../07-prototype/PROTOTYPE_GAP_ANALYSIS.md)): V-01–V-10 disetujui dengan V-04 pilihan b; rencana 2B.1–2B.5 disetujui; mode gelap ditunda; logo belum boleh masuk repository; data prototipe diperlakukan sebagai berpotensi sensitif; Playwright dipasang di 2B.5.
- Diterapkan: koreksi rujukan ADR-0008 di CLAUDE.md, Phase 2A dan 2B di IMPLEMENTATION_ROADMAP, pola prototipe di `.gitignore`.
- Q-28–Q-32 tetap terbuka dengan rekomendasi proposed. AUTHORIZATION_MATRIX dan ADR-0008 tetap proposed.
- Tidak ada kode aplikasi, dependency, migration, atau database yang diubah.
- **Keterbatasan:** prototipe belum dibandingkan langsung dengan file spesifikasi asli.

### 22 Desember 2026 — Struktur dasar untuk kolaborasi

- Login Google (pintu internal), sesi, peran, izin, kelola pengguna, dan audit dibuat. Login Google baru diuji dengan Google palsu.
- Komponen layar bersama dan fitur contoh Kategori & Pilihan dibuat.
- Aturan branch dijaga git hook, pagar Claude, dan CI. Lihat [GIT_WORKFLOW](../05-development/GIT_WORKFLOW.md).
- Panduan: [PANDUAN_PENGEMBANG_FITUR](../PANDUAN_PENGEMBANG_FITUR.md) dan [FEATURE_RECIPE](../05-development/FEATURE_RECIPE.md).
- Usulan Q-01 dan Q-11 dipakai sementara.

### 22 Desember 2026 — Phase 1

- Monorepo, API, frontend, D1 lokal, aturan batas modul, git hooks, dan workflow CI dibuat.
- `pnpm check` lulus: 20 test API dan 10 test frontend.
- Tiga spike lulus di lokal. Lihat [PHASE_1_SPIKES](PHASE_1_SPIKES.md).
- Tidak ada resource Cloudflare yang dibuat.

### 22 Desember 2026 — Phase 0

- Spesifikasi v0.1 dan INITIAL_PROMPT dianalisis.
- Batas platform dan versi library diverifikasi di sumber resmi. Yang tidak bisa diverifikasi ditandai `unverified`.
- Dokumentasi, 12 ADR, dan draft skema 75 tabel dibuat.
- Pemilik proyek menyetujui stack, arsitektur, arah database, urutan fase, dan izin untuk Phase 1.

## Sisa Phase 1

1. Push ke GitHub dan CI hijau.
2. Database dan Worker development, mengikuti [DEPLOYMENT_STRATEGY](../04-infrastructure/DEPLOYMENT_STRATEGY.md) bagian 7.
3. Mengulang S-1 dan mengukur CPU di development.

## Sisa Phase 2

1. Data wilayah (38 provinsi serta kota dan kabupaten) dari sumber resmi.
2. Mengubah urutan pilihan di Kategori & Pilihan (spesifikasi 4.2).
3. Layar riwayat aktivitas, setelan aplikasi, dan daftar perangkat yang sedang login.
4. Login dengan Google sungguhan di development, dan pintu member bersama pendaftarannya.

## Tertunda dari Phase 2A

1. Pemeriksaan terarah terhadap spesifikasi asli, setelah file-nya tersedia ([PROTOTYPE_GAP_ANALYSIS](../07-prototype/PROTOTYPE_GAP_ANALYSIS.md) bagian 8).
2. Salinan prototipe yang dibersihkan: dibuat lokal, ditinjau, baru di-commit setelah disetujui.
3. Perbaikan keamanan terpisah: pemindai secret di CI, perluasan pre-commit hook, secret scanning dan ruleset GitHub.
4. Jawaban Q-28–Q-32.

## Menunggu pemilik proyek

1. Memasang ruleset GitHub untuk `main` dan `development`. Repository tetap publik (keputusan 22 Desember 2026), jadi ruleset tersedia gratis.
2. Akun Cloudflare development dan project Google Cloud uji.
3. Hasil pemeriksaan ERD, matriks hak akses, serta jawaban Q-01 dan Q-11.

## Verifikasi yang belum selesai

| Hal | Kapan diselesaikan |
|---|---|
| Batch guard dan CPU di Cloudflare | Sisa Phase 1 |
| Ketersediaan Rate Limiting binding di Free Plan | Phase 2 |
| Harga resmi Google Workspace, Zoom, dan domain | Sebelum berlangganan |
| Jumlah meeting serentak per host Zoom | Phase 8 |
| Pasal 46, 56, dan 57 UU PDP, serta tinjauan hukum | Phase R |
| Isi prototipe yang ditautkan di spesifikasi | Pemeriksaan terarah tertunda; prototipe privat sudah dianalisis di Phase 2A |
