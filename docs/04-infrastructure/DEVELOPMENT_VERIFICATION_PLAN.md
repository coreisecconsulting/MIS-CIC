# Rencana Pemeriksaan Deploy Development Pertama

**Status:** pemasangan selesai 25 Desember 2026; **pemeriksaan manual (UAT) belum selesai**, hasil sejauh ini di Bagian 7 · **Diperbarui:** 26 Desember 2026

Dijalankan sesudah [STAGING_RUNBOOK](STAGING_RUNBOOK.md). Yang diperiksa hanya hal yang **tidak bisa dibuktikan di komputer pengembang**: login Google sungguhan, D1 dan Worker di Cloudflare, dan Excel. Aturan bisnis dan hak akses sudah diuji otomatis; di sini cukup contoh terpenting.

**Aturan data:** hanya data fiktif beralamat `@contoh.test`, dan akun Google penguji yang disetujui pemilik proyek. Impor data konsultan sungguhan dan pemakaian berkas ekspor untuk pekerjaan **tetap dilarang** sampai Bagian 5 dinyatakan lulus.

**Akun penguji:** tiga akun Google berbeda, terdaftar sebagai *test user*: Super Admin, QA, dan Konsultan. Satu akun Google lagi terdaftar sebagai *test user* tetapi sengaja tidak didaftarkan di aplikasi. Peran Operasional diuji dengan mengganti peran akun QA untuk sementara.

## 1. Pemasangan

| # | Langkah | Lulus bila |
|---|---|---|
| 1.1 | 🟨 Baca log GitHub Actions | Migration `0001`–`0009` berhasil, dan 8 pemeriksaan otomatis lulus, termasuk `X-Robots-Tag: noindex` |
| 1.2 | 🟨 Jalankan `pnpm smoke <alamat>` lagi 10 menit kemudian | 8 lulus |
| 1.3 | 🟦 Di **D1 → core-isec-dev → Console**: `SELECT (SELECT COUNT(*) FROM provinces) AS provinsi, (SELECT COUNT(*) FROM cities) AS kota` | 38 dan 514 |
| 1.4 | 🟩 Buka halaman depan dan halaman masuk di laptop dan HP | Rapi; hanya ada **Masuk dengan Google**, tanpa daftar "Akun contoh" |

**Domain** (sesudah tabel di atas):

| # | Langkah | Lulus bila |
|---|---|---|
| 1.5 | 🟩 Buka `http://dev.coreisecconsulting.my.id` | Pindah sendiri ke `https://`, tanpa peringatan sertifikat |
| 1.6 | 🟨 Buka alamat `workers.dev` milik aplikasi | Tidak menampilkan aplikasi |
| 1.7 | 🟩 Buka `https://coreisecconsulting.my.id` | Tidak menampilkan aplikasi development |

**Penjagaan klien** (migration `0007` dan `0009`), sesudah 1.3:

| # | Langkah | Lulus bila |
|---|---|---|
| 1.8 | 🟦 Console: `SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger'` | 23 sejak migration `0010`; 19 sebelumnya |
| 1.9 | 🟦 Console: `INSERT INTO crm_stages (id, key, label, client_status, sort_order) VALUES ('uji', 'uji', 'Uji', 'lost', 99)` | Ditolak dengan `crm_stage_is_fixed` |

## 2. Login dan hak akses

| # | Langkah | Lulus bila |
|---|---|---|
| 2.1 | Super Admin masuk | Masuk; menu Pengguna, Kategori, dan Riwayat Aktivitas ada |
| 2.2 | Masuk dengan akun Google yang menjadi *test user* tetapi tidak didaftarkan di aplikasi | Ditolak, dan penolakannya ada di Riwayat Aktivitas |
| 2.3 | Tambah pengguna QA, lalu masuk dengan akun itu | Menu Konsultan ada; Pengguna dan Kategori tidak ada |
| 2.4 | Super Admin mengganti peran QA menjadi Operasional; QA membuka halaman lain | Hak baru langsung berlaku tanpa masuk ulang |
| 2.5 | Masuk dengan akun yang sama di dua perangkat, lalu keluarkan salah satunya dari daftar perangkat | Perangkat itu diminta masuk lagi pada tindakan berikutnya |
| 2.6 | Super Admin menonaktifkan akun yang sedang masuk | Akun itu keluar pada tindakan berikutnya dan tidak bisa masuk lagi. Aktifkan kembali sesudahnya |

## 3. Data acuan dan konsultan

| # | Langkah | Lulus bila |
|---|---|---|
| 3.1 | Isi Kategori & Pilihan, persis: Asal kelas `AKBS`; Angkatan `Angkatan Uji 1`; Expertise `Keuangan Syariah`, `Pemasaran`, `SDM`; Bidang usaha `Perdagangan` | Tersimpan dan urutannya bisa diubah. Nama lain membuat berkas uji di Bagian 4 ditolak |
| 3.2 | Tambah satu konsultan fiktif | Kode `CIC-K-0001`; akunnya Nonaktif; provinsi dan kota tampil |
| 3.3 | Ubah, arsipkan, lalu pulihkan konsultan itu | Setiap perubahan ada di Riwayat Aktivitas, tanpa email atau WA |
| 3.4 | Buka konsultan itu sebagai QA | Email, WA, dan catatan tidak tampil |
| 3.5 | Tautkan akun penguji Konsultan, lalu masuk dengan akun itu | Hanya ada Profil Saya; ketersediaan bisa diubah; alamat `/app/konsultan` tidak menampilkan data |
| 3.6 | Di HP: masuk, cari konsultan, buka rinciannya, lalu ubah ketersediaan di Profil Saya | Tidak ada gulir mendatar; menu bawah dan tombol mudah ditekan |
| 3.7 | Saring Riwayat Aktivitas menurut kejadian dan tanggal | Hasilnya sesuai, jamnya WIB, tanpa email atau WA |

**Papan CRM** (perbaikan [TD-14 dan TD-15](../06-planning/TECHNICAL_DEBT.md)). Pakai klien fiktif baru di setiap langkah, dengan peran Operasional. Untuk memperlambat jaringan: Chrome, tekan F12, tab **Network**, lalu pilih profil lambat di daftar **No throttling**. Riwayat tahap ada di rincian klien.

**Langkah 3.9 dan 3.10 hanya sah pada deployment yang memuat perbaikannya.** Cocokkan versi di `/api/v1/health` dengan commit penggabungan `fix/crm-detail-refresh` atau yang lebih baru. Versi `fdd98fe` belum memuatnya, jadi hasil di versi itu tidak menutup TD-14 atau TD-15. Untuk **3.10**, versinya harus memuat penggabungan `fix/crm-pending-note`; versi `047d2fa` gagal di langkah itu.

| # | Langkah | Lulus bila |
|---|---|---|
| 3.8 | Tekan **Maju** di satu kartu dengan jaringan biasa | Kartu pindah satu tahap; riwayatnya bertambah tepat satu |
| 3.9 | **TD-14.** Jaringan lambat: tekan **Maju**, langsung buka Beranda, dan saat itu juga pilih **Offline**. Sambungkan lagi, lalu buka CRM. Ulangi 5 kali | Setiap kali hasilnya belum pasti: tepat satu pemberitahuan "Belum pasti tersimpan", dan peringatannya ada di kartu saat CRM dibuka. Tahap di papan sama dengan riwayatnya, dan riwayat bertambah paling banyak satu per percobaan |
| 3.10 | **TD-15.** Jaringan lambat: tekan **Maju**, buka Beranda, lalu kembali ke CRM sebelum ada pemberitahuan. Coba tekan Maju di kartu itu dan di kartu lain, lalu buka dan tutup rincian satu klien. Ulangi 5 kali **untuk setiap cara**: (a) tunggu "Selamat datang" tampil, baru kembali; (b) kembali secepatnya, sebelum Beranda tampil | Selama menunggu, paling lambat sekitar 1 detik sesudah menekan Maju: ada penjelasan di atas papan, dan semua tombol Maju nonaktif. Sesudah jawabannya datang: tombol aktif lagi, tahapnya sama dengan riwayat, dan riwayat bertambah tepat satu |
| 3.11 | **Rincian ditutup saat papan dibaca ulang.** Butuh alat yang bisa menahan jawaban: tekan **Maju**, buka rincian satu klien, buat jawaban **Maju** gagal, tahan pembacaan papan berikutnya, lalu tutup rinciannya | Tombol Maju tetap nonaktif sampai papan terbaru tampil. Langkah 3.10 tidak membuktikan ini |

Penguji diberi tahu: sesudah menekan Maju dan meninggalkan papan, periksa riwayat klien sebelum menekan Maju lagi.

## 4. Impor dan ekspor dengan data fiktif

Berkas uji dibuat di komputer pengembangan, tanpa menyentuh database mana pun:

```sh
node scripts/create-sample-consultants.mjs > konsultan-uji.csv
```

Isinya 210 konsultan fiktif: email `@contoh.test` dan nomor WA berawalan `+6200`, yang tidak dimiliki siapa pun. Data baru masuk ke database hanya lewat layar Impor, pada langkah 4.1. Satu baris berisi aktivitas `Mengajar;=1+1;x`. Berkasnya jangan di-commit. Di PowerShell 5, jalankan lewat Git Bash supaya hurufnya tidak rusak.

| # | Langkah | Lulus bila |
|---|---|---|
| 4.1 | Impor berkas itu | 210 masuk; semua akun Nonaktif |
| 4.2 | Impor berkas yang sama lagi | 210 "sudah ada"; tidak ada profil baru |
| 4.3 | Ekspor semuanya | Dua halaman, 211 atau 212 baris sesuai jumlah profil; Riwayat Aktivitas mencatat mulai dan halaman terakhir |
| 4.4 | Buka hasil ekspor di **Excel dengan pengaturan wilayah Indonesia**, dengan klik dua kali | Tidak ada sel berisi `2`; teksnya tampil sebagai `'=1+1`. Tidak ada peringatan rumus. Kolom boleh bergeser |
| 4.5 | Di buku kerja kosong: **Data → Dari Teks/CSV**, pilih berkasnya, pemisah **Koma** | Kolom rapi; huruf beraksen benar; tidak ada sel yang menjadi rumus |
| 4.6 | Impor lagi hasil ekspor yang belum disunting | 210 baris uji "sudah ada". Konsultan tanpa WA wajar ditolak, karena impor mewajibkan WA |

## 5. Pengukuran

**Tempat melihat 🟦:** CPU per permintaan ada di Cloudflare, **Workers & Pages → core-isec-dashboard-dev → Observability**, pada catatan setiap permintaan. Permintaan yang dihentikan tampil di **Metrics → Errors → Invocation Statuses** sebagai *Exceeded CPU Time Limits* ([dokumentasi](https://developers.cloudflare.com/workers/platform/limits/)). Baris dibaca dan ditulis ada di **D1 → core-isec-dev → Metrics**.

**Permintaan pertama** berarti permintaan pertama sesudah aplikasi baru dipasang atau sesudah lama tidak dipakai. Ambil sedikitnya 5 contoh. **Permintaan biasa** sedikitnya 20 contoh; langkah 4.1 sampai 4.3 sudah menghasilkannya.

| Yang diukur | Acuan lokal | Lulus bila |
|---|---|---|
| CPU membuka daftar konsultan dan `/me` | belum diukur | Tidak ada yang dihentikan; p95 di bawah 10 ms, sasaran 6 ms (NFR-02) |
| CPU memeriksa dan menyimpan 10 baris impor | 1–2 ms biasa; sekitar 12 ms permintaan pertama (Node, bukan Worker) | Sama |
| CPU ekspor 200 baris | belum diukur | Sama |
| D1 menyimpan 10 baris | 455 ditulis, 510 dibaca | Selisih wajar, di bawah dua kali lipat |
| D1 memeriksa 10 baris | 5 ditulis, 280 dibaca | Sama |
| D1 satu halaman ekspor | 3.200–4.500 dibaca (500 profil) | Sama |
| Waktu tunggu impor 210 baris | belum diukur | Selesai tanpa kegagalan jaringan |

Bagian 4 seluruhnya memakai sekitar 10.000 baris tulis, 10% kuota harian.

**Bila tidak lulus:** hanya permintaan pertama yang lewat batas → kecilkan `CONSULTANT_IMPORT_CHUNK`, atau ulangi otomatis. Permintaan biasa juga lewat → laporkan ke pemilik proyek; paket berbayar butuh persetujuan tertulis dan bukan pilihan bawaan.

## 6. Rollback

| # | Langkah | Lulus bila |
|---|---|---|
| 6.1 | 🟦 Sebelum deploy pertama, pastikan database kosong | Belum ada tabel |
| 6.2 | 🟦 Sesudah Bagian 4, buka **D1 → core-isec-dev → Time Travel** dan catat titik waktunya | Titik pemulihan tersedia. Jangan memulihkan tanpa persetujuan |
| 6.3 | 🟦 Saat ada versi kedua, kembalikan ke versi pertama lewat **Deployments → Rollback**, lalu kembali ke versi terbaru dengan cara yang sama | 8 pemeriksaan otomatis lulus sesudah keduanya |

**Langkah 6.2** memakai perintah `time-travel info` di [DEPLOYMENT_STRATEGY](DEPLOYMENT_STRATEGY.md#memulihkan-d1), bukan dashboard. Perintah itu hanya membaca. Rollback aplikasi tidak mengembalikan isi database.

## 7. Hasil

Diisi saat dijalankan. Selama belum lengkap, larangan di atas berlaku.

| Bagian | Tanggal | Penguji | Hasil |
|---|---|---|---|
| 1 sampai 3, termasuk 3.9 dan 3.10 | | | **Belum selesai**; rinciannya di bawah |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| Impor sungguhan diizinkan (butuh Bagian 4 dan 5, TD-05, TD-08) | | Pemilik proyek | |
| Berkas ekspor dipakai untuk pekerjaan (butuh 4.4 sampai 4.6, 5, TD-04) | | Pemilik proyek | |

### Hasil sejauh ini, 26 Desember 2026

Pemasangan: run CI [51785727118](https://github.com/coreisecconsulting/MIS-CIC/actions/runs/51785727118) percobaan ke-2, commit `fdd98fe`, versi Worker `e14eafac-f7df-4b6b-a5e1-aff315ac1487`, 25 Desember 2026 pukul 19.46 WIB. Kronologinya di [PROGRESS](../06-planning/PROGRESS.md).

**Teruji** (dibaca Claude dari log GitHub atau alamat publik, tanpa masuk ke aplikasi):

| # | Hasil | Bukti |
|---|---|---|
| 1.1, sebagian | Migration `0001`–`0009` berhasil di `core-isec-dev` | Log run; kesembilannya bertanda berhasil |
| 1.1, sebagian | Uji otomatis di dalam run **gagal**, sehingga run-nya tetap tercatat gagal | `fetch failed` di semua pemeriksaan, kurang dari satu detik sesudah alamatnya dibuat |
| 1.2 | 8 lulus | `pnpm smoke` dari komputer pengembangan, dua kali, 26 Desember 2026 sekitar pukul 00.31 dan 00.34 WIB |
| 1.4, sebagian | Tidak ada akun contoh; login Google aktif | `/auth/options` menjawab `"google":true,"localUsers":[]`. Tampilan di laptop dan HP belum dinilai |
| 1.5 | `http://` pindah ke `https://` (301); sertifikat sah | Permintaan langsung |
| 1.6 | Alamat `workers.dev` tidak menampilkan aplikasi | 404 |
| 1.7 | Alamat utama tidak menampilkan aplikasi development | Alamat itu tidak punya catatan DNS. Pada 26 Desember 2026 ia sempat dijawab Worker development bila diminta langsung ke jaringan Cloudflare; lihat A10 di [PRODUCTION_READINESS](PRODUCTION_READINESS.md) |
| - | Kedua secret Google terisi, dan pengalihan ke Google memakai alamat development | `/auth/google/start` mengarah ke Google dengan alamat kembali `dev.coreisecconsulting.my.id` |

**Menurut pemilik proyek** (tidak dilihat Claude):

| Hasil | Yang belum diketahui |
|---|---|
| Login Google berfungsi, 26 Desember 2026 | Akun dan peran yang dipakai, jadi 2.1 belum dicatat lulus |
| Database kosong sebelum pemasangan (6.1), 25 Desember 2026 | - |

**Belum teruji:**

- 1.3, 1.8, dan 1.9 (isi database lewat Console), dan tampilan pada 1.4.
- Bagian 2, 3, 4, dan 5 di versi `fdd98fe`. Hasil di versi `047d2fa` ada di bawah.
- 6.2 dan 6.3.

**Pemasangan ketiga**, 26 Desember 2026: run 51880018194 percobaan ke-2, commit `5008ff3`, 8 uji otomatis lulus. Di versi ini lulus: 3.10 (TD-15) 5 dari 5, 3.9 (TD-14) 1 dari 1, 2.6, isolasi dua akun di satu browser, dan impor satu baris. Hasil di bawah untuk versi sebelumnya. Yang masih tersisa dikerjakan lewat [Batch UAT M1](../06-planning/BATCH_UAT_M1.md).

**Pemasangan kedua**, 26 Desember 2026: run 51861599568 percobaan ke-2, commit `047d2fa`, 8 uji otomatis lulus, tanpa migration baru. Secret Google bertahan, dan login sesudahnya berhasil menurut pemilik proyek.

**Menurut laporan UAT Codex di versi `047d2fa`**, 26 Desember 2026, dengan data fiktif. Tidak diulang oleh Claude. UAT dihentikan sementara oleh pemilik proyek:

| Hasil | Yang diuji |
|---|---|
| Lulus | 2.1 sampai 2.5; 3.9 (TD-14) 5 dari 5; rincian yang ditutup saat papan dibaca ulang; perubahan izin; dua perpindahan bersamaan; impor 210 baris dan pengulangannya; ekspor dengan filter; mengubah, mengarsipkan, dan memulihkan konsultan |
| **Gagal** | 3.10 (TD-15) 5 dari 5, hanya penjelasannya; tombol tetap terkunci dan tidak ada perpindahan ganda. Diuji ulang sesudah perbaikannya terpasang |
| Sebagian | Isolasi dua akun di browser yang sama: penolakan di server lulus, pemeriksaan di layar belum. CPU impor: p95 7 ms dari 63 permintaan, di bawah 10 ms tetapi di atas sasaran 6 ms |
| Belum diuji | 2.6, Excel Indonesia, kuota harian seluruh akun, dan rollback |
