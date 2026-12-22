# Progress

Diperbarui di akhir setiap sesi kerja. Catat hanya yang benar-benar sudah terjadi.

## Status saat ini

| Fase | Status |
|---|---|
| 0 — Discovery & Architecture Planning | Selesai, disetujui 22 Desember 2026 |
| 1 — Base Project & Engineering Foundation | Kerangka selesai dan lulus test di lokal. CI dan deploy development belum berjalan |
| 2 — Authentication, Authorization & Master Data | Sebagian: login, peran, pengguna, dan Kategori & Pilihan selesai di lokal |
| 2A — Prototype Analysis & UI Mapping | Ditutup 22 Desember 2026; Pull Request ke `development` menunggu tinjauan. Pemeriksaan terhadap spesifikasi asli tertunda |
| 2B — UI Foundation | Rencana 2B.1–2B.5 disetujui; belum dimulai, menunggu Pull Request 2A digabung |
| 3 sampai 11, dan R | Belum dimulai |

## Catatan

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
