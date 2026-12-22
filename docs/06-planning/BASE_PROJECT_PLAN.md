# Base Project Plan (Phase 1)

**Status:** accepted, sedang dikerjakan · **Tanggal:** 22 Desember 2026

Hasil sampai saat ini dicatat di [PROGRESS](PROGRESS.md) dan [PHASE_1_SPIKES](PHASE_1_SPIKES.md).

## 1. Tujuan

Membuat kerangka yang bisa dijalankan dan diuji, tanpa fitur bisnis, serta menjawab tiga ketidakpastian teknis terbesar.

## 2. Yang dibutuhkan dari pemilik proyek

1. Persetujuan Phase 0, termasuk ADR berstatus proposed.
2. Repository GitHub privat, atau izin untuk membuatnya.
3. Akses akun Cloudflare untuk lingkungan development. Hanya diperlukan pada langkah 7; langkah 1–6 berjalan lokal.
4. Izin eksplisit untuk menginstal dependency dan membuat resource development.

## 3. Langkah

| No | Langkah | Hasil |
|---|---|---|
| 1 | Struktur monorepo, TypeScript strict, Biome, lefthook | `pnpm check` berjalan |
| 2 | Worker Hono: `/api/v1/health`, request ID, error handler, konfigurasi tervalidasi | Response standar |
| 3 | React SPA: router, layout HP dan desktop, design token, halaman contoh | Tampil di 375 px |
| 4 | D1 lokal, satu migration contoh, UnitOfWork, test repository | Test D1 lokal |
| 5 | Aturan dependency-cruiser dan modul contoh minimal | Pelanggaran menggagalkan CI |
| 6 | GitHub Actions: cek cepat, test, build | CI hijau |
| 7 | D1 dan Worker development, deploy dari `development` | URL development |
| 8 | Spike (bagian 4) dan pembaruan ADR | Laporan singkat |

## 4. Spike teknis

| Spike | Pertanyaan | Lolos bila | Bila gagal |
|---|---|---|---|
| S-1 Batch guard | Apakah error dari `json()` membatalkan `db.batch()` di D1, dan apakah `changes()` tersedia? | Tidak ada penulisan tersisa setelah versi lama dikirim, di local dan development | Pakai tabel penjaga dengan `CHECK` |
| S-2 CPU | Berapa CPU untuk sesi, izin, query 50 baris, dan JSON? Berapa untuk menandatangani JWT service account? | p95 di bawah 7 ms | Sederhanakan, atau ajukan Workers Paid |
| S-3 Routing | Apakah landing page dan SPA bisa dilayani dari satu Worker dengan fallback yang benar? | `/`, `/app/...`, dan `/api/...` benar setelah refresh | Fallback `/app/*` lewat Worker |

## 5. Acceptance criteria

- [ ] Clone sampai aplikasi berjalan mengikuti README tanpa bantuan.
- [x] Lint, type check, batas modul, dan test berjalan dengan satu perintah (`pnpm check`).
- [ ] CI selesai di bawah 6 menit.
- [x] Tidak ada secret di repository.
- [ ] Ketiga spike punya hasil tertulis, dan ADR diperbarui.
- [x] README dan CLAUDE.md memuat perintah yang benar-benar ada.

## 6. Di luar lingkup

Login, tabel bisnis, integrasi Google atau Zoom, production, dan domain.
