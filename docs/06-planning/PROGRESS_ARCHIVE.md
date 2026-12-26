# Arsip Progress

**Histori sampai 26 Desember 2026.** Dipindahkan utuh dari PROGRESS.md; isinya tidak diperbarui lagi, jadi status, larangan, dan daftar sisa di sini bisa sudah usang. Keadaan sekarang ada di [PROGRESS](PROGRESS.md). Entri baru yang sudah selesai ditambahkan di awal bagian Catatan.

Diperbarui di akhir setiap sesi kerja. Catat hanya yang benar-benar sudah terjadi.

## Status saat ini

| Fase | Status |
|---|---|
| 0 — Discovery & Architecture Planning | Selesai, disetujui 22 Desember 2026 |
| 1 — Base Project & Engineering Foundation | Kerangka selesai dan lulus test di lokal. CI dan deploy development belum berjalan |
| 2 — Authentication, Authorization & Master Data | Sebagian: login, peran, pengguna, dan Kategori & Pilihan selesai di lokal |
| 2A — Prototype Analysis & UI Mapping | Selesai; digabung ke `development` dan `main` (PR #4). Pemeriksaan terhadap spesifikasi asli tertunda |
| 2B — UI Foundation | 2B.1 (PR #6), 2B.2 (PR #8), dan 2B.3 (PR #10) digabung. 2B.3A (PR #12) digabung. 2B.4A (PR #14) digabung. 2B.4B (landing page publik): implementasi selesai dan tampilannya disetujui pemilik proyek 23 Desember 2026; integrasi selesai setelah Pull Request digabung. 2B.5A (merek dashboard dan kualitas UI) selesai di branch `feature/ui-quality-branding`, menunggu tinjauan. 2B.5B dan 2B.5C ditunda, 2B.5D disederhanakan; berikutnya persiapan deploy development |
| 3 — Modul Konsultan | **Implementasi dan tinjauan selesai** (T1–T7, 24 Desember 2026). Belum dibuktikan berjalan di Cloudflare: pemakaian sungguhan, CPU, dan Excel menunggu deploy development. Foto profil ditunda sampai penyimpanan file (Phase 5) |
| 4 — Member, Klien, dan CRM | **P4-01, P4-02, dan P4-03 selesai di lokal** dan digabung; tinjauan terakhirnya GO (PR #77 dan #80). P4-04 digabung (PR #83 dan #87). P4-05 digabung (PR #91); tinjauannya GO. P4-06 digabung (PR #94); tinjauan akhirnya GO. P4-07 digabung (PR #95 dan #97); tinjauan akhirnya GO. P4-08 digabung (PR #98 dan #100); perbaikan terakhirnya di PR #101, verdict akhir GO dengan catatan yang tidak menahan. Terpasang di development 25 Desember 2026. Berikutnya: pemeriksaan manual di development, sebelum P4-09. Rencana: [PHASE_4_PLAN](PHASE_4_PLAN.md) |
| 5 sampai 11, dan R | Belum dimulai |

## Catatan

### 26 Desember 2026 — Rilis terbatas selesai diperiksa, dan P4-08A

- **Rilis production terbatas terpasang** (commit `7d0b29c`). Workflow pertamanya ditandai gagal karena smoke test berjalan sebelum alamatnya siap; pemasangannya berhasil, dan smoke test ulang 8 dari 8. Tidak dijalankan ulang.
- **Verifikasinya ditutup.** Dilaporkan pemilik: login Super Admin berhasil, akun yang tidak terdaftar ditolak dan tercatat, 38 provinsi, 514 kota, 19 trigger, satu pengguna, tanpa konsultan dan klien, dan kuota jauh dari batas. Hanya halaman depan dan dashboard kosong, sampai 25 Januari 2027. Penggunaan operasional tetap **NO-GO** sampai Phase R.
- **P4-08A (jumlah kartu per kolom)** dikerjakan di `feature/crm-column-pagination`: [rinciannya](PHASE_4_PLAN.md). Tinjauan independen Codex GO (PR #116); belum dipasang. UAT-nya, termasuk ulangan TD-14 dan TD-15, di [Batch UAT M1](BATCH_UAT_M1.md).
- P4-09 tetap ditahan, delegasi klien tetap di Phase 6, dan kedua sakelar pemasangan `false`.

### 26 Desember 2026 — Persiapan rilis terbatas

- **Pemasangan development kedua berhasil** (commit `047d2fa`, run 51861599568 percobaan ke-2). Secret Google bertahan; login sesudahnya berhasil menurut pemilik.
- **UAT oleh Codex di versi itu, belum selesai:** TD-14 lulus 5 dari 5; impor 210 baris, perubahan izin, dan perpindahan bersamaan lulus. **TD-15 gagal 5 dari 5**, hanya di bagian penjelasan. Daftar pilihan yang kosong ternyata pengaturan yang belum diisi. Sesi perangkat kedua lulus. Isolasi dua akun di satu browser baru sebagian; 2.6, Excel Indonesia, kuota harian, dan rollback belum. Rinciannya di [rencana pemeriksaan bagian 7](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md#7-hasil).
- **Tiga Pull Request terpisah disiapkan atas persetujuan pemilik proyek:**
  - **A, `fix/soft-launch`:** halaman depan tidak lagi menawarkan pendaftaran atau konsultasi, production bertanda `noindex`, [pengaturan awal data acuan](../04-infrastructure/MASTER_DATA_SETUP.md), dan draf pengecualian yang dilengkapi (tetap **belum berlaku**).
  - **B, `fix/request-body-limit` (#112):** batas 192 KB untuk semua endpoint tulis (TD-05). Digabung, lalu ditinjau Codex dengan hasil GO.
  - **C, `fix/crm-pending-note` (#111):** penjelasan tombol Maju yang terkunci (TD-15). **Sudah digabung**, belum terpasang; satu perbaikan test menyusul di #113.
- Tinjauan independennya diserahkan ke Codex: [catatan peninjau](../03-security/REVIEW_HANDOVER_SOFT_LAUNCH.md).
- Production tetap **NO-GO**, P4-09 tetap ditahan, dan kedua sakelar pemasangan `false`.

### 26 Desember 2026 — Temuan tinjauan PR #108

- Tinjauan dengan konteks baru atas PR #108 menjawab **GO untuk development** dengan satu temuan sedang dan tiga ringan. Peninjaunya Claude yang dijalankan sesi penulisnya; bukan persetujuan eksternal. PR #108 dan #109 sudah digabung sebelum tinjauannya selesai, tanpa pemasangan.
- **M1, diperbaiki:** menutup rincian klien selagi papan dibaca ulang membuat Maju aktif sebelum papan terbaru tampil, dengan pesan yang keliru menyarankan mencoba lagi. Server tetap menolak permintaan keduanya. Kini penutupan rincian tidak membatalkan pembacaan itu.
- **L1, diperbaiki:** sesudah **Sudah diperiksa** ditekan, fokus pindah ke peringatan berikutnya, atau ke papan.
- **L2 dan L3, dokumen:** TD-18 kini menyebut penerimaannya hanya sementara untuk staging terkendali, dan memuat dua risiko lama yang belum tercatat.
- **Alamat utama sempat dilayani Worker development** bila diminta langsung ke jaringan Cloudflare; tidak terlihat publik, karena alamatnya tidak punya catatan DNS. Pada pemeriksaan berikutnya hari itu sudah tidak terjadi. Menunggu konfirmasi pemilik akun sebelum production (A10 di [PRODUCTION_READINESS](../04-infrastructure/PRODUCTION_READINESS.md)).
- [Draf pengecualian](../04-infrastructure/LIMITED_PRODUCTION_EXCEPTION.md) untuk rilis production terbatas ditulis. **Belum berlaku.**

### 26 Desember 2026 — Stabilisasi P4-08: TD-14 dan TD-15

- CI `development` gagal satu kali (run 51825052615, commit `5ee16fd`) pada test "gagal sesudah meninggalkan papan". Itu **cacat aplikasi**, bukan test yang rapuh: penanda "layar masih terbuka" baru berubah sesudah layar berikutnya tampil, dan jawaban yang datang di sela itu ditaruh di layar yang sudah hilang. Dengan penjadwal React ditunda 3 ms, test yang sama gagal setiap kali.
- **Langkah 1:** `useIsOpen` kini berubah bersamaan dengan hilangnya layar. Kelima pemakainya diuji.
- **Langkah 2:** catatan tombol Maju dipindahkan dari halaman CRM ke `board-moves.ts`, supaya umurnya sama dengan penulisannya. Rinciannya di [PHASE_4_PLAN](PHASE_4_PLAN.md), P4-08.
- Ikut diperbaiki: dua klik di saat yang sama dulu mengirim dua permintaan (server menolak yang kedua), dan papan yang mulai dibaca sebelum jawabannya datang tidak lagi dipakai sebagai keadaan terbaru.
- Satu test lain ("pesan berhasil tidak muncul lagi saat rinciannya dibuka ulang") juga gagal bila penjadwal ditunda. Penyebabnya di test: teksnya sudah ada di halaman sesaat sebelum dialognya dibuka. Test itu kini menunggu tombolnya; pemeriksaannya tidak berubah.
- **Diuji:** 16 dari 20 skenario CRM pertama gagal di kode lama bila dijalankan sendirian; 4 lainnya menjaga perilaku yang memang sudah benar. 24 perusakan yang disengaja pada kode baru semuanya tertangkap. Di Chrome dengan Worker dan D1 lokal terpisah: lulus di 1280 dan 375 px, setiap perpindahan tercatat tepat satu kali.
- Tanpa perubahan API, database, izin, atau dependency. **TD-14 dan TD-15 belum ditutup**: menunggu UAT 3.9 dan 3.10 di deployment yang memuat perbaikan ini. Batas yang tersisa dicatat sebagai TD-18.

### 26 Desember 2026 — Hasil deploy development dan persiapan production

- **Development terpasang** 25 Desember 2026 pukul 19.46 WIB, commit `fdd98fe`. Migration `0001`–`0009` dan Worker berhasil. Tiga hal tidak berjalan sesuai rencana:
  1. Deploy pertama **terlewat**, karena PR #104 digabung sebelum `DEPLOY_STAGING` menyala. Pemilik menjalankan ulang run yang sama sesudah sakelarnya menyala.
  2. Uji otomatisnya **gagal** karena berjalan sebelum alamatnya siap, jadi run-nya tetap tercatat gagal.
  3. Alamatnya sempat menampilkan "Hello world" dari Worker lain. Gejalanya cocok dengan *route* yang memuat `*`: alamat karangan pun menjawab sama. Kini sudah tidak terjadi; tindakan pemilik di Cloudflare tidak tercatat di sini.
- **Teruji 26 Desember 2026:** 8 uji otomatis lulus, HTTPS, dan pemisahan alamat. **Menurut pemilik:** login Google berfungsi. **Belum:** pemeriksaan manual, termasuk TD-14 dan TD-15 yang tetap terbuka. Rinciannya di [rencana pemeriksaan bagian 7](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md#7-hasil).
- TD-10 selesai: semua GitHub Actions dikunci ke commit penuh, dari versi yang sama dengan yang sudah dipakai CI. Test menolak tag. TD-16 (token berizin sesedikit mungkin) dicatat sebagai tugas sebelum production.
- [PRODUCTION_READINESS](../04-infrastructure/PRODUCTION_READINESS.md) dan [PRODUCTION_RUNBOOK](../04-infrastructure/PRODUCTION_RUNBOOK.md) ditulis. **Keputusan production: NO-GO.** Kebijakan Phase R tidak berubah dan tidak ada pengecualian. Belum ada yang dipasang di production.

### 25 Desember 2026 — Persiapan deploy staging pertama

- P4-08 digabung ke `development` (PR #101 dan #103). `main` memuat kodenya (PR #102), tetapi belum catatan penerimaannya; itu ikut pada penggabungan `development` ke `main` berikutnya.
- STAGING_RUNBOOK diperbaiki: sakelar baru dimatikan sesudah job deploy berjalan, dan dinyalakan lagi sebelum job diulang. Urutan lamanya bisa membuat job terlewat.
- **Belum ada yang dipasang.** Menunggu pemeriksaan pemilik akun di Cloudflare dan aba-aba tertulis.

### 25 Desember 2026 — Pemisahan staging dan production

- `wrangler.jsonc` memuat lingkungan production tersendiri. Workflow **Rilis production** hanya bisa dijalankan dengan tangan, dari `main`, untuk commit yang CI-nya lulus. Pemilik proyek memutuskan tidak memakai *Required reviewers*, karena pengembangnya satu orang; izin rilisnya bukan persetujuan independen. Test di CI menolak lingkungan yang tertukar.
- Urutan pemasangan pertama ada di [STAGING_RUNBOOK](../04-infrastructure/STAGING_RUNBOOK.md). **Belum ada yang dipasang.** Domain sudah dikenal publik sejak 25 Desember 2026. ID kedua database sudah diisi dan dikunci, dan pengaturan GitHub sudah diperiksa.
- ID development yang sempat terpasang ternyata milik `cic_database` dari aplikasi lama. ID itu dicabut sebelum ada pemasangan, dan kini ditolak otomatis di kedua lingkungan.

### 24 Desember 2026 — Integritas klien (tinjauan P4-03)

- Tinjauan P4-03 menjawab NO-GO: aturan di aplikasi benar, tetapi penjagaan databasenya bisa dilewati lewat `OR REPLACE`, `rowid`, dan membuka klien langsung dari Tidak lanjut ke pendampingan. Belum ada endpoint atau data klien yang terdampak.
- Migration `0009` menambah sepuluh trigger tanpa menyentuh tabel atau data. Lima temuan dan tujuh jalan sejenis kini ditolak dan menjadi test tetap; semua perpindahan yang diizinkan rencana tetap bisa.
- Dicoba dari nol dan di atas salinan data Phase 3 dan P4-03: data lama tidak berubah. Cadangan bisa dipulihkan utuh. Belum pernah dijalankan di D1 jarak jauh.
- **Tinjauan ulang menjawab GO** ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/80)), sesudah PR-nya digabung. Peninjaunya Claude dengan konteks baru yang dijalankan sesi penulisnya; bukan persetujuan eksternal.

### 24 Desember 2026 — Riwayat tab per akun (tinjauan PR #74)

- Tinjauan PR #74 terputus karena laptop mati, sesudah PR-nya digabung. Bukti yang tersisa: bila akun lama mengeklik dua tujuan berturut-turut dengan cepat, tombol Kembali bisa membuka tujuan pertamanya di layar akun baru. Data tetap dibaca ulang dengan hak akses akun baru.
- Diperbaiki di `fix/history-ownership`: pemilik alamat dicatat di router, bukan saat layarnya digambar. "Langsung ke isi" kini hanya memindahkan fokus, sehingga tidak lagi menghapus filter. Tanpa migration, izin, atau dependency baru.

### 24 Desember 2026 — Perpindahan halaman akun lama (tinjauan PR #71)

- Tinjauan PR #71 menjawab NO-GO ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/71#issuecomment-8018267789)): halaman yang sedang dituju akun lama masih bisa terbuka di layar akun baru. Diperbaiki di `fix/account-switch-navigation`, tanpa migration, izin, atau dependency baru.
- Tombol Kembali tidak lagi membuka pilihan atau pencarian akun lama selama tabnya belum dimuat ulang penuh. Batas sisanya diterima pemilik proyek. *(Belum sepenuhnya benar; lihat catatan di atas.)*

### 24 Desember 2026 — Sisa tampilan akun lama (tinjauan PR #67)

- Tinjauan PR #67 menjawab NO-GO ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/67#issuecomment-8016445098)): penulisannya aman, tetapi pesan dan dialog akun lama masih bisa terlihat sesudah akun berganti.
- Kini seluruh dashboard dibuat ulang saat akun berganti, toast terikat pada akunnya, dan semua penulisan memakai penjagaan yang sama tanpa pengecualian (TD-02 dan TD-11 selesai). Tanpa migration, izin, atau dependency baru.

### 24 Desember 2026 — Izin catatan klien

- `clients.notes.read` dan `clients.notes.manage`, terpisah dari kontak pemilik (keputusan pemilik proyek). Super Admin, Operasional, dan Marketing membaca dan menulis; Manajemen hanya membaca; QA dan Konsultan tidak.
- Migration `0008`, tanpa mengubah `0007`. Menulis alasan pindah tahap kini butuh izin catatan **dan** izin memindahkannya.

### 25 Desember 2026 — P4-08 perbaikan terakhir

- PR #100 digabung sebelum tujuh perbaikan terakhirnya masuk, dan PR #99 membawa papan yang belum diperbaiki ke `main`. Ketujuhnya dipulihkan dari commit `96bace4` ke branch `fix/board-late-save-warning`. Belum ada yang dipasang, jadi tidak ada pengguna yang terdampak.
- Tinjauan konteks baru atas ketujuhnya menjawab **NO-GO**: sesudah meninggalkan papan, pesan bentrok masih menyuruh mengulang, padahal perpindahan pertamanya bisa sudah tersimpan. Temuan itu dan tiga temuan ringan sudah diperbaiki, masing-masing dengan test yang gagal di kode lama. Tinjauan silang oleh Gemini atas commit `d43c386` tidak menemukan yang menahan, menurut pemilik proyek; laporannya tidak tersimpan di repository.
- Pemilik proyek menerima tiga catatan tanpa perubahan kode: penjaga sesi yang rangkap tetap dipakai, batas akhir minggu menjadi utang untuk impor kelak (P4-15), dan peringatan yang belum tampil saat kembali ke papan sebelum jawabannya datang. Tidak ada *idempotency key*.
- **Dicoba di Chrome** dengan Worker dan D1 lokal sungguhan, data fiktif, dan jawaban yang sengaja diputus sesudah server menyimpan. Setiap perpindahan tercatat tepat satu kali, termasuk saat dua kartu, dua pengguna, dan klik ganda; tidak ada pesan yang menyuruh mengulang perpindahan yang sudah tersimpan. Lebar 375 px diperiksa untuk satu keadaan.
- Percobaan itu menemukan satu celah ringan: pesan yang tiba tepat saat papan ditutup hilang tanpa pemberitahuan. Rinciannya di PHASE_4_PLAN, P4-08, dan TD-14.
- **Verdict akhir: GO dengan catatan yang tidak menahan**, diterima pemilik proyek untuk P4-08 dan deploy staging terkendali. Dua batas dicatat sebagai TD-14 dan TD-15, diuji di staging, dan diputuskan lagi sebelum production.

  | Uji Chrome, kode di commit `d43c386` | Hasil |
  |---|---|
  | Tersimpan, jawabannya hilang (lebar 1280 dan 375 px) | Tahap sekarang disebut, tanpa ajakan mengulang |
  | Tersimpan belakangan, lalu kartu lain dimajukan | Peringatan bertahan dan mengikuti papan |
  | Papan ditinggalkan, lalu jawabannya hilang | Disuruh memeriksa dulu |
  | Kembali ke papan sebelum jawabannya datang | Tahap benar, belum ada peringatan, Maju aktif (TD-15) |
  | Tersimpan belakangan, ditekan lagi, lalu pergi | Server menolak (409); disuruh memeriksa dulu |
  | Rincian klien dibuka lalu ditutup | Peringatan bertahan dan diperbarui |
  | Klik ganda, dan perpindahan oleh pengguna lain | Tidak ada perpindahan ganda |
  | Jawabannya hilang tepat saat papan ditutup | Tidak ada pemberitahuan (TD-14), tiga dari tiga percobaan |

  Skrip dan tangkapan layarnya hanya ada di komputer pengembangan, `D:\company\cic-p408-browser`.
- "Klien baru minggu ini" diputuskan pemilik proyek (Q-42). Hitungan yang ada sudah sesuai; test untuk klien yang pindah tahap dan dipulihkan ditambahkan.
- Tanpa migration, izin, atau dependency baru.

### 25 Desember 2026 — P4-08 papan CRM

- Halaman **CRM**: tujuh kolom, paling banyak 50 kartu per kolom dengan jumlah sebenarnya, tombol **Maju**, dan dua angka utama. Dua angka soal follow up menunggu P4-09.
- Tujuan tombol Maju dihitung server dengan aturan yang sama dengan P4-07. Layar tidak mengenal aturannya, dan tidak ada tarik-lepas.
- Empat catatan ringan dari tinjauan akhir P4-07 ikut diselesaikan.
- Tanpa migration, izin, atau dependency baru. Dicoba di Chrome dengan lima peran, di lebar 1280 dan 375 px, termasuk memajukan klien lewat papan ketik.

### 25 Desember 2026 — P4-07 tinjauan akhir

- Tinjauan pertama PR #95 menjawab **NO-GO** karena satu temuan sedang di layar: pesan penolakan hilang bila tidak ada lagi tujuan yang boleh. Sisi server tidak punya celah. PR itu sudah digabung lebih dulu, jadi perbaikannya di PR #97.
- Tinjauan ulang menjawab **GO**. Isi `development` sesudah digabung sama persis dengan yang ditinjau, dan CI-nya hijau. Tinjauannya dari alat yang sama, bukan persetujuan independen.

### 25 Desember 2026 — P4-07 pindah tahap

- Super Admin, Operasional, dan Marketing memindahkan tahap klien dari rinciannya, menurut aturan 2A. Layar hanya menampilkan tujuan yang diizinkan server. Riwayatnya terlihat semua Tim Pusat; QA tanpa alasan.
- Versi, riwayat, dan audit tersimpan dalam satu batch. Tahap di data klien hanya diturunkan dari riwayat, oleh trigger yang sudah ada.
- Halaman **Tahap Klien** untuk Super Admin: nama tahap, letaknya di kolom papan, serta nama dan urutan kolom.
- Kedua bagian rencana dikerjakan dalam satu Pull Request, supaya berkas yang sama tidak bertabrakan.
- Tiga catatan ringan dari tinjauan akhir P4-06 ikut diselesaikan, termasuk pesan saat belum pasti tersimpan.
- Tanpa migration, izin, atau dependency baru. Dicoba di Chrome dengan empat peran, di lebar 1280 dan 375 px.

### 25 Desember 2026 — P4-06 ubah, arsip, dan pulihkan klien

- Super Admin, Operasional, dan Marketing bisa mengubah klien sesuai isian yang boleh diubahnya, termasuk PIC. Hanya kolom yang berubah yang ditulis, jadi data yang tidak terlihat oleh pengubahnya tidak tersentuh.
- Bila orang lain sudah mengubah klien yang sama, penyimpanan ditolak dan isiannya tetap di layar.
- Super Admin dan Operasional bisa mengarsipkan dan memulihkan. Tahap dan riwayatnya tidak berubah. Tidak ada penghapusan permanen.
- Catatan rendah dari tinjauan P4-05 ikut diselesaikan. `usePrivateRead` memulihkan akun yang berganti paling banyak satu kali, dan pemeriksa isian bersama menolak isi yang bukan JSON di semua endpoint.
- Tanpa migration, izin, atau dependency baru. Dicoba di Chrome dengan lima peran, di lebar 1280 dan 375 px.

### 25 Desember 2026 — P4-05 daftar klien

- Halaman **Data Klien** kini berisi daftar dengan pencarian, delapan saringan, lima urutan, halaman, dan jumlah per tahap. Menu **Klien** muncul untuk Tim Pusat; link sementara di Beranda dihapus.
- Kata pencarian tidak pernah ada di alamat, dan hilang saat akun berganti. QA tidak bisa menebak kontak lewat pencarian, saringan, urutan, maupun jumlah.
- Tanpa migration, izin, atau dependency baru. `usePrivateRead` di `session/` bertambah penanda pengguna untuk pembacaan lewat POST. Impor dan ekspor klien tetap ditunda.
- Dicoba di Chrome dengan 60 klien contoh, sebagai Operasional, QA, dan konsultan, di lebar 1280 dan 375 px.

### 25 Desember 2026 — P4-04 tambah dan rincian klien

- Super Admin, Operasional, dan Marketing bisa menambah klien dengan tiga isian wajib, lalu melihat rinciannya. Manajemen dan QA hanya melihat; konsultan ditolak. Setiap peran hanya menerima kelompok data yang boleh dilihatnya.
- Tinjauan konteks baru (alat yang sama, bukan persetujuan independen) menemukan satu celah izin ringan: `GET /clients/form-options` memberi nama Tim Pusat kepada pemegang izin yang tidak lengkap. Tidak ada peran sekarang yang bisa memakainya. Celah itu dan empat perilaku formulir sudah diperbaiki beserta test-nya.
- Tanpa migration, izin, atau dependency baru. Dicoba di Chrome dengan enam peran contoh, di lebar 1280 dan 375 px.
- Daftar pasangan label dan nilai di kartu konsultan kini memakai komponen bersama `DescriptionList`, dan pilihan wilayah pindah ke `lib/regions.ts`, karena dipakai dua fitur.

### 24 Desember 2026 — P4-03 fondasi klien

- Migration `0007`: tahap dan kolom papan, klien, riwayat tahap, follow up, sumber, sembilan kelompok pilihan, dan izin klien. Aturan tahap dan kelompok data ada di modul `clients`. Belum ada endpoint atau layar klien.
- Riwayat tahap tidak bisa diubah, dan Akad tidak bisa dilewati, juga bila aturan di aplikasi dilewati. Semua 121 pasangan tahap diuji.
- Dicoba dari nol dan di atas salinan data Phase 3 lokal: data lama tidak berubah. Belum pernah dijalankan di D1 jarak jauh.

### 24 Desember 2026 — P4-02 papan dan kartu angka

- `KanbanBoard` yang tertinggal di `feature/kanban-board` dilanjutkan, ditambah `StatCard`. Belum dipakai layar mana pun; pemakai pertamanya P4-08. Tanpa API, database, izin, atau dependency baru.
- Dicoba di Chrome pada 320, 375, 860, dan 1280 px. Dua masalah yang tidak terlihat di test otomatis diperbaiki: halaman ikut melebar, dan fokus papan ketik hilang saat kartu pindah kolom.
- Salinan asli di folder `D:\company\CIC-ui-structure` tidak diubah. Sesudah PR ini digabung, salinan itu tidak diperlukan lagi.

### 24 Desember 2026 — Domain development

- Alamat development menjadi `https://dev.coreisecconsulting.my.id`, diatur lewat `wrangler.jsonc`; `workers.dev` dimatikan. Menunggu zona aktif di registrar. Belum ada yang dipasang.
- Skrip data uji `scripts/create-sample-consultants.mjs` dan rencana UAT dengan data fiktif sudah siap.

### 24 Desember 2026 — Phase 3 ditutup, persiapan deploy development

- **Tinjauan diterima** pemilik proyek sebagai gerbang untuk rilis development yang terkendali: [PR #53](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848) (`a13b579`) dan [PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) (`ef00bf7`), keduanya GO tanpa penahan keamanan. Peninjaunya Claude dengan konteks baru yang dijalankan dari sesi penulisnya. **Ini bukan persetujuan keamanan eksternal dan bukan persetujuan production.**
- Kedua tinjauan selesai **sesudah** PR digabung dan sesudah `development` masuk ke `main` (PR #55). `development` (`a38f0f8`) dan `main` (`6d23ade`) berisi kode yang sama.
- Tiga temuan baru yang tidak menahan dicatat sebagai TD-04, TD-08, dan TD-09. Jaminan catatan "halaman terakhir terkirim" dikoreksi: urut selain kode, profil bisa terlewat bila datanya berubah selama ekspor.
- Langkah yang tersisa ada di [DEPLOYMENT_CHECKLIST](../04-infrastructure/DEPLOYMENT_CHECKLIST.md), dan pemeriksaan sesudah deploy di [DEVELOPMENT_VERIFICATION_PLAN](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md).
- **Masih dilarang:** impor data konsultan sungguhan dan memakai berkas ekspor untuk pekerjaan, sampai pemeriksaan itu lulus.

### 23 Desember 2026 — Perbaikan lima temuan impor (T7)

- Tinjauan PR #51 menjawab NO-GO. PR itu, dan T6 (PR #50), sudah ada di `main` lewat PR #52 tanpa tinjauan tercatat. **Jangan deploy** dari `main` atau `development`.
- Diperbaiki di `fix/consultant-import-integrity`: berkas yang salah tidak lagi bisa tersimpan, ukuran permintaan dibatasi, CPU diturunkan dan potongan menjadi 10 baris, konsultan terarsip disebutkan, dan pemeriksaan kontak tercatat. Rinciannya di [REVIEW_HANDOVER_T7](../03-security/REVIEW_HANDOVER_T7.md).
- **Phase 4 dijeda.** `KanbanBoard` (komponen, test, `index.ts`) dan satu baris `COMPONENT_INVENTORY.md` belum di-commit di branch lokal `feature/kanban-board`, folder `D:\company\CIC-ui-structure`. Jangan dibersihkan.

### 23 Desember 2026 — T7 impor konsultan

- Tim Pusat bisa mengimpor konsultan dari CSV: periksa dulu, lalu simpan per 20 baris. Setiap baris membuat akun nonaktif, peran, profil, kode, dan audit; satu potongan tersimpan semua atau tidak sama sekali.
- Mengirim berkas yang sama lagi dilaporkan "sudah ada". Akun lain tidak pernah ditautkan, dan profil lama tidak pernah ditimpa.
- Tanpa migration, izin, atau dependency baru. **Tulis massal wajib ditinjau pihak independen** sebelum deploy.
- Perbaikan T6 (PR #50) sudah digabung, tetapi tinjauan independennya belum ada. Penahan deploy tetap berlaku.

### 23 Desember 2026 — T7 fondasi impor CSV (pembacaan dan pemeriksaan)

- Codex kehabisan kuota; Claude menjadi satu-satunya pelaksana sampai ada pemberitahuan.
- Parser CSV tanpa library dan pemeriksaan per baris di browser: judul kolom, kolom wajib, normalisasi, duplikat email dan WA di dalam berkas, rumus, dan kesalahan khas spreadsheet. Hasilnya terstruktur per baris dan kolom, tanpa memuat isi sel.
- **Belum ada** layar, endpoint, pembuatan akun, atau penulisan ke database. Itu menunggu temuan T6 diperbaiki dan disetujui.
- Kode pilihan, wilayah, dan email atau WA yang sudah dipakai akun lain belum diperiksa di sini; itu tugas server.
- **Penahan deploy:** T6 (PR #47) digabung ke `development` dan `main` dua menit sebelum hasil tinjauannya tercatat, dan hasilnya **NO-GO** ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/47#issuecomment-7999003590)). Tiga temuan sedang: perlindungan formula rusak karena galat encoding, tiket audit bisa dipakai ulang, dan audit tidak mencatat filter serta jumlah baris.

### 23 Desember 2026 — T5 profil sendiri dan ketersediaan

> **Penahan keamanan selesai di `development`.** Tinjauan PR #40 menjawab NO-GO karena isian di layar bisa bertahan setelah penolakan. Codex memperbaikinya di PR #43, dengan tinjauan independen **GO** ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822)). Dua catatan ringannya ada di [TECHNICAL_DEBT](TECHNICAL_DEBT.md). **`main` belum memuat PR #43**, karena PR #42 digabung dari commit sebelumnya. Deploy tetap menunggu syarat di [DEPLOYMENT_CHECKLIST](../04-infrastructure/DEPLOYMENT_CHECKLIST.md).

- Dibuat dari `development` (`29eaf43`), yang sudah memuat PR #40. Tanpa migration, izin, peran, atau dependency baru.
- Halaman **Profil Saya** (`/app/profil`) dan sakelar **Bersedia** di header, untuk peran Konsultan. Data sendiri dibaca sekali untuk keduanya.
- `GET` dan `PATCH /me/consultant-profile` serta `PUT .../availability`. Pemilik selalu dari sesi, dan aturan penyimpanannya memakai use case T4 yang sama (`application/apply-update.ts`).
- `/me` mengirim cakupan izin (disetujui pemilik proyek). Menu Konsultan tidak lagi tampil untuk peran Konsultan.
- Pembuangan isian saat pengguna berganti memakai pemulihan bersama dari PR #43 (`useConsultantWrite`). Penanganan lokal T5 yang sementara dihapus di branch `fix/consultant-recovery-cleanup`, sesudah PR #44.
- Ditunda: foto (Phase 5), rekap imbalan (Phase 10), dan apa pun tentang publikasi landing (Q-04).
- **Peran gabungan (keputusan pemilik proyek):** pengelola yang juga Konsultan mendapat Database Konsultan dan Profil Saya. `/me` mengirim `ownPermissions` untuk menampilkannya; otorisasi server tidak berubah. Diuji untuk konsultan saja, pengelola saja, gabungan, dan member, serta dicoba di browser.

### 23 Desember 2026 — Perbaikan ekspor putaran kedua (T6)

- Tinjauan PR #50 menjawab NO-GO dengan empat temuan. Diperbaiki di `fix/consultant-export-security-round2`: rumus sesudah titik koma, pencarian yang bisa diganti di tengah ekspor, posisi halaman yang bisa dikarang, dan teks bebas di catatan audit. Rinciannya di [REVIEW_HANDOVER_T6](../03-security/REVIEW_HANDOVER_T6.md).
- Tanpa migration, izin, atau dependency baru. Menunggu tinjauan dari sesi baru; penahan deploy tetap berlaku.

### 23 Desember 2026 — Perbaikan keamanan ekspor konsultan (T6)

> **Penahan deploy tetap ada.** PR #47 digabung sebelum tinjauannya tercatat, dan hasilnya NO-GO ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/47#issuecomment-7999003590)). Perbaikan di branch `fix/consultant-export-security` ditulis oleh peninjaunya sendiri, jadi butuh tinjauan independen dari pihak lain.

- **Formula:** karakter lebar penuh di kode dan test rusak menjadi `?` karena encoding. Kini ditulis sebagai nomor Unicode, dan 13 test gagal pada kode lama.
- **Audit bisa dihindari:** satu catatan lama bisa dipakai mengambil data lain. Kini setiap ekspor terikat pada satu konteks lewat sidik di catatan auditnya.
- **Isi audit:** filter, urutan, hak kontak, dan jumlah profil yang cocok kini tercatat, dengan pembedaan antara dimulai dan halaman terakhir terkirim.
- Tanpa migration, izin, atau dependency baru. Dicoba di Chrome dengan 210 profil fiktif (dua halaman) di 1280 dan 375 px.

### 23 Desember 2026 — T4 ubah, arsip, dan pulihkan konsultan

> **Penahan deploy:** tinjauan ulang PR #38 menjawab **NO-GO** ([PR #38](https://github.com/coreisecconsulting/MIS-CIC/pull/38)): penulisan belum terikat pada pengguna yang membuka formulirnya. Perbaikannya ada di T4 (di bawah) dan menunggu tinjauan independen.

- `PATCH /consultants/{id}`, `POST /consultants/{id}/archive`, dan `/restore`, semuanya dengan versi dan atomik beserta auditnya. Audit hanya mencatat nama kolom yang berubah. Tanpa migration, izin, atau dependency baru.
- Pilihan nonaktif yang sudah dipakai boleh tetap. Profil terarsip menolak perubahan dan ketersediaan. Arsip dan pulihkan tidak menyentuh akun masuk.
- Layar: Ubah, Arsipkan, Pulihkan, dan ketersediaan di panel rincian. Formulir T2 dipakai ulang dan hanya mengirim kolom yang diubah, sehingga nama yang baru diganti di menu Pengguna tidak tertimpa.
- **Perbaikan keamanan dari tinjauan PR #38:** semua penulisan konsultan, termasuk buat dan tautkan, membawa `X-Expected-Actor` yang diperiksa server di request yang sama. Ini menggantikan pemeriksaan `/me` terpisah.
- Belum ada: mengubah pilihan landing dari layar (Q-04 dan Phase 9; API-nya sudah mendukung).

### 23 Desember 2026 — Perbaikan pemilih akun (tinjauan ulang PR #34)

Tinjauan ulang independen menjawab **NO-GO** pada `b0fe479` ([komentar](https://github.com/coreisecconsulting/MIS-CIC/pull/34#issuecomment-7984638526)). Branch `fix/consultant-account-picker-security`, tanpa migration, izin, atau dependency baru. **Deploy tetap ditahan** sampai perbaikan ini ditinjau dan dijawab GO.

- **HIGH, pilihan akun bertahan saat pengguna berganti: diperbaiki.** Formulir dikosongkan saat pengguna atau izin berganti, juga bila izinnya sama. Pergantian di tab lain diketahui lewat satu pemeriksaan `/me` saat menyimpan, tanpa polling.
- **MEDIUM, daftar akun bertahan setelah ditolak: diperbaiki.** Memakai pembersihan cache yang sama dengan rincian konsultan.
- 15 test baru; 13 di antaranya gagal pada kode lama, termasuk penautan yang terkirim atas nama pengguna baru. Rinciannya di [SECURITY_ARCHITECTURE](../03-security/SECURITY_ARCHITECTURE.md) bagian 5.

### 23 Desember 2026 — Persiapan deploy development

- [DEPLOYMENT_CHECKLIST](../04-infrastructure/DEPLOYMENT_CHECKLIST.md): langkah untuk pemilik akun, pemilik proyek, dan Claude, beserta pemulihan dan hasil pemeriksaan sejak 2B.5D.
- **Deploy tetap DITAHAN** sampai tinjauan ulang keamanan independen PR #34 menjawab GO. Belum ada resource, secret, atau variable yang dibuat.
- T3 adalah fitur terakhir hari ini. T4 belum dimulai.

### 23 Desember 2026 — T3 daftar konsultan

> **Penahan deploy:** tinjauan ulang keamanan independen untuk PR #34 belum tercatat. PR itu digabung tanpa tinjauan di GitHub. Jangan deploy sebelum hasilnya ada.

- `GET /consultants` dengan pencarian, filter provinsi, asal kelas, expertise, ketersediaan, dan arsip, lima urutan, serta halaman 10, 25, dan 50. Bawaan: aktif dan bersedia. Tanpa migration, izin, atau dependency baru.
- Kontak dan catatan tidak pernah ada di daftar. Email dan WA hanya dicocokkan untuk pemegang `consultants.private.read`, jadi baris dan jumlahnya tidak membocorkannya kepada QA dan Marketing. Catatan internal tidak pernah dicari.
- Menu **Konsultan** dan halaman `/app/konsultan`, dengan filter di alamat URL. Link sementara di Beranda dihapus. Perlindungan cache PR #34 juga berlaku untuk daftar.
- **Disetujui pemilik proyek:** `GET /consultants/filter-options`, hanya data acuan aktif yang minimal.
- **Diketahui:** menu Konsultan juga tampil untuk peran Konsultan, lalu halamannya menolak dengan pesan. `/me` hanya mengirim nama izin tanpa cakupan, sehingga layar tidak bisa membedakan `own` dari `all`. **Keputusan pemilik proyek:** cakupan ditambahkan di `/me` pada T5, dan keadaan ini diterima sementara.

### 23 Desember 2026 — Perbaikan keamanan konsultan (tinjauan T1 dan T2)

Tinjauan independen menjawab NO-GO dengan satu HIGH, satu MEDIUM, dan dua LOW. **T3 dan deploy ditahan** sampai tinjauan ulang selesai. Branch `fix/consultant-security-hardening`, tanpa migration, izin, atau dependency baru.

- **HIGH, akun tersembunyi ikut ditautkan: diperbaiki.** Pilihan akun dilepas saat pencarian atau cara pembuatan diganti, dan saat daftar terbaru tidak lagi memuat akun itu dengan versi yang sama. Akun terpilih ditampilkan di dekat tombol Simpan.
- **MEDIUM, rincian pribadi tertinggal di cache: diperbaiki.** Rinciannya di [SECURITY_ARCHITECTURE](../03-security/SECURITY_ARCHITECTURE.md) bagian 5.
- **LOW, pilihan berubah sesudah divalidasi: diperbaiki** dengan penjaga di dalam batch yang sama.
- **LOW, constraint kode konsultan: didokumentasikan**, dengan usulan migration terpisah di [CONSULTANT_MODULE_DESIGN](../01-architecture/CONSULTANT_MODULE_DESIGN.md) bagian 4. Migration `0006` tidak diubah.
- Test regresi baru dijalankan juga pada kode lama: 19 dari 20 gagal di sana. Satu lagi, tentang keluar, memang sudah aman dan dijaga supaya tetap begitu.

### 23 Desember 2026 — T2 buat, tautkan, dan rincian konsultan

- API: `POST /consultants`, `POST /consultants/link`, `GET /consultants/linkable-users`, `GET /consultants/form-options`, `GET /consultants/:id` ([API_STANDARDS](../05-development/API_STANDARDS.md) bagian 11). Memakai domain, port, repository, dan fungsi akun dari T1. Tanpa migration, izin, atau dependency baru.
- Kolom pribadi (email, WA, link rapat, catatan internal, pilihan landing) hanya di-`SELECT` untuk pemegang `consultants.private.read`. Kontrak rincian ditambah nama asal kelas, bidang keahlian, dan wilayah tugas supaya peran yang hanya membaca tidak perlu daftar pilihan.
- **Disetujui pemilik proyek (23 Desember 2026):** `form-options` ditambahkan ke desain, hanya pilihan aktif yang dipakai formulir. `/admin/options` hanya untuk Super Admin, jadi Operasional tidak bisa mengisi formulir tanpanya. Membuat profil dengan akun baru juga butuh `consultants.private.read`, karena isinya memuat kontak.
- Layar: `/app/konsultan` (formulir **+ Konsultan**) dan `/app/konsultan/:id` (panel rincian). Belum ada menu; di komputer lokal ada link sementara di Beranda untuk Super Admin dan Operasional. Menu dan daftar menggantikannya di T3.
- Data contoh lokal: dua pilihan Asal kelas.
- Belum ada di formulir: pilihan "disembunyikan dari landing" (bawaan `false` diterima hanya selama publikasi konsultan nonaktif, dan bukan persetujuan publikasi; Q-04 tetap terbuka), foto (Phase 5), dan perubahan ketersediaan (T4, T5).

### 23 Desember 2026 — T1 fondasi Modul Konsultan

- Diambil alih dari Codex (`feature/consultant-foundation`, commit `e46405e`): aturan domain, port, kontrak, dan test yang sudah ada dipakai apa adanya.
- Migration `0006_consultants.sql`: tabel `consultants`, `consultant_options`, `consultant_service_areas` dengan constraint dan index, serta 15 izin konsultan sesuai persetujuan (termasuk `consultants.private.read`).
- Kelompok pilihan `class_origin` ("Asal kelas") di Kategori & Pilihan; tidak perlu migration karena `set_key` tidak dibatasi CHECK.
- `identity/public.ts`: akun nonaktif baru beserta peran Konsultan dan audit, penautan eksplisit akun internal yang ada (dijaga versi akun), perubahan nama dan WA, serta terjemahan bentrokan email dan WA tanpa menyebut pemiliknya.
- Repository konsultan: membaca profil dan referensi dalam satu batch, dan membuat profil secara atomik (akun, peran, nomor `CIC-K-0001`, profil, pilihan, wilayah, audit). Batch yang gagal tidak memakai nomor urut.
- Nomor WA: satu aturan E.164 internasional di `packages/contracts/src/phone.ts`, menggantikan aturan awalan 62 di kontrak awal.
- Belum ada route atau layar; mulai T2.

### 23 Desember 2026 — Riwayat Aktivitas

- Menu **Riwayat Aktivitas** (`/app/riwayat-aktivitas`) dan `GET /api/v1/admin/audit-logs`, hanya untuk izin baru `audit-logs.read` (Super Admin). Hanya baca; tidak ada route ubah atau hapus.
- Migration `0005_audit_log_access.sql`: izin untuk Super Admin, index `ix_audit_time` dan `ix_audit_action`. Setiap catatan audit kini menulis dua baris index tambahan.
- Filter jenis kejadian, pelaku (klik nama), dan rentang tanggal WIB. Halaman memakai posisi (Lebih baru, Lebih lama, Terbaru) tanpa menghitung total, supaya rows read tidak tumbuh dengan panjang riwayat.
- Rincian dipilih per jenis kejadian dari daftar kunci yang aman (`audit/domain/audit-details.ts`). `ip_hash`, `request_id`, dan metadata mentah tidak pernah dikirim; kejadian baru tanpa aturan tampil tanpa rincian.
- Login yang ditolak tampil dengan alasannya saja. Catatan: setiap login Google yang ditolak sudah menulis satu catatan sejak Phase 2B (bukan perubahan ini); pembatasan jumlahnya perlu diputuskan bersama rate limiting.
- Migration konsultan menjadi `0006` (T1, Codex).

### 23 Desember 2026 — C2 desain Modul Konsultan

- Dokumen [CONSULTANT_MODULE_DESIGN](../01-architecture/CONSULTANT_MODULE_DESIGN.md): modul dan kepemilikan, migration `0005` (belum dibuat), hubungan profil dan akun, kode `CIC-K-0001`, daftar pilihan, status dan arsip, izin dan izin per kolom, impor dan ekspor CSV dengan batas Free Plan yang harus diukur, pemetaan prototipe, serta tugas T1–T7 untuk Codex.
- **Disetujui pemilik proyek:** izin `consultants.read`, `consultants.manage`, `consultants.export` dan pembagiannya; daftar expertise dan bidang usaha terpisah; kelompok baru `class_origin`; minimal satu expertise dan satu wilayah tugas; CSV lebih dulu; ketersediaan diubah Super Admin, Operasional, dan konsultan sendiri; arsip tanpa menonaktifkan akun.
- **Diputuskan:** Q-33 (profil dan impor membuat akun nonaktif, hanya Super Admin yang mengaktifkan, tanpa penautan otomatis), Q-34 (kontak dan catatan hanya Super Admin, Manajemen, Operasional), Q-35 (template impor lengkap).
- **Nomor migration:** `0005` untuk Riwayat Aktivitas (izin `audit-logs.read`, hanya Super Admin), `0006` untuk konsultan.
- **Izin kolom disetujui:** `consultants.private.read` untuk Super Admin, Manajemen, Operasional, dibuat di migration `0006`. Tidak ada keputusan yang menahan T1.
- **Belum terkonfirmasi:** spesifikasi asli belum tersedia, jadi kebutuhan yang berasal dari REQUIREMENTS_ANALYSIS dan prototipe ditandai di bagian 0 dokumen desain.
- Catatan persetujuan C1 (commit `9d99ae3`, tertinggal saat PR #23 digabung) ikut di PR ini.

### 23 Desember 2026 — C1 data wilayah

- Branch `feature/region-reference-data` dari `development` (`e97bfd8`). Codex mengerjakan X1 (urutan pilihan) secara paralel; C1 hanya menambah berkas baru di modul `master-data` dan satu baris di `app.ts`, `composition-root.ts`, `contracts/index.ts`, dan test akses.
- **Dibuat:** migration `0004_regions.sql` (tabel `provinces` dan `cities` sesuai ERD, 38 provinsi dan 514 kabupaten/kota), API baca `GET /api/v1/regions/provinces` dan `GET /api/v1/regions/cities?province=`, kontrak, dan test. Tanpa layar.
- **Sumber:** Kepmendagri 300.2.2-2138 Tahun 2025 lewat salinan terbaca mesin berlisensi MIT, dikunci ke satu commit dan SHA-256. Asal, lisensi, dan hal yang belum diverifikasi (amandemen 300.2.2-2430, tinjauan hukum) ada di [REGION_DATA](../02-database/regions/REGION_DATA.md).
- **Mengikuti dokumen:** pemilik tabel adalah modul `master-data` sesuai MODULE_BOUNDARIES, bukan modul baru; nomor rencana consultants bergeser ke `0005`.
- **Keputusan pemilik proyek (23 Desember 2026):** kedua endpoint boleh diakses siapa pun yang sudah login, tanpa izin khusus, dengan syarat di [AUTHORIZATION_MATRIX](../03-security/AUTHORIZATION_MATRIX.md). Tidak ada izin atau peran baru. Sistem kode Kemendagri dan versi data yang dikunci dipertahankan.
- **Batas lingkungan yang diterima:** `pnpm check` penuh di lokal melewati batas waktu pada dua test web saat CPU komputer penuh oleh aplikasi lain; test yang sama lulus saat dijalankan sendiri dan di CI. Batas waktu test tidak dinaikkan.

### 23 Desember 2026 — Phase 2B.5A merek dashboard dan kualitas UI

- Branch `feature/ui-quality-branding` dari `origin/development` (`e3c6fa3`, sesudah PR #16; landing juga sudah di `main` lewat PR #17). Pemeriksaan awal: 94 test API dan 111 test web lulus, tidak ada yang dilewati.
- **Dibuat:** logo resmi di menu samping dashboard, header dashboard HP, dan halaman masuk, memakai `Brand` yang sama dengan landing (varian `full` dan `mark`). Landing page tidak berubah (identik piksel demi piksel di 9 lebar layar).
- **Diperbaiki:** fokus `Dialog` saat tombol pembuka nonaktif atau tersembunyi; area aman bawah pada lembar bawah di HP; pesan galat kotak centang yang tidak dibacakan pembaca layar; tombol Lainnya yang menandai halaman aktif di dalamnya hanya secara visual. Masing-masing dengan test regresi.
- **Diverifikasi** (Chrome headless lokal, build produksi, D1 lokal dengan akun contoh; data contoh yang diubah selama pemeriksaan dikembalikan): Dialog (Esc, Batal, simpan berhasil, baris hilang sesudah mutasi), menu akun, menu Lainnya dengan menu sintetis di halaman uji lokal yang tidak di-commit, kotak centang, login dan keluar, hak akses Konsultan, cari, filter, ukuran halaman, dan pindah halaman. 1920, 1440, 1280, 1024, 861, 860, 768, 375, dan 320 px: tanpa gulir mendatar, tanpa target kecil, satu `h1` per halaman.
- **Jaringan:** sama dengan sebelum perubahan; setiap tindakan satu permintaan, tanpa polling, keluar tanpa `/me` tambahan, tanpa domain luar.
- **Ukuran build:** CSS 36,20 → 36,31 kB; `app` 245,60 → 245,70 kB; `DataTable` 46,85 → 46,93 kB; potongan bersama 223,38 → 223,25 kB; halaman masuk 2,26 → 2,21 kB; landing tetap 8,96 kB.
- **Regresi dashboard:** perbedaan piksel Beranda, Kategori & Pilihan, dan Status hanya di area merek; Pengguna juga berbeda karena jam "Login terakhir".
- **Tidak berubah:** API, kontrak, database, login, peran, izin, dependency, konfigurasi Cloudflare, dan GitHub Actions.
- **Test:** 94 test API dan 119 test web lulus, tidak ada yang dilewati.
- **Batas verifikasi:** belum mencakup kepatuhan WCAG penuh, pembaca layar sungguhan, perangkat HP sungguhan, Safari, Firefox, atau zoom 200–400%. Label panjang di bilah bawah 320 px tetap dipotong elipsis (keterbatasan yang diketahui).
- **Perubahan prioritas (keputusan pemilik proyek):** 2B.5B (Playwright) dan 2B.5C (uji tampilan otomatis) ditunda; 2B.5D disederhanakan menjadi pemeriksaan minimal kesiapan rilis. Berikutnya persiapan Cloudflare Workers, Static Assets, D1, Google OAuth, dan deploy development pertama, lalu sisa Phase 2 dan Phase 3. Test ditambah bertahap bersama fitur. Pekerjaan berikutnya menunggu persetujuan. Rincian di UI_FOUNDATION_PLAN bagian 2B.5.

### 23 Desember 2026 — Phase 2B.4B landing page publik

- Branch `feature/ui-public-landing` dari `origin/development` (`1e3ed7f`, sesudah PR #14). Pemeriksaan awal: 94 test API dan 91 test web lulus, tidak ada yang dilewati.
- **Dibuat:** landing page mengikuti prototipe: bilah atas, hero, Profil (tentang, alur 5 langkah, 3 layanan), Kontak, dan footer. Semua teks di `features/landing/content.ts`.
- **Mode pratinjau:** `vite --mode demo` menampilkan semua bagian prototipe (kartu angka, Dampak, Konsultan, daftar kontak, Gabung member) dengan data contoh dari `features/landing/fixtures/preview.ts` dan penanda "Pratinjau demo". Data contoh tidak ikut build produksi.
- **Logo resmi** (disetujui pemilik proyek): tanda tanpa tulisan, diturunkan ke WebP 128 px dan 512 px, dipakai di bilah atas dan lingkaran hero.
- **Ditunda:** data sungguhan Dampak dan Konsultan (Phase 9 dan Q-04), kontak resmi, dan pendaftaran member. Peta Indonesia memakai geoBoundaries IDN ADM1 (ODbL 1.0, 34 provinsi batas 2017; pemekaran Papua 2022 digabung ke bentuk induknya), hanya di mode pratinjau.
- **Demo publik:** pratinjau statis terpisah (hanya landing dan peta berlisensi, tanpa proxy atau source map) dari config lokal yang tidak di-commit (contohnya tanpa nama host ada di `docs/07-prototype/landing-preview/`); dev server tidak dipakai untuk tunnel. Lewat nama host tunnel: dashboard, `/api`, `/auth`, berkas sumber, dan source map dijawab 404; host lain 403.
- **Persetujuan:** pemilik proyek meninjau landing (lokal dan lewat tunnel) dan memberi persetujuan tampilan akhir, termasuk peta geoBoundaries sementara (34 bentuk untuk 38 kode provinsi).
- **Ditunda (mengikuti roadmap):** peta 38 bentuk provinsi bila sumber berlisensi tersedia; angka Dampak dan Konsultan dari data sungguhan; publikasi profil konsultan dengan persetujuan konsultan (Q-04); kontak resmi; persetujuan akhir isi bisnis; pendaftaran member; fitur pengajuan konsultasi. Daftar butir persetujuan isi ada di [COMPONENT_INVENTORY](../07-prototype/COMPONENT_INVENTORY.md) bagian 9.
- **Berikutnya (2B.5, belum dimulai):** lihat UI_FOUNDATION_PLAN bagian 2B.5.
- **Komponen bersama:** `Brand` pindah ke atom (ukuran `sm` untuk landing); `ButtonLink` dan ukuran landing `base`, `mini`, `lg` di family `Button`; utility `container-landing`, `heading-hero`, dan `heading-section`. Tampilan dashboard tidak berubah (dibandingkan piksel demi piksel).
- **Revisi kesetiaan visual:** landing dibandingkan dengan ekstraksi prototipe di 14 lebar layar (1920 sampai 320 px). Profil 0,00–0,06% piksel berbeda, hero 0,4–0,9%; sisa perbedaan berasal dari isi contoh dan keputusan aksesibilitas V-01, V-02, V-03, V-05, dan V-08.
- **Tidak berubah:** API, kontrak, database, login, peran, izin, dependency, CSP, dan konfigurasi deploy.
- **Browser** (Chrome headless lokal, build produksi; 1920, 1440, 1280, 1024, 861, 860, 821, 820, 819, 768, 375, dan 320 px): tidak ada gulir mendatar dan tidak ada kontrol di bawah ukuran V-08; satu `h1`; semua link menuju bagian yang ada atau `/app/masuk`; halaman dashboard tidak berubah.
- **Jaringan:** muatan pertama 9 permintaan (termasuk 2 logo), tanpa API, `/auth`, atau domain luar.
- **Test:** 94 test API dan 111 test web lulus (termasuk test peta), tidak ada yang dilewati.

### 23 Desember 2026 — Phase 2B.4A penyelarasan halaman Pengguna serta Kategori & Pilihan

- Branch `feature/ui-existing-pages` dibuat dari `origin/development` (`b5a06c4`, sesudah PR #12) di worktree terpisah. Pemeriksaan awal: 94 test API dan 76 test web lulus, tidak ada yang dilewati.
- **Dibuat:**
  - tombol Tambah di judul, kotak cari di depan filter;
  - tabel Pengguna dengan avatar, nama, email, dan chip peran;
  - tombol kecil untuk tindakan per baris;
  - pilihan 10, 25, atau 50 baris di kedua halaman;
  - halaman di luar jangkauan pindah ke halaman terakhir;
  - komponen fitur `UserTable`, `UserForm`, `OptionTable`, dan `OptionForm` di folder `components/` masing-masing fitur.
- **Diperbaiki:** inisial avatar mengabaikan tanda baca ("Bagas (Manajemen)" menjadi BM).
- **Tidak berubah:** API, kontrak, database, login, peran, izin, dependency, dan konfigurasi deploy. API sudah menerima 10, 25, dan 50 baris.
- **Test:** 15 test baru; total 91 test web dan 94 test API lulus, tidak ada yang dilewati.
- **Browser** (Chrome headless lokal, D1 lokal dengan data contoh ditambah data fiktif khusus pemeriksaan yang tidak masuk repository; 1440, 1280, 1024, 861, 860, 768, dan 375 px): tidak ada gulir mendatar dan tidak ada kontrol di bawah ukuran V-08; fokus dialog dan Esc sama seperti sebelumnya; Konsultan tetap mendapat "Tidak punya akses".
- **Permintaan jaringan** (build produksi lokal): setiap permintaan terkirim sekali, termasuk pencarian (sekali sesudah ketikan selesai), ganti ukuran halaman, dan pindah halaman; setiap mutasi satu `PATCH` dan satu muat ulang daftar; tidak ada polling.
- **Berikutnya:** 2B.4B berfokus pada penyelarasan landing page publik dengan prototipe HTML; rinciannya diberikan terpisah oleh pemilik proyek. Item wajib 2B.5 tetap: waktu tetap dan data sintetis untuk uji tampilan, Lainnya dengan fixture sintetis, papan ketik dan fokus Lainnya, urutan Tab di HP, fokus cadangan `Dialog`, kontras kotak centang, dan pengujian aksesibilitas yang lebih luas.
- **Ukuran build:** CSS dari 26,76 menjadi 26,84 kB (dua kelas baru, tidak ada yang hilang); JS halaman Pengguna dari 3,90 menjadi 4,54 kB, Kategori & Pilihan dari 3,73 menjadi 4,11 kB, potongan komponen bersama dari 46,42 menjadi 46,84 kB.

### 22 Desember 2026 — Phase 2B.3A susunan komponen Atomic Design

- Branch `feature/ui-component-structure` dibuat dari `origin/development` (`8752672`, sesudah PR #10) di worktree terpisah. Pemeriksaan awal: 94 test API dan 63 test web lulus, tidak ada yang dilewati.
- **Dibuat:**
  - komponen bersama dipindah ke `components/atoms`, `molecules`, `organisms`, dan `templates`, satu folder per family dengan `index.ts`;
  - atom baru `Input` dan `Select`, dipakai `TextField`, `SelectField`, `SearchInput`, dan `FilterSelect`;
  - `AccountMenu` menjadi organism tampilan saja; proses keluar tetap di `app/`;
  - template `DashboardLayout` dari markup kerangka `AppLayout`;
  - alias `@/`;
  - empat aturan arah impor di dependency-cruiser, ditambah `session` di aturan komponen bersama;
  - dua aturan ekspor publik: dari luar family, komponen hanya diimpor lewat `index.ts` (disetujui pemilik proyek pada 23 Desember 2026).
- **Tidak berubah:** tampilan, kelas Tailwind, token, prop, perilaku, izin, API, database, dependency, skrip, dan GitHub Actions.
- **Test:** 31 test komponen dipindah ke samping komponennya tanpa perubahan isi; 13 test baru (aturan impor, ekspor publik, dan alias; `Input`, `Select`, `AccountMenu`, `DashboardLayout`, dan regresi keluar). Total 76 test web dan 94 test API lulus, tidak ada yang dilewati.
- **Bukti di browser** (Chrome headless, Worker dan D1 lokal, akun contoh):
  - 33 skenario sidik tampilan di 1280, 861, 860, 768, dan 375 px sama, kecuali jam "Login terakhir" di halaman Pengguna, yang berubah setiap kali masuk;
  - CSS hasil build sama persis byte demi byte.
- **Permintaan jaringan:** perbandingan pertama menemukan satu `GET /api/v1/me` tambahan saat keluar, karena status keluar sempat dipegang `AppLayout`. Sudah diperbaiki dan dikunci dengan test. Sesudahnya urutan permintaan sama persis dengan sebelum 2B.3A.
- **Ukuran build:** CSS tetap 26,76 kB; JS `app` dari 248,76 menjadi 249,00 kB (gzip dari 76,03 menjadi 76,12); JS komponen bersama dari 46,19 menjadi 46,42 kB (gzip dari 16,20 menjadi 16,40), dari fungsi komponen tambahan (`Input`, `Select`, `Pagination`, `DashboardLayout`).
- **Keputusan:** [ADR-0013](../01-architecture/adr/ADR-0013-frontend-atomic-design-families.md) accepted (23 Desember 2026).
- **Wajib di 2B.5:** uji tampilan otomatis memakai waktu tetap dan data sintetis yang stabil (lihat [UI_FOUNDATION_PLAN](../07-prototype/UI_FOUNDATION_PLAN.md) bagian 2B.5).
- **Ditunda:** penataan folder `features/` (2B.4A).

### 22 Desember 2026 — Phase 2B.3 tata letak aplikasi

- Branch `feature/ui-layout` dibuat dari `origin/development` (`c7bbf78`, sesudah PR #8). Pemeriksaan awal: 94 test API dan 51 test web lulus, tidak ada yang dilewati.
- **Dibuat:**
  - menu samping sesuai prototipe;
  - header dengan menu akun (`Avatar`, Keluar);
  - bilah bawah HP dengan tombol Lainnya;
  - V-10 (isi paling lebar 1280 px);
  - favicon netral berwarna merek.
- **Berkas:** `app/AppLayout.tsx`, `MainNav.tsx`, `AccountMenu.tsx`, `Brand.tsx`, dan `navigation.ts`, ditambah utility `pb-nav` di `global.css`. Rinciannya di [COMPONENT_INVENTORY](../07-prototype/COMPONENT_INVENTORY.md) bagian 6 dan [UI_DESIGN_SYSTEM](../07-prototype/UI_DESIGN_SYSTEM.md) bagian 11.
- **Tidak berubah:** izin, peran, `RequirePermission`, route, API, database, dan dependency.
- **Test:** 12 test tata letak baru; total 63 test web dan 94 test API lulus, tidak ada yang dilewati.
- **Browser** (Chrome headless lokal; 1920, 1600, 1440, 1280, 1024, 862, 861, 860, 768, dan 375 px):
  - tidak ada gulir mendatar;
  - Konsultan mendapat "Tidak punya akses" di `/app/pengguna` dan `/app/kategori`, dan API menjawab 403;
  - Keluar kembali ke halaman masuk.
- **Permintaan jaringan:**
  - di mode pengembangan, sama persis sebelum dan sesudah;
  - di build produksi lokal (Worker lokal dan D1 lokal), setiap permintaan terkirim **sekali**, sebelum maupun sesudah 2B.3;
  - permintaan `GET` ganda hanya terjadi di mode pengembangan;
  - mutasi tidak pernah ganda, dan tidak ada polling.
  
  Rinciannya di [UI_FOUNDATION_PLAN](../07-prototype/UI_FOUNDATION_PLAN.md) bagian 2B.3.
- **Gulir mendatar di 861–862 px pada halaman Pengguna** (sudah ada sebelumnya) hilang, karena kolom isi kini `minmax(0, 1fr)`; tabel muat tanpa terpotong.
- **Ukuran build:** CSS dari 22,67 menjadi 26,76 kB (gzip dari 5,40 menjadi 6,05); JS `app` dari 242,20 menjadi 248,76 kB; JS komponen bersama dari 47,44 menjadi 46,19 kB.
- **Keputusan desain:** latar halaman memakai **pilihan B**, kanvas abu muda dengan permukaan putih (disetujui pemilik proyek).
- **Arsitektur:** pembagian `AppLayout`, `MainNav`, `AccountMenu`, `Brand`, dan `navigation.ts` disetujui. Aturan 500 baris adalah penanda tinjauan, bukan syarat pemisahan berkas.
- **Wajib di 2B.5:**
  - Lainnya di browser dengan fixture navigasi sintetis;
  - papan ketik dan fokus menu Lainnya;
  - urutan Tab di HP;
  - fokus cadangan `Dialog` setelah daftar dimuat ulang;
  - kontras kotak centang;
  - pengujian aksesibilitas yang lebih luas.
- **Ditunda:**
  - nama peran di header (butuh perubahan `/me`);
  - mode gelap;
  - strategi cache font.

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

1. ~~Data wilayah (38 provinsi serta kota dan kabupaten) dari sumber resmi.~~ Dikerjakan di C1 (branch `feature/region-reference-data`), menunggu tinjauan.
2. Mengubah urutan pilihan di Kategori & Pilihan (spesifikasi 4.2).
3. ~~Layar riwayat aktivitas~~ (branch `feature/activity-history`, menunggu tinjauan) dan ~~daftar perangkat yang sedang login~~ (X2, PR #28). Sisa: setelan aplikasi.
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
