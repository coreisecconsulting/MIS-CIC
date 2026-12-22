# Progress

Diperbarui di akhir setiap sesi kerja. Catat hanya yang benar-benar sudah terjadi.

## Status saat ini

| Fase | Status |
|---|---|
| 0 — Discovery & Architecture Planning | Selesai, disetujui 22 Desember 2026 |
| 1 — Base Project & Engineering Foundation | Kerangka selesai dan lulus test di lokal. CI dan deploy development belum berjalan |
| 2 — Authentication, Authorization & Master Data | Sebagian: login, peran, pengguna, dan Kategori & Pilihan selesai di lokal |
| 3 sampai 11, dan R | Belum dimulai |

## Catatan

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
| Isi prototipe yang ditautkan di spesifikasi | Sebelum desain UI Phase 3 |
