# Free Tier Analysis

**Status:** proposed · **Tanggal verifikasi:** 22 Desember 2026

## 1. Kesimpulan

1. Untuk 50–100 pengguna aktif harian, aplikasi diperkirakan muat di Cloudflare Free dengan sisa besar.
2. Pada 500 pengguna, pembacaan D1 mencapai sekitar 80% kuota. Batasnya terlewati di sekitar 620 pengguna.
3. Batas yang paling mungkin terasa lebih awal adalah **CPU 10 ms per request**, bukan jumlah request. Ini baru bisa dipastikan dengan pengukuran di Phase 1.
4. Workers Paid mulai US$5 per bulan dan menghapus semua batas harian di atas.
5. Biaya nyata kemungkinan ada di luar Cloudflare: Google Workspace, akun rapat, dan domain.

## 2. Batas Cloudflare Free

| Layanan | Batas Free | Bila terlampaui |
|---|---|---|
| Workers request | 100.000 per hari per akun | Error 1027 atau 429 untuk API; file statis tetap jalan |
| Workers CPU | 10 ms per request dan per cron | Error 1102 bila terus-menerus |
| Workers memory | 128 MB per isolate | Error 1102 |
| Subrequest | 50 ke luar, 1.000 ke layanan Cloudflare, per eksekusi | Error |
| Koneksi serentak | 6 per eksekusi | Antre |
| Ukuran Worker | 64 MiB sebelum kompresi | Deploy ditolak |
| Static Assets | Request gratis tanpa batas; 20.000 file; 25 MiB per file | Deploy ditolak |
| D1 rows read | 5 juta per hari per akun | Query ditolak sampai 00.00 UTC (07.00 WIB); ditegakkan sejak 1 September 2026 |
| D1 rows written | 100.000 per hari per akun | Sama |
| D1 storage | 500 MB per database, 5 GB per akun, 10 database | Penulisan ditolak |
| D1 query | 50 per eksekusi; satu `batch()` dihitung satu | Error |
| D1 Time Travel | 7 hari | - |
| KV | 100.000 baca, 1.000 tulis, 1.000 hapus, 1.000 list per hari; 1 GB; perubahan bisa butuh 60 detik atau lebih | Operasi gagal |
| Cron Triggers | 5 per akun | Tidak bisa ditambah |
| Turnstile | 20 widget, challenge tanpa batas | - |
| Queues (tidak dipakai) | 10.000 operasi per hari, retensi 24 jam | - |
| R2 (tidak dipakai) | 10 GB, 1 juta operasi tulis dan 10 juta operasi baca per bulan | Ditagih |
| Workers Logs | 500 MB per hari, retensi maksimum 7 hari | Log dibuang |
| Workers Builds | 3.000 menit per bulan, 1 build serentak | Build berhenti |

Sumber: halaman Limits dan Pricing resmi untuk [Workers](https://developers.cloudflare.com/workers/platform/limits/), [D1](https://developers.cloudflare.com/d1/platform/limits/), [KV](https://developers.cloudflare.com/kv/platform/limits/), [Queues](https://developers.cloudflare.com/queues/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/), [Turnstile](https://developers.cloudflare.com/turnstile/plans/), [Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), dan [penegakan batas D1](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/).

## 3. Simulasi

### Asumsi per pengguna aktif per hari

| Asumsi | Nilai |
|---|---|
| Request API | 60 (sekitar 25 halaman) |
| Polling notifikasi | 30 (1 jam tab terlihat, jeda 120 detik) |
| Kunjungan publik | 4 request API landing per pengguna aktif; 90% dilayani cache |
| Rows read per request API | 12 untuk sesi dan izin, ditambah 110 untuk data |
| Rows read per polling | 15 |
| Penulisan bisnis | 12 per pengguna, masing-masing 4 rows termasuk index |
| Penulisan lain | 2 sesi, 4 perpanjangan sesi, dan 6 audit |
| Cron | 144 kali per hari, 200 rows read per eksekusi, ditambah hitungan metrik 48.000 rows per hari |

Asumsi ini adalah perkiraan rancangan, bukan data penggunaan. Angkanya diganti dengan hasil ukur setelah aplikasi berjalan.

### Hasil

| Pengguna aktif harian | Request API | Polling | Publik | Cron | **Total request** | **Kuota request** | Rows read | **Kuota read** | Rows written | **Kuota write** |
|---|---|---|---|---|---|---|---|---|---|---|
| 50 | 3.000 | 1.500 | 200 | 144 | 4.844 | 5% | 471.300 | 9% | 4.288 | 4% |
| 100 | 6.000 | 3.000 | 400 | 144 | 9.544 | 10% | 865.800 | 17% | 8.288 | 8% |
| 500 | 30.000 | 15.000 | 2.000 | 144 | 47.144 | 47% | 4.021.800 | 80% | 40.288 | 40% |
| 1.000 | 60.000 | 30.000 | 4.000 | 144 | 94.144 | 94% | 7.966.800 | 159% | 80.288 | 80% |

Bila rata-rata data per request ternyata dua kali lipat, batas pembacaan tercapai di sekitar 340 pengguna. Karena itu rows read per endpoint dipantau sejak awal.

### Penyimpanan

Dengan 100 pengguna aktif dan sekitar 0,5 KB per baris, pertumbuhan diperkirakan 1–1,5 MB per hari kerja, atau 250–400 MB per tahun tanpa pembersihan. Sebagian besar berasal dari audit dan notifikasi. Dengan retensi yang diusulkan, 500 MB cukup untuk beberapa tahun.

## 4. Biaya layanan luar

| Layanan | Yang gratis | Yang berbayar | Kebutuhan |
|---|---|---|---|
| Google OAuth login | Ya | - | Wajib |
| API Drive, Gmail, Calendar | Standard Tier gratis tanpa akun penagihan. Penagihan mulai 1 April 2027 hanya untuk yang memilih Scaled Tier | - | Wajib |
| Google Workspace | - | Business Standard sekitar US$14 per pengguna per bulan; Starter sekitar US$7 tetapi tanpa Shared Drive | Disarankan, Q-10 |
| Gmail | Sekitar 500 email per hari di akun biasa | 2.000 per hari di Workspace | Cukup |
| Zoom | Basic, 40 menit, 100 peserta | Pro sekitar US$16,99 per bulan per host | Tergantung Q-09 |
| Domain | Subdomain `workers.dev` untuk development | Harga tergantung ekstensi, unverified | Wajib untuk production |
| GitHub | Repository privat | Menit CI tambahan, unverified | Wajib |

Harga Workspace dan Zoom berasal dari sumber sekunder ([nusa.id](https://www.nusa.id/blog/harga-google-workspace-2026/), [pumble.com](https://pumble.com/zoom-pricing.html)) karena halaman resminya tidak menampilkan nominal kepada kami. Belum termasuk pajak. Periksa harga resmi sebelum berlangganan.

## 5. Skenario biaya bulanan

| Skenario | Cloudflare | Google | Rapat | Total sebelum pajak dan domain |
|---|---|---|---|---|
| A. Paling hemat | US$0 | Gmail biasa, US$0 | Link milik konsultan, US$0 | **US$0** |
| B. Disarankan | US$0 | 1 Business Standard, sekitar US$14 | Google Meet, termasuk | **sekitar US$14** |
| C. Dengan Zoom | US$0 | 1 Business Standard, sekitar US$14 | 1 Zoom Pro, sekitar US$17 | **sekitar US$31** |
| D. Setelah tumbuh | US$5 | seperti B atau C | seperti B atau C | **sekitar US$19 sampai 36** |

Skenario A menanggung risiko kepemilikan file dan token yang dijelaskan di [INTEGRATION_STRATEGY](INTEGRATION_STRATEGY.md). Pada 1.000 pengguna aktif, pemakaian bulanan sekitar 2,8 juta request, 0,24 miliar rows read, dan 2,4 juta rows written. Semuanya masih di bawah kuota yang sudah termasuk dalam Workers Paid, sehingga biayanya diperkirakan tetap US$5, selama CPU rata-rata tidak melewati sekitar 10 ms.

## 6. Kapan perlu upgrade

Naikkan ke Workers Paid bila salah satu terjadi:

1. CPU p95 di atas 7 ms selama seminggu, atau muncul error 1102 pada penggunaan normal.
2. Rows read melewati 60% kuota (3 juta) pada hari kerja biasa. Menurut simulasi, ini terjadi di sekitar 370 pengguna aktif.
3. Database melewati 350 MB.
4. Lembaga membutuhkan pemulihan lebih dari 7 hari.
5. Gangguan layanan sampai pukul 07.00 WIB tidak bisa diterima secara bisnis.

Alasan nomor 5 bisa membuat upgrade masuk akal lebih awal, karena US$5 per bulan jauh lebih murah daripada satu hari kerja yang terhenti.
