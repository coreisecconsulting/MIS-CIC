# Progress

Diperbarui di akhir setiap sesi kerja. Catat hanya yang benar-benar sudah terjadi.

## Status saat ini

| Fase | Status |
|---|---|
| 0 — Discovery & Architecture Planning | Selesai, disetujui 22 Desember 2026 |
| 1 — Base Project & Engineering Foundation | Kerangka selesai dan lulus test di lokal. CI dan deploy development belum berjalan |
| 2 sampai 11, dan R | Belum dimulai |

## Catatan

### 22 Desember 2026 — Phase 1

- Monorepo, API, frontend, D1 lokal, aturan batas modul, git hooks, dan workflow CI dibuat.
- `pnpm check` lulus: 20 test API dan 10 test frontend.
- Tiga spike lulus di lokal. Lihat [PHASE_1_SPIKES](PHASE_1_SPIKES.md).
- `drizzle-kit`, `jose`, `@hono/zod-validator`, dan shadcn dipasang di Phase 2, saat pertama kali dipakai.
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

## Menunggu pemilik proyek

1. Akses GitHub untuk push.
2. Akun Cloudflare development.
3. Persetujuan matriks hak akses dan jawaban Q-01 serta Q-11, sebelum Phase 2.
4. Persetujuan memulai Phase 2.

## Verifikasi yang belum selesai

| Hal | Kapan diselesaikan |
|---|---|
| Batch guard dan CPU di Cloudflare | Sisa Phase 1 |
| Ketersediaan Rate Limiting binding di Free Plan | Phase 2 |
| Harga resmi Google Workspace, Zoom, dan domain | Sebelum berlangganan |
| Jumlah meeting serentak per host Zoom | Phase 8 |
| Pasal 46, 56, dan 57 UU PDP, serta tinjauan hukum | Phase R |
| Isi prototipe yang ditautkan di spesifikasi | Sebelum desain UI Phase 3 |
