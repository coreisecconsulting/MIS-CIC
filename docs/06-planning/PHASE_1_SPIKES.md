# Phase 1 Spikes

**Tanggal:** 22 Desember 2026 · **Status:** lulus di lokal; S-1 dan S-2 menunggu pengukuran di Cloudflare development

| Spike | Hasil lokal | Yang belum terbukti |
|---|---|---|
| S-1 Batch guard | Lulus | Diulang di D1 development |
| S-2 CPU | Jauh di bawah batas | CPU nyata di server Cloudflare |
| S-3 Routing | Lulus | Diulang lewat smoke test setelah deploy |

## S-1. Penjaga di dalam `db.batch()`

`changes()` tersedia, dan error dari `json('stale_version')` membatalkan seluruh batch, termasuk perintah sebelum penjaga. Dua perubahan bersamaan pada versi yang sama menghasilkan tepat satu keberhasilan. Lima puluh pembuatan nomor bersamaan menghasilkan 50 nomor unik tanpa celah.

Test permanennya ada di `apps/api/src/platform/database/d1-unit-of-work.integration.test.ts`. D1 lokal menjalankan query berurutan, sehingga test ini membuktikan transaksi dan constraint, bukan perilaku jaringan.

## S-2. CPU

Diukur dengan `workerd` di Linux x64, 1.000 pengulangan per operasi:

| Operasi | Perkiraan waktu per operasi |
|---|---|
| Hash token sesi (SHA-256) | 0,003 ms |
| Memeriksa tanda tangan RS256 | 0,03 ms |
| Menyusun dan membaca JSON 50 baris | 0,05 ms |
| Membuat tanda tangan RS256 (JWT service account) | 0,5 ms |

Penjumlahannya di bawah 1 ms. Yang belum termasuk: waktu Hono, Drizzle, Zod, dan pembacaan hasil D1 untuk halaman nyata. Angka p95 di Cloudflare diambil dari dashboard Workers setelah deploy development, lalu diukur lagi saat halaman daftar pertama selesai di Phase 3.

## S-3. Routing dua halaman HTML

Satu fallback SPA tidak bisa melayani dua halaman, jadi dipakai `_redirects` dengan status 200:

- `/app/*` dan `/portal/*` menampilkan `app.html`, termasuk setelah halaman dimuat ulang.
- `/api/*` tetap ke Worker.
- Alamat tidak dikenal mendapat halaman 404 dengan status 404.

Tujuannya harus ditulis `/app`, bukan `/app.html`. Bila ditulis `/app.html`, Cloudflare menghapus akhiran `.html` dan terjadi redirect berulang.

## Temuan lain

Zod mencoba `new Function` saat membaca data, dan CSP memblokirnya. `packages/contracts` mematikan cara itu (`jitless`), sehingga CSP tidak perlu dilonggarkan.
