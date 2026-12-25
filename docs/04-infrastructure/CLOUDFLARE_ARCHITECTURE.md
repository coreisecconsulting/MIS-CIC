# Cloudflare Architecture

**Status:** proposed · **Tanggal verifikasi:** 22 Desember 2026

## 1. Layanan yang dipakai

| Layanan | Keputusan | Alasan |
|---|---|---|
| Workers | Dipakai | API, login, cron |
| Workers Static Assets | Dipakai | File frontend; request-nya gratis dan tidak dibatasi |
| D1 | Dipakai | Source of truth |
| Cron Triggers | Dipakai, satu pemicu per lingkungan | Free Plan memberi 5 per akun, dibagi dev dan produksi |
| Turnstile | Dipakai | Formulir publik |
| Cache API | Dipakai | Data landing page |
| Rate Limiting binding | Dipakai bila tersedia di Free | Ketersediaan plan unverified |
| Workers Logs | Dipakai | 500 MB log per hari di Free, retensi maksimum 7 hari |
| KV | **Tidak dipakai pada MVP** | Lihat bagian 2 |
| Queues | Ditunda | Tersedia di Free (10.000 operasi per hari, sekitar 3.333 pesan), tetapi pesan hilang setelah 24 jam. Outbox D1 lebih awet dan sudah cukup |
| R2 | Ditunda | File utama ada di Drive. Alternatif bila Drive bermasalah |
| Pages | Tidak dipakai | Static Assets di Workers sudah mencakupnya, dan Cron butuh Worker |
| Durable Objects | Ditunda | Dibutuhkan hanya untuk notifikasi real-time |
| Email Service | Tidak dipakai | Free hanya mengirim ke alamat tujuan yang sudah diverifikasi; Gmail dipakai |

## 2. Evaluasi KV

| Kegunaan | Penilaian | Keputusan |
|---|---|---|
| Sesi | Pencabutan bisa terlambat 60 detik atau lebih; 1.000 penulisan per hari cepat habis | D1 |
| Izin | Risiko yang sama | D1 |
| Konfigurasi | Cocok, tetapi satu baris D1 sudah cukup murah | D1 |
| Cache publik | Cocok | Cache API, tanpa kuota penulisan harian |

KV bisa ditambahkan nanti untuk data publik yang jarang berubah. KV tidak akan menyimpan data yang harus langsung konsisten.

## 3. Topologi

```mermaid
flowchart LR
  U["Pengguna"] --> R["Domain produksi"]
  R --> A["Static Assets: /, /app/*, /portal/*"]
  R --> W["Worker: /api/*, /auth/*"]
  CR["Cron */10 * * * *"] --> W
  W --> DP[("D1 production")]
  DEV["Subdomain development"] --> WD["Worker development"]
  WD --> DD[("D1 development")]
```

Ringkasan rancangan. Konfigurasi yang berlaku, termasuk Worker dan database setiap lingkungan, ada di `apps/api/wrangler.jsonc`:

```jsonc
{
  "name": "core-isec-dashboard",
  "main": "src/index.ts",
  "assets": {
    "directory": "../web/dist",
    "binding": "ASSETS",
    "not_found_handling": "404-page",
    "run_worker_first": ["/api/*", "/auth/*"]
  },
  "triggers": { "crons": ["*/10 * * * *"] },
  "d1_databases": [{ "binding": "DB", "database_name": "core-isec-dev", "migrations_dir": "../../database/migrations" }]
}
```

Landing page dan aplikasi adalah dua file HTML. `/app/*` dan `/portal/*` diarahkan ke `app.html` lewat `apps/web/public/_redirects` dengan status 200, sehingga tidak menjalankan Worker dan tidak memakai kuota request. Alamat lain yang tidak dikenal mendapat halaman 404.

## 4. Lokasi data

Saat database dibuat, pilih location hint Asia Pasifik. Hint tidak menjamin lokasi dan tidak bisa diubah menjadi jurisdiction setelahnya. Jurisdiction yang tersedia hanya EU, US, dan FedRAMP, jadi penyimpanan di Indonesia tidak bisa dijamin.

## 5. Strategi performa

| Strategi | Penerapan |
|---|---|
| Static assets | Nama file ber-hash dengan cache 1 tahun; HTML selalu divalidasi ulang |
| Lazy loading | Satu bundle per fitur; grafik, peta, dan pembaca Excel dimuat saat dibutuhkan |
| Server-side pagination | Maksimum 50 baris per halaman |
| Menghindari N+1 | Satu query daftar, `batch()` untuk data pendamping |
| Request deduplication | TanStack Query menggabungkan request yang sama; idempotency key untuk penulisan |
| Notification polling | Tiap 120 detik saat tab terlihat, langsung saat tab dibuka lagi, endpoint hanya mengembalikan jumlah |
| Dashboard | Satu endpoint ringkasan, di-cache di browser 5 menit; tren dari `daily_metrics` |
| Cache publik | `/public/landing` di Cache API 10 menit, dengan versi setelan sebagai bagian kunci |
| Invalidasi | Kunci berversi, karena Cache API bersifat per lokasi dan penghapusan tidak menjangkau semua lokasi |
| Data privat | `no-store`; tidak pernah masuk Cache API |
| Impor | Dibaca di browser, dikirim 50 baris per request, tiap potongan satu batch |
| Ekspor | Server mengirim data per halaman; browser menyusun file; maksimum 10.000 baris |
| Cron | Paling banyak 5 job integrasi per eksekusi; sisanya dilanjutkan 10 menit kemudian |
| Rate limiting | Login 10 per menit, form publik 5 per menit, API 120 per menit per pengguna |
