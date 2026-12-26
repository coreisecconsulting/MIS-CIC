# Batch UAT M1: CRM untuk Tim Pusat, dan UAT minimum EOR

**Status:** belum dijalankan · **Lingkungan:** development, data fiktif, sesudah satu pemasangan yang memuat semua tugas di bawah

Satu daftar untuk seluruh milestone M1, sekaligus UAT minimum [Early Operational Release](EARLY_OPERATIONAL_RELEASE.md). Pemasangannya butuh persetujuan pemilik proyek tersendiri. Dijalankan Codex; langkah yang butuh akun atau dashboard dikerjakan pemilik.

Status setiap tugas ada di [Sprint EOR-01](SPRINT_EOR_01.md).

## Sebelum mulai

- [ ] [Pemeriksaan sebelum memasang satu batch](../05-development/GIT_WORKFLOW.md#9-batch-uat-dan-pemasangan-development) lengkap. Migration baru sejak `0009`: `0010`, dengan pemeriksaannya sendiri di [Sprint EOR-01](SPRINT_EOR_01.md#akhir-sprint).
- [ ] `/api/v1/health` menyebut commit yang dipasang, dan smoke test lulus 8 dari 8.
- [ ] Commit itu memuat semua tugas di daftar ini. Hasil di commit lain tidak dihitung.

## P4-08A Jumlah kartu per kolom (PR #116)

**Acceptance criteria:** [PHASE_4_PLAN](PHASE_4_PLAN.md), P4-08A. **Risiko:** konkurensi dan hak akses. **Tinjauan independen:** Codex, GO pada `26452f0`, [hasilnya](https://github.com/coreisecconsulting/MIS-CIC/pull/116#issuecomment-8087539480). Tidak perlu verifikasi remote terpisah sebelum batch ini.

| # | Skenario (checklist Codex) | Lulus bila | Hasil |
|---|---|---|---|
| A1 | Ukuran awal 5, 10, dan 20; lalu **Muat lagi** sampai 50 di beberapa kolom | Setiap kolom bertambah sendiri, paling banyak 50 kartu biasa | |
| A2 | Kolom berisi lebih dari 50 klien | Jumlahnya sebenarnya; tautan setiap tahap membuka Data Klien dengan saringan tahap itu | |
| A3 | Klien dipindahkan orang lain di antara dua pemuatan | Tidak ada kartu yang hilang atau tampil dua kali | |
| A4 | Kartu lama dimajukan ke kolom yang ramai; lalu lebih dari 20 kartu tambahan | Kartu tetap ditemukan. Yang belum mendapat tempat kembali pada pembacaan sesudah ada tempat | |
| A5 | Regresi TD-14: langkah 3.9 di [rencana pemeriksaan](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md) | Sama dengan langkah 3.9, juga bila kartunya di luar batas kolom | |
| A6 | Regresi TD-15: langkah 3.10, kedua cara kembali | Sama dengan langkah 3.10; **Muat lagi** ikut terkunci | |
| A7 | Akun diganti atau izinnya dicabut selagi **Muat lagi** tertahan | Jawaban lama tidak tampil di akun atau izin yang baru | |

## TD-18 Perpindahan yang menunggu

**Acceptance criteria:** [EOR bagian 4](EARLY_OPERATIONAL_RELEASE.md#4-perbaikan-td-18). **Risiko:** hasil yang belum pasti disangka gagal, lalu diulang.

| # | Skenario | Lulus bila | Hasil |
|---|---|---|---|
| B1 | Offline, lalu tekan **Maju**; sambungkan lagi dan tunggu | Disebut belum dipindahkan; tidak ada yang terkirim sesudah tersambung, juga bila koneksinya pulih seketika; riwayat tidak bertambah | |
| B2 | Permintaan terkirim, tetapi jawabannya ditahan melewati batas waktu 30 detik | Disebut belum pasti; papan dibaca ulang; tidak ada pengiriman kedua; riwayat bertambah paling banyak satu | |
| B3 | **Maju** menunggu, lalu buka rincian klien | Formulir **Pindahkan** terkunci dengan penjelasan | |
| B4 | **Maju** menunggu, lalu halaman dimuat ulang | Di desktop, Chrome meminta konfirmasi | |
| B5 | Perpindahan pertama terkirim tanpa jawaban, lalu tombolnya ditekan lagi saat offline, di papan dan di rincian | Tetap disebut belum pasti sampai tahap terbaru terbaca; tidak disebut belum dipindahkan | |
| B6 | Dua tab memindahkan klien yang sama dari versi yang sama | Satu berhasil, satu ditolak; riwayat bertambah satu | |

## TD-08 dan penutupan impor/ekspor massal

**Acceptance criteria:** E3 dan E4 di [EOR bagian 3](EARLY_OPERATIONAL_RELEASE.md#3-acceptance-criteria). **Risiko:** fitur yang tertutup masih bisa dipanggil langsung.

| # | Skenario | Lulus bila | Hasil |
|---|---|---|---|
| C1 | JSON rusak dan kosong ke satu endpoint tulis setiap modul | 400, bukan 500; tidak ada data yang berubah | |
| C2 | Development: impor dan ekspor kecil | Tetap berjalan seperti sebelumnya | |
| C3 | Production, sesudah rilis: tombolnya tidak ada, dan kedua endpoint dipanggil langsung oleh Super Admin tanpa data | Ditolak server | |

## P4-09 Follow up

**Acceptance criteria:** [PHASE_4_PLAN](PHASE_4_PLAN.md#p4-09-follow-up--m), P4-09. **Risiko:** catatan terbaca peran yang tidak berhak, dan klien yang terlupa.

| # | Skenario | Lulus bila | Hasil |
|---|---|---|---|
| F1 | Buat follow up pertama; selesaikan sambil menjadwalkan yang berikutnya; lalu selesaikan itu tanpa jadwal | Semuanya ada di riwayat, dan pelakunya benar di Riwayat Aktivitas. Tanpa jadwal ditolak bila alasannya kosong; penandanya "Tanpa jadwal" | |
| F2 | Follow up yang jatuh tempo hari ini dan kemarin, dilihat sebelum dan sesudah pukul 00.00 WIB | Baru disebut terlambat mulai hari sesudah jatuh tempo, menurut WIB | |
| F3 | Dua pengguna menyelesaikan follow up yang sama | Satu berhasil, satu diberi tahu datanya sudah berubah; hanya satu jadwal berikutnya | |
| F4 | QA membuka rincian, papan, dan daftar, serta memanggil API-nya | Tidak ada isi, penanda, atau angka follow up | |
| F5 | Manajemen dan Konsultan | Manajemen melihat tanpa bisa mengubah; Konsultan ditolak | |
| F6 | Kartu yang dipertahankan, **Muat lagi**, dan papan berisi lebih dari 50 klien | Penandanya sama dengan di daftar; tidak ada kartu ganda | |
| F7 | Klien yang punya jadwal dipindahkan ke Tidak lanjut lalu dibuka lagi; klien lain diarsipkan lalu dipulihkan | Jadwalnya menjadi "Dihentikan" dan tidak dihitung. Sesudah dibuka, tidak aktif sampai pengguna menyimpan jadwal baru | |

## Data acuan konsultan

**Acuan:** di `047d2fa`, daftar Asal Kelas dan Angkatan kosong karena belum diisi, bukan karena kerusakan. Sesudah diisi, menambah, mengubah, menyaring, dan membuka ulang konsultan lulus. Yang diperiksa di sini hanya kesiapannya pada pemasangan ini. **Risiko:** konsultan tidak bisa ditambah.

| # | Skenario | Lulus bila | Hasil |
|---|---|---|---|
| M1 | Super Admin membuka **Kategori & Pilihan** | Asal Kelas, Angkatan, dan Expertise masing-masing punya minimal satu pilihan aktif | |
| M2 | Buka formulir tambah dan ubah konsultan | Semua pilihan aktif tampil dan bisa disimpan. Yang nonaktif tidak tampil, kecuali yang sudah dipakai profil itu, bertanda "(nonaktif)" | |

Bila M1 lulus tetapi pilihannya tidak tampil atau tidak bisa disimpan, **catat sebagai bug yang menahan EOR**. Muat ulang halamannya lebih dulu, karena daftar yang sudah terbuka bisa tertinggal sekitar 30 detik.

## UAT minimum EOR

**Risiko:** hak akses dan data pribadi. Yang sudah lulus di `5008ff3` dan kodenya tidak berubah tidak diulang; sebut buktinya di kolom Hasil.

| # | Skenario | Lulus bila | Hasil |
|---|---|---|---|
| D1 | Login setiap peran internal; akun tidak terdaftar dan akun nonaktif | Menu dan data sesuai perannya; yang tidak berhak ditolak dan tercatat | |
| D2 | Konsultan membuka alamat Klien dan CRM, dan memanggil API-nya | Halaman tertutup, API 403 | |
| D3 | Konsultan: tambah, ubah, arsip, pulihkan, dan Profil Saya | Tersimpan; kontak dan catatan hanya untuk yang berhak | |
| D4 | Klien: tambah, ubah, PIC, arsip, dan pulihkan | Tersimpan; QA dan Marketing tidak menerima kolom yang dibatasi | |
| D5 | Satu klien dari Lead sampai Akad oleh beberapa pengguna | Setiap langkah tercatat atas nama yang benar | |
| D6 | Alur D3 sampai D5 di 375 px, desktop, dan satu HP sungguhan | Tidak ada gulir mendatar halaman; semua tombol bisa ditekan | |
| D7 | Langkah lama yang belum terbukti: 1.9, 3.5, 3.6, dan 3.7 di [rencana pemeriksaan](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md) | Sesuai rencana itu | |
| D8 | CPU endpoint yang dipakai, dibaca pemilik di Observability | p95 di bawah 10 ms; tidak ada *Exceeded CPU Time Limits* | |
