# Open Questions

**Status:** menunggu jawaban · **Tanggal:** 22 Desember 2026

Setiap pertanyaan punya usulan sementara. Usulan itu dipakai untuk rancangan, dan **belum menjadi keputusan bisnis**. Kolom "Dibutuhkan sebelum" menunjukkan fase yang tertahan bila belum dijawab. Tidak ada pertanyaan yang menahan Phase 1.

**Catatan 22 Desember 2026.** Pemilik proyek meminta pekerjaan dilanjutkan setelah menerima ERD. Usulan Q-01 (peran) dan Q-11 (masa sesi) sudah dipakai di kode, dan tetap terbuka untuk diubah.

## Prioritas tinggi

| ID | Pertanyaan | Pilihan | Dampak | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|---|---|
| Q-01 | Siapa saja peran Tim Pusat yang nyata, dan siapa yang mengisi keuangan di awal? (D2) | a) Pakai daftar 2.1 · b) Tambah Tim Keuangan sejak awal · c) Susunan lain | Matriks hak akses | a, dengan keuangan dipegang Manajemen dan Super Admin | Phase 2 |
| Q-02 | Persetujuan akhir apa yang dipegang Manajemen? | a) Pembagian penghasilan saja · b) Juga hasil assessment dan penutupan proyek | Alur tahap dan keuangan | a | Phase 7 |
| Q-03 | Apakah QA dan Marketing perlu melihat omzet, kontak pemilik, dan nilai kontrak? | a) Ya, seperti 2.2 · b) QA tanpa kontak dan nilai kontrak; Marketing tanpa nilai kontrak | Privasi dan field-level permission | **Diputuskan 24 Desember 2026:** hak paling kecil. QA tanpa kontak pemilik dan tanpa data keuangan di Phase 4; Marketing tanpa omzet dan modal. Matriksnya disetujui sementara di PHASE_4_PLAN 2B | Phase 4 |
| Q-04 | Konsultan tampil di landing page setelah menyetujui, atau tampil kecuali disembunyikan? | a) Setelah menyetujui · b) Tampil bawaan | UU PDP | a; Tim Pusat tetap bisa menyembunyikan. **Masih terbuka.** Sampai diputuskan, publikasi konsultan nonaktif dan `is_hidden_on_landing = false` tidak boleh dianggap persetujuan | Phase 9 |
| Q-05 | Apakah pemetaan tahap klien di bawah ini benar? | Lihat tabel pemetaan | CRM dan portal | **Disetujui sementara 24 Desember 2026:** satu daftar terpusat yang bisa diatur; daftar dan aturannya di PHASE_4_PLAN 2A | Phase 4 |
| Q-06 | Kota dan provinsi klien boleh ditambahkan ke profil? Masuk kelompok data mana? | a) Profil Usaha · b) Data Sistem | Filter, peta, delegasi | **Diputuskan 24 Desember 2026:** a, memakai data provinsi dan kota yang ada | Phase 4 |
| Q-07 | Bolehkah calon klien mengisi formulir tanpa akun? | a) Harus daftar member · b) Ada juga formulir tanpa akun | Risiko spam dan duplikasi | **Diputuskan 24 Desember 2026:** pengajuan wajib akun member yang masuk; Tim Pusat tetap bisa memasukkan lead manual | Phase 4 |
| Q-08 | Apakah setiap IBC atau Pre-Assessment selalu berada di dalam Ruang Proyek? | a) Ya · b) Bisa tanpa proyek | Model data inti | a; Ruang Proyek dibuat saat tim ditentukan | Phase 6 |
| Q-09 | Akun rapat mana yang dipakai? (D4) | a) Zoom Pro pusat · b) Google Meet dari Workspace · c) Link milik konsultan | Biaya bulanan, sesi paralel | b untuk mulai tanpa biaya tambahan bila Workspace dipakai; a bila Zoom wajib | Phase 8 |
| Q-10 | Akun Google mana yang memegang Drive, Gmail, dan Calendar? (D9) | a) Workspace Business Standard, 1 lisensi · b) Akun Gmail biasa milik lembaga | Biaya, kepemilikan file, batas email | a | Phase 5 |

### Pemetaan tahap untuk Q-05

| Tahap kanonik | Status klien | Kolom papan CRM (4.13) | Langkah portal (4.18) |
|---|---|---|---|
| lead_in | Calon Klien | Klien Baru | Pengajuan |
| qualification | Calon Klien | Klien Baru | Pengajuan |
| follow_up | Calon Klien | Follow Up | Follow up |
| initial_consultation | Calon Klien | Konsultasi | Konsultasi awal |
| assessment | Klien | Konsultasi | Assessment |
| result_presentation | Klien | Presentasi | Presentasi hasil |
| agreement | Klien | Closing / Akad | Akad |
| engagement | Klien Aktif | Pendampingan | Pendampingan |
| extended_engagement | Klien Aktif | Pendampingan Lanjutan | Pendampingan lanjutan |
| completed | Klien Selesai | tidak tampil di papan | Selesai |
| lost | Tidak Lanjut | tidak tampil di papan | tidak ditampilkan |

Hal yang perlu diperhatikan: papan CRM tidak punya kolom Assessment, sehingga klien yang sedang IBC berada di kolom Konsultasi. Beri tahu kami bila perlu kolom sendiri.

## Prioritas sedang

| ID | Pertanyaan | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|
| Q-11 | Berapa lama sesi login berlaku? | Internal: habis setelah 12 jam tidak aktif, paling lama 7 hari. Member: 14 hari tidak aktif, paling lama 30 hari | Phase 2 |
| Q-12 | Berapa lama data disimpan, dan siapa yang menyetujui penghapusan permanen? | Klien tidak lanjut: 24 bulan. Keuangan: 10 tahun. Audit: 12 bulan di D1, lalu diarsipkan. Perlu ditinjau penasihat hukum | Phase R |
| Q-13 | Daftar Expertise, Bidang Keahlian, dan Bidang Usaha (D6) | Expertise dan sektor dipisah; Bidang Keahlian konsultan dan Bidang Usaha klien memakai daftar yang sama | Phase 3 |
| Q-14 | Rentang omzet dan pilihan profil klien lain (D7) | **Diputuskan 24 Desember 2026:** 8 kelompok mengikuti spesifikasi asli; rentang omzet sementara di PHASE_4_PLAN 2E, boleh diubah pemilik proyek | Phase 4 |
| Q-15 | Isi checklist QA dan tenggat per tahap | Disusun Tim QA; bisa diubah per versi program | Phase 7 |
| Q-16 | Dasar pembagian penghasilan: nilai kontrak, uang yang sudah diterima, atau setelah biaya? (D11) | Uang diterima dikurangi biaya proyek; dasar dibekukan di setiap versi pembagian | Phase 10 |
| Q-17 | Sisa pembulatan rupiah masuk ke mana? | Dibagi dengan metode sisa terbesar, sehingga total selalu tepat | Phase 10 |
| Q-18 | Apakah seorang konsultan boleh juga menjadi klien dengan email yang sama? | **Diputuskan sementara 24 Desember 2026:** tidak, perlu email lain. Boleh ditinjau ulang | Phase 4 |
| Q-19 | Apakah satu usaha boleh punya beberapa akun member? | Tidak pada MVP | Phase 9 |
| Q-20 | Apakah ketua proyek boleh dari konsultan daerah, dan boleh melihat nilai kontrak? | Ya untuk keduanya, sesuai 4.12 | Phase 6 |
| Q-21 | Konsultan mendapat akses folder Drive langsung, atau cukup unggah dan unduh lewat dashboard? | Lewat dashboard sebagai bawaan; akses folder hanya untuk proyek yang perlu menyunting bersama | Phase 5 |
| Q-22 | Apakah hak P Marketing pada Data Klien termasuk menghapus dan mengekspor? | **Diputuskan 24 Desember 2026:** Marketing tidak mengarsipkan, memulihkan, atau mengekspor. Ekspor hanya Super Admin, Manajemen, dan Operasional | Phase 4 |

## Prioritas rendah

| ID | Pertanyaan | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|
| Q-23 | Perlu Koordinator Wilayah? (D8) | Ditunda; model data sudah mendukung | setelah MVP |
| Q-24 | Dua klien dengan inisial sama memakai urutan nomor undangan yang sama? | Ya, sesuai 4.25 "berurutan per kode per tahun" | Phase 8 |
| Q-25 | Nama domain produksi dan alamat email pengirim | **Domain diputuskan 24 Desember 2026:** production `coreisecconsulting.my.id`, development `dev.coreisecconsulting.my.id`; menunggu aktif di registrar. Alamat email pengirim **masih terbuka** | go-live |
| Q-26 | Apakah klien menerima salinan notulensi sesi konsultasi? | Tidak, sampai ada keputusan | Phase 9 |
| Q-27 | Apakah WhatsApp otomatis dibutuhkan? | Tidak pada MVP; tombol membuka chat WA biasa | setelah MVP |

## Status keputusan dari bab 12 spesifikasi

| Kode | Status |
|---|---|
| D1 | Terjawab di spesifikasi |
| D2 | Q-01 |
| D3 | Terjawab di prompt: Google OAuth |
| D4 | Q-09 |
| D5 | Terjawab di spesifikasi; diterapkan sebagai delegasi per kelompok data |
| D6 | Q-13 |
| D7 | Q-14 |
| D8 | Q-23 |
| D9 | Q-10 |
| D10 | Usulan awal dipakai: CIC-PRJ-TAHUN-NOMOR |
| D11 | Q-16 dan Q-17 |

## Dari analisis prototipe (22 Desember 2026)

**Status:** semua **terbuka**. Kolom "Usulan sementara" berisi rekomendasi berstatus proposed yang dicatat pemilik proyek pada 22 Desember 2026; belum menjadi keputusan bisnis dan tidak diimplementasikan sebelum fase terkait.

Pertanyaan baru yang muncul saat prototipe dibandingkan dengan dokumen. Konteks bisnis, dampak setiap pilihan, dan pengaruhnya pada Phase 2B ada di [PROTOTYPE_GAP_ANALYSIS](../07-prototype/PROTOTYPE_GAP_ANALYSIS.md) bagian 6 dan 7. Tidak satu pun menahan Phase 2B. Pertanyaan lama yang ikut tersentuh prototipe: Q-01, Q-03, Q-04, Q-05, Q-07, Q-09, Q-13, Q-15, dan Q-22.

| ID | Pertanyaan | Pilihan | Dampak | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|---|---|
| Q-28 | Di prototipe, kolom papan CRM "Pendampingan lanjutan" berisi klien bertahap Selesai, dan tidak ada tahap "pendampingan lanjutan". Mana yang benar? (G-02) | a) Pemetaan Q-05 · b) Pemetaan prototipe · c) Lainnya | CRM, portal, ADR-0008 | **Diputuskan 24 Desember 2026:** klien selesai keluar dari papan aktif (a) | Phase 4 |
| Q-29 | Apa arti "Konsultan Pusat" dan "Konsultan Daerah" di tim proyek? (G-07) | a) Keterangan asal konsultan saja · b) Peran proyek yang berbeda hak | Peran proyek dan pembagian porsi | a; peran proyek tetap lead, pic, consultant, qa | Phase 6 |
| Q-30 | Bolehkah satu rapat punya lebih dari satu notulen? (G-10) | a) Satu · b) Beberapa | Tabel notulensi | a, dengan dukungan revisi notulensi bila diperlukan | Phase 8 |
| Q-31 | Daftar tahap verifikasi yang dipakai: 10 tahap di spesifikasi 4.3 atau 11 kolom di prototipe? Di mana langkah persetujuan ketua? (G-04, G-05) | a) Spesifikasi · b) Prototipe ditambah persetujuan ketua | Alur penugasan dan QA | a: pertahankan spesifikasi yang berlaku sampai keputusan bisnis disetujui | Phase 7 |
| Q-32 | Siapa yang mengatur hari libur, dan apakah libur nasional diisi otomatis? (G-12) | a) Tim Pusat mengisi manual · b) Diisi dari daftar resmi tiap tahun | Penjadwalan | a | Phase 8 |
| Q-33 | Bolehkah profil konsultan dibuat sebelum orangnya bisa login, misalnya lewat impor? (C2) | **Diputuskan 23 Desember 2026:** b) profil dan impor membuat akun nonaktif; hanya Super Admin yang mengaktifkan; email yang sudah ada tidak pernah ditautkan otomatis | Skema `consultants.user_id`, impor, modul identity | - | - |
| Q-34 | Siapa yang melihat email, WA, dan catatan internal konsultan? (C2) | **Diputuskan 23 Desember 2026:** Super Admin, Manajemen, Operasional; QA dan Marketing tidak; konsultan melihat kontaknya sendiri, tidak melihat catatan. Lewat izin khusus `consultants.private.read` (disetujui; CONSULTANT_MODULE_DESIGN bagian 10) | Kebocoran kolom, pencarian | - | - |
| Q-35 | Kolom apa saja di template impor konsultan? (C2) | **Diputuskan 23 Desember 2026:** b) template lengkap; ukuran potongan 20 baris dan halaman ekspor 200 baris masih sementara | Impor, kolom wajib | - | - |
| Q-36 | Apa teks persetujuan UU PDP untuk pendaftaran member, dan siapa yang memegang versinya? | Teks resmi dari lembaga, ditinjau penasihat hukum | Pendaftaran member (FR-MEM-01), `consent_records` | **Masih terbuka.** Teks resmi butuh persetujuan pemilik proyek; rancangannya boleh disiapkan nanti. Pendaftaran publik tetap tertutup | Phase 4 (P4-12) |
| Q-37 | Layanan apa yang bisa diajukan member dari portal? | a) Initial Business Check dan Pre-Assessment · b) Tambah pendampingan · c) Lainnya | Tabel `programs`, formulir pengajuan | **Diputuskan 24 Desember 2026:** Konsultasi Awal, Initial Business Check, dan Pre-Assessment, sebagai data yang bisa diatur dan terpisah dari tahap CRM | Phase 4 (P4-14) |
| Q-38 | Apakah setiap Tim Pusat yang membuka rincian klien dicatat di Riwayat Aktivitas? | a) Tidak, hanya konsultan lewat delegasi · b) Ya, sekali per sesi per klien | Tulisan D1, privasi | **Diputuskan 24 Desember 2026:** a. Yang dicatat ada di PHASE_4_PLAN 2C | Phase 4 (P4-04) |
| Q-39 | Bolehkah klien yang sudah pernah Akad lalu Tidak Lanjut melanjutkan pendampingannya tanpa mengulang dari awal? | a) Selalu mengulang dari tahap 1–3 · b) Boleh, selama akadnya masih berlaku | Tahap CRM, kontrak, proyek | **Ditunda 24 Desember 2026.** Phase 4 memakai a. Ditinjau lagi setelah masa berlaku kontrak dan siklus proyek tersedia | Phase 6 dan 10 |
| Q-40 | Tanpa unggah file di MVP, bagaimana konsultan mengirim hasil kerja, dan klien menerimanya? | a) Isian teks dan tautan ke file di Drive lembaga, dibagikan manual · b) Unggah file sungguhan, sehingga sebagian Phase 5 masuk MVP | Penugasan, QA, portal, lama pengerjaan | **Diputuskan 24 Desember 2026:** a, tanpa Google Drive API. Ketentuannya di [MVP_SCOPE](../06-planning/MVP_SCOPE.md) bagian 1A | Phase 7 |
| Q-41 | Jadwal dan rapat (Phase 8) serta email, notifikasi, dan template (Phase 5) semula masuk MVP. Boleh dipindah ke sesudah MVP? | a) Ya, jadwal dan kabar diatur lewat WA dan kalender biasa · b) Sebagian tetap di MVP | Batas rilis, [MVP_SCOPE](../06-planning/MVP_SCOPE.md) | **Diputuskan 24 Desember 2026:** b. Yang otomatis ditunda; tenggat, jadwal konsultasi, dan link rapat diisi manual. Rinciannya di MVP_SCOPE bagian 1B | Phase 6 dan 7 |
| Q-42 | Di papan CRM, "klien baru" dihitung sejak kapan? | a) Sejak Senin minggu ini · b) 30 hari terakhir · c) Bulan ini | Angka utama CRM (P4-08), Beranda (P4-15) | **Diputuskan 25 Desember 2026:** a. Senin 00.00 WIB sampai sebelum Senin berikutnya, menurut waktu klien dibuat. Ketentuan lengkapnya di PHASE_4_PLAN, P4-15 | Phase 4 |
| Q-43 | Bolehkah satu klien punya beberapa follow up terbuka sekaligus? | a) Tidak, satu saja; yang berikutnya dibuat saat yang ini diselesaikan · b) Boleh | Penanda papan, pencegahan data ganda | **Terbuka.** Usulan: a, supaya penandanya jelas dan dua orang tidak menjadwalkan klien yang sama | Phase 4 (P4-09) |
| Q-44 | Saat follow up diselesaikan, apakah jadwal berikutnya wajib? | a) Wajib selama klien ada di papan · b) Boleh kosong | Klien yang terlupa | **Terbuka.** Usulan: a, sesuai tujuan P4-09. Di prototipe setiap follow up juga memuat tanggal berikutnya | Phase 4 (P4-09) |
| Q-45 | Apa yang terjadi pada follow up terbuka saat klien Selesai, Tidak lanjut, atau diarsipkan? | a) Tidak ditandai dan tidak dihitung, tetapi tetap ada di riwayat dan berlaku lagi bila klien dibuka kembali · b) Ditutup otomatis | Angka terlambat, riwayat | **Terbuka.** Usulan: a, supaya tidak ada catatan yang dibuat sistem atas nama orang | Phase 4 (P4-09) |
