# Prototype Analysis

**Status:** final untuk Phase 2A · **Tanggal:** 22 Desember 2026

**Keterbatasan:** prototipe belum dibandingkan langsung dengan file spesifikasi asli, yang belum tersedia. Rujukan bab spesifikasi dikutip dari REQUIREMENTS_ANALYSIS. Lihat [PROTOTYPE_GAP_ANALYSIS](PROTOTYPE_GAP_ANALYSIS.md) D-01 dan bagian 8.

Dokumen ini membedah prototipe HTML `Prototipe CORe ISEC.html` sebagai acuan UI/UX. Prototipe **tidak** disimpan di repository (lihat [PROTOTYPE_PRIVACY_REVIEW](PROTOTYPE_PRIVACY_REVIEW.md)). Semua rujukan baris memakai nomor baris file prototipe versi 22 Desember 2026 (943 baris, 288 KB).

Dokumen terkait di folder ini: [PROTOTYPE_GAP_ANALYSIS](PROTOTYPE_GAP_ANALYSIS.md), [UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md), [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md), [UI_FOUNDATION_PLAN](UI_FOUNDATION_PLAN.md). Pemetaan API dan tabel ada di [REQUIREMENTS_TRACEABILITY](../00-discovery/REQUIREMENTS_TRACEABILITY.md) bagian 2.

## 1. Cara membaca

| Penanda | Arti |
|---|---|
| **Terbukti** | Dibaca langsung dari file prototipe, dokumen, atau kode |
| **Asumsi** | Tafsiran kami; perlu dikonfirmasi |
| **Rekomendasi** | Usulan; belum menjadi keputusan |

Status fitur memakai enam kelas: `IMPLEMENTED`, `PARTIALLY_IMPLEMENTED`, `NOT_IMPLEMENTED`, `BLOCKED` (tertahan pertanyaan terbuka atau keputusan), `REQUIRES_CLARIFICATION` (prototipe berbeda dengan dokumen), dan `PROTOTYPE_ONLY` (perilaku khusus prototipe, tidak dibangun).

**Prinsip:** perilaku di prototipe **bukan** otomatis kebutuhan bisnis yang disetujui. Bila prototipe berbeda dengan spesifikasi, ADR, ERD, atau matriks hak akses, perbedaannya dicatat di [PROTOTYPE_GAP_ANALYSIS](PROTOTYPE_GAP_ANALYSIS.md) tanpa diputuskan sepihak.

## 2. Ringkasan teknis prototipe (terbukti)

- Satu file HTML: CSS di `<style>` (baris 11–229), JavaScript tanpa framework (baris 259–939), data contoh dibuat oleh fungsi `init()` (baris 279–319) dengan bilangan acak berbenih, sehingga data selalu sama.
- Navigasi memakai hash (`#konsultan`, `#proyek`, dan seterusnya). Panel samping dan modal memakai satu elemen `#pn`.
- Pemilih **"Lihat sebagai (khusus prototipe)"** di menu akun (baris 240) berpindah antara empat mode: Tim Pusat, Konsultan Daerah, Klien (member), dan Pengunjung.
- Font Montserrat dan Inter dimuat dari Google Fonts (baris 9–10). Logo dimuat sebagai gambar base64.
- Peta Indonesia adalah SVG 38 provinsi yang ditanam di baris 380 (72 KB).
- Mendukung mode gelap otomatis lewat `light-dark()` dan `color-scheme` (baris 12–13). Mode gelap ditunda untuk aplikasi.
- Catatan di setiap halaman: "Prototipe dengan data contoh. Belum tersambung ke Notion, Google, atau Zoom." Notion sudah digantikan D1 ([ADR-0001](../01-architecture/adr/ADR-0001-cloudflare-d1-google-oauth.md)).

## 3. Mode tampilan dan menu (terbukti)

Empat mode di prototipe adalah **kategori pengunjung**, bukan peran sistem. Peran sistem yang berlaku tetap enam peran di kode (Super Admin, Manajemen, Operasional, QA, Marketing, Konsultan) ditambah Member pada Phase 4. Prototipe hanya menampilkan satu pengguna Tim Pusat ("Operasional"), sehingga perbedaan antarperan Tim Pusat tidak terlihat. Lihat temuan A-01.

| Mode | Menu (urutan prototipe, baris 263–264) |
|---|---|
| Tim Pusat | Beranda, To-do, Konsultan, Verifikasi, Proyek, Klien, Member, CRM, Formulir, Jadwal, Dokumen, Imbalan, Landing page, Pengaturan (14) |
| Konsultan Daerah | Beranda, To-do, Penugasan, Proyek Saya, Klien Saya, Jadwal, Dokumen, Imbalan, Profil (9) |
| Klien (member) | Beranda, Pengajuan, Hasil, Pendampingan, Profil (5) |
| Pengunjung | Landing page saja, dengan tombol Masuk dan Gabung member |

Header aplikasi (semua mode kecuali pengunjung): lonceng notifikasi dengan angka belum dibaca, sakelar **Bersedia** (hanya konsultan), dan menu akun (Profil saya, Keluar). Di layar 860 px ke bawah, menu samping menjadi bilah bawah dengan tombol **Lainnya** bila menu lebih dari empat (baris 214–215, 829).

## 4. Daftar layar dan status

Kolom **Fase** mengikuti [IMPLEMENTATION_ROADMAP](../06-planning/IMPLEMENTATION_ROADMAP.md). Kolom **Status** menilai keadaan kode di branch `development` per 22 Desember 2026.

### 4.1 Publik dan login

| ID | Layar | Rujukan prototipe | Kebutuhan | Fase | Status | Catatan |
|---|---|---|---|---|---|---|
| P-01 | Landing page: hero, tentang, alur 5 langkah, layanan, dampak, peta dan daftar konsultan, kontak, footer | `landing()` 590–606 | FR-LND-01 | 9 | NOT_IMPLEMENTED | Halaman sementara ada di `features/landing`. Peta dan angka dampak termasuk Post (FR-DSH-01) |
| P-02 | Masuk: dua tab, Member/klien dan Konsultan & Tim Pusat | `loginP()` 449–454 | FR-AUTH-01, 02 | 2 | PARTIALLY_IMPLEMENTED | Pintu internal sudah ada. Prototipe meminta email diketik; produksi memakai tombol Google. Lihat G-09 |
| P-03 | Gabung member: data diri, domisili, usaha, logo, persetujuan UU PDP | `join` 854–858 | FR-MEM-01 | 4 | REQUIRES_CLARIFICATION | Email diketik manual, bertentangan dengan GAP-16. Lihat G-09 |
| P-04 | Formulir daftar konsultasi publik per kode sumber | `fpub` 874 | FR-CLI-04, GAP-05 | 4, 11 | BLOCKED | Tertahan Q-07: usulan sementara mewajibkan akun member |
| P-05 | Formulir proyek publik `/f/{kode}/{slug}` | `fprev` 868, tab Formulir 682 | FR-FRM-01 | 11 | NOT_IMPLEMENTED | Post-MVP |

### 4.2 Tim Pusat

| ID | Layar | Rujukan | Kebutuhan | Fase | Status | Catatan |
|---|---|---|---|---|---|---|
| C-01 | Beranda Pusat: 4 kartu KPI dengan sparkline, peta keaktifan, daerah teraktif, agenda 10 hari, aktivitas terbaru, perjalanan klien, donat expertise | `beranda()` 351–368 | FR-DSH-01 | 4 (kartu, agenda), 11 (peta, tren) | PARTIALLY_IMPLEMENTED | `HomePage` masih kosong. Judul halaman dinamis ("n hasil kerja menunggu QA") |
| C-02 | To-do: catatan pribadi dan tugas otomatis dari CRM | `todo()` 779–786 | FR-TDO-01 | 6 | NOT_IMPLEMENTED | |
| C-03 | Database Konsultan: cari, 4 filter, urutan, 10/25/50 per halaman, tabel; tombol Foto, Template, Impor, Ekspor, + Konsultan | `konsultan()` 610–642 | FR-CON-01, 02, 04 | 3 | NOT_IMPLEMENTED | Filter Bersedia aktif secara bawaan |
| C-04 | Detail konsultan (panel samping): kartu profil, WA, salin email, data lengkap, ketersediaan | `kCard()` 632–635, `kdet` 804 | FR-CON-01, 03 | 3 | NOT_IMPLEMENTED | |
| C-05 | Impor konsultan: tempel CSV, pratinjau dengan alasan gagal | `imp`, `impv`, `impg` 807–812 | FR-CON-02 | 3 | NOT_IMPLEMENTED | Produksi: unggah Excel/CSV, diolah di browser |
| C-06 | Galeri foto konsultan | `gal`, `ffull` 821–822 | FR-CON-04 | 3 (foto), 11 (galeri) | NOT_IMPLEMENTED | |
| C-07 | Progres Verifikasi: kanban 11 kolom, filter program, tombol aksi per kartu | `verifikasi()` 646–653 | FR-ASG-01, 03, FR-QA-01 | 7 | REQUIRES_CLARIFICATION | 11 kolom, spesifikasi 10 tahap; tanpa persetujuan ketua. Lihat G-04, G-05 |
| C-08 | Penugasan baru dengan delegasi | `aadd` 818 | FR-ASG-01, FR-CLI-02 | 6, 7 | REQUIRES_CLARIFICATION | Penugasan berdiri sendiri, bertentangan dengan ADR-0007. Lihat G-03 |
| C-09 | Ruang Proyek: daftar kartu proyek dengan progres | `proyek()` 657–662 | FR-PRJ-01, 02 | 6 | NOT_IMPLEMENTED | |
| C-10 | Proyek baru: kode otomatis, klien, program, ketua, pemilih anggota dengan filter provinsi, nilai kontrak | `padd` 869 | FR-PRJ-01 | 6 | NOT_IMPLEMENTED | Nilai kontrak termasuk Phase 10 |
| C-11 | Isi Ruang Proyek, 10 tab: Ringkasan, Tugas, Tahapan & QA, Dokumen, Jadwal, Notulensi, Formulir, Penghasilan, Anggota, Riwayat | `room()` 664–691 | FR-PRJ, TSK, MIN, FRM, FIN | 6–11 | NOT_IMPLEMENTED | Tiap tab mengikuti fase fiturnya |
| C-12 | Data Klien: filter tahap, cari, tabel | `klien()` 695–709 | FR-CLI-01 | 4 | NOT_IMPLEMENTED | |
| C-13 | Detail klien: tahap, delegasi akses, 4 kelompok data, data sistem, follow up, portal klien dan bagikan hasil, folder Drive | `cDet()` 713–723 | FR-CLI-01–03, FR-CRM-01, FR-PRT-01 | 4, 5, 6, 9 | REQUIRES_CLARIFICATION | Delegasi tanpa proyek, bertentangan dengan ERD. Lihat G-03 |
| C-14 | Database Member: cari, filter provinsi, nonaktifkan | `anggota()` 501–507 | FR-MEM-02 | 4 | NOT_IMPLEMENTED | |
| C-15 | CRM Klien: 4 kartu angka, papan 7 kolom, penanda follow up | `crm()` 768–775 | FR-CRM-01 | 4 | BLOCKED | Tertahan Q-05 dan ADR-0008; pemetaan prototipe berbeda. Lihat G-02 |
| C-16 | Formulir Pendaftaran: link per kode sumber | `formulir()` 727–731 | FR-CLI-04 | 11 | BLOCKED | Q-07 |
| C-17 | Jadwal & Zoom: tabel 6 hari × 5 shift, jumlah konsultan tersedia, jodohkan sesi | `jadwal()` 735–745, `jod` 878 | FR-SCH-01, 02 | 8 | BLOCKED | Q-09 (akun rapat). Ada hari libur; ERD belum punya tabel libur. Lihat G-12 |
| C-18 | Dokumen & Template: versi, unggah versi, unduhan tercatat | `dokumen()` 749–750 | FR-DOC-01 | 5 | NOT_IMPLEMENTED | |
| C-19 | Imbalan & Kerja Sama: skema akad, simulasi, rekap per konsultan | `panduan()` 758–765 | FR-DOC-02, FR-FIN-03, FR-FIN-04 | 5, 10, opsional | REQUIRES_CLARIFICATION | Simulasi (FR-FIN-04) masih Usulan |
| C-20 | Pengaturan landing page | `situs()` 510–520 | FR-LND-01 | 9 | NOT_IMPLEMENTED | Q-04 |
| C-21 | Pengaturan: kolom tambahan, pilihan expertise, ketersediaan, shift, peran | `pengaturan()` 790–796 | FR-MST-01, FR-CUS-01, FR-USR-01 | 2, 8, 11 | PARTIALLY_IMPLEMENTED | Kategori & Pilihan serta Pengguna sudah ada sebagai halaman terpisah |
| C-22 | Notifikasi (panel lonceng) | `bellP()` 587 | FR-NTF-01 | 5 | NOT_IMPLEMENTED | |
| C-23 | Detail rapat, Bergabung, Buat rapat proyek, banner "Sedang berlangsung" | `mDetail` 550–557, `rapatForm` 560–570, `liveBanner` 548 | FR-SCH-02, 03 | 8 | BLOCKED | Q-09 |
| C-24 | Notulensi: daftar, baca, tulis, atur notulen | `ntList`, `ntRead`, `ntEdit`, `ntAssign` 461–498 | FR-MIN-01 | 8 | REQUIRES_CLARIFICATION | Notulen bisa lebih dari satu; ERD hanya satu. Lihat G-11 |
| C-25 | Detail provinsi dari peta | `prov` 827–828 | FR-DSH-01 | 11 | NOT_IMPLEMENTED | |

### 4.3 Konsultan

| ID | Layar | Rujukan | Kebutuhan | Fase | Status | Catatan |
|---|---|---|---|---|---|---|
| K-01 | Beranda Konsultan: sapaan, 4 kartu, tugas saya, jadwal, pengumuman | `beranda()` 370–376 | FR-DSH-01, FR-NTF-02 | 3–8 | NOT_IMPLEMENTED | Pengumuman Post (Phase 11) |
| K-02 | Sakelar Bersedia di header | `sedia` 819 | FR-CON-03 | 3 | NOT_IMPLEMENTED | |
| K-03 | Penugasan Saya (kanban yang sama dengan C-07) | `verifikasi()` | FR-ASG-01 | 7 | REQUIRES_CLARIFICATION | Sama dengan C-07 |
| K-04 | Proyek Saya dan Ruang Proyek terbatas | `myPR()`, `canFull()` | FR-PRJ-02 | 6 | NOT_IMPLEMENTED | |
| K-05 | Klien Saya: hanya kelompok data yang didelegasikan | `klien()` 696–698 | FR-CLI-02, BR-01 | 6 | NOT_IMPLEMENTED | |
| K-06 | Jadwal Saya: klik slot untuk atur ketersediaan | `cell()` 744–745, `av` 880 | FR-SCH-01 | 8 | NOT_IMPLEMENTED | |
| K-07 | Profil Saya: foto, kartu profil, rekap imbalan | `profil()` 798 | FR-CON-04, FR-FIN-03 | 3, 10 | NOT_IMPLEMENTED | |

### 4.4 Klien (member)

| ID | Layar | Rujukan | Kebutuhan | Fase | Status | Catatan |
|---|---|---|---|---|---|---|
| M-01 | Beranda member: langkah saat ini (8 langkah), jadwal, hasil terbaru, tim | `mHome()` 398–404 | FR-PRT-01 | 9 | BLOCKED | Langkah portal menunggu Q-05 |
| M-02 | Pengajuan: form dan riwayat | `pengajuan()` 406–411 | FR-MEM-01, FR-PRT-01 | 4 | NOT_IMPLEMENTED | |
| M-03 | Hasil konsultasi | `hasil()` 413–415, `rdet` 859 | FR-PRT-01, BR-10 | 9 | NOT_IMPLEMENTED | |
| M-04 | Pendampingan: progres, rencana, tim, jadwal, tagihan | `pendampingan()` 417–427 | FR-PRT-02 | 9, 10 | NOT_IMPLEMENTED | Tagihan Post |
| M-05 | Profil member | `mProfil()` 429 | FR-MEM-01 | 4 | NOT_IMPLEMENTED | |

### 4.5 Khusus prototipe

| ID | Perilaku | Status | Alasan |
|---|---|---|---|
| X-01 | "Lihat sebagai" untuk berpindah mode | PROTOTYPE_ONLY | Produksi memakai login. Di lokal, akun contoh sudah menggantikannya |
| X-02 | Login dengan mengetik email dan tombol akun contoh | PROTOTYPE_ONLY | Produksi: Google OAuth |
| X-03 | Data proyek `chat` dan antrean `REG` (pendaftaran konsultan) | PROTOTYPE_ONLY | Ada di data tetapi tidak ditampilkan. Sesuai GAP-10 (tanpa forum) dan BR-03 (akun konsultan dibuat Tim Pusat) |
| X-04 | Tombol "PDF" dan "Unggah versi" yang hanya menampilkan toast | PROTOTYPE_ONLY | Perilaku sebenarnya dirancang di Phase 5 |
| X-05 | Event `claude:export` (baris 936) | PROTOTYPE_ONLY | Kait alat pembuat prototipe |

## 5. Interaksi yang dipakai berulang (terbukti)

| Pola | Contoh | Dipakai di |
|---|---|---|
| Panel samping (drawer) dari kanan; di HP menjadi bottom sheet | `openP(h, 1)` | Detail konsultan, detail klien, notulensi, rapat |
| Modal tengah | `openP(h)` | Form, konfirmasi, impor, ekspor |
| Baris tabel bisa diklik dan ditekan Enter | `tr.ck`, baris 928 | Konsultan, klien, member |
| Tabel menumpuk menjadi kartu di 600 px ke bawah | `.stack`, baris 227–228 | Semua tabel |
| Kanban horizontal dengan hitungan per kolom | `.kb`, `.col` | Verifikasi, CRM, Tugas |
| Tab dengan garis bawah oranye | `.tabs` | Ruang Proyek |
| Kartu angka (KPI) yang bisa diklik | `.fig.kp` | Beranda |
| Chip status berwarna biru (berjalan atau baik) dan oranye (perlu perhatian) | `stc()` baris 332 | Hampir semua daftar |
| Toast di bawah layar selama 2,8 detik | `toast()` | Setelah simpan |
| Pencarian langsung saat mengetik | `input` handler baris 934 | Konsultan, klien |
| Penomoran halaman dengan 5 nomor dan pemilih ukuran halaman | `pg()`, `fsize` | Konsultan |
| Pemilih peserta dengan pencarian, grup, Pilih semua, Tim proyek | `rapatForm` | Rapat, proyek baru |
| Esc menutup panel | baris 928 | Semua panel |

## 6. Form dan isian (terbukti)

| Form | Isian | Validasi di prototipe |
|---|---|---|
| Konsultan baru | nama, panggilan, jenis kelamin, WA, email, provinsi, domisili, asal kelas/angkatan, expertise, bidang keahlian, aktivitas, kolom tambahan | `required` saja |
| Impor konsultan | nama, WA, email, provinsi, angkatan per baris | Email valid, email dan WA belum dipakai, provinsi dikenal |
| Gabung member | nama, email, WA, provinsi, kota/kabupaten, kecamatan, nama usaha, jenis bisnis, alamat (ops.), logo (ops., 2 MB), persetujuan UU PDP | Email belum dipakai; logo JPG/PNG/WEBP |
| Pengajuan konsultasi | layanan, kebutuhan; bila belum klien: nama usaha, bidang, provinsi | `required` |
| Daftar konsultasi publik | nama bisnis, owner, WA, bidang, provinsi, omzet, persetujuan | `required` |
| Proyek baru | nama, klien, program, ketua, anggota, nilai kontrak, target selesai | Minimal ketua |
| Penugasan baru | klien, program, konsultan, tenggat, centang delegasi Profil Usaha | - |
| Minta revisi | catatan | `required` |
| Tugas baru | judul, penanggung jawab, tenggat | `required` |
| Rapat proyek | judul, tanggal, jam, durasi, tempat, agenda, peserta | Minimal satu peserta; peringatan Zoom 40 menit |
| Notulensi | tempat, kategori, baris pembahasan (rincian, tindak lanjut, batas waktu, PJ), kesimpulan, kehadiran, foto (5 MB) | Jenis dan ukuran foto |
| Follow up | kanal, hasil, tanggal berikutnya | - |
| Delegasi | konsultan, kelompok data | Minimal satu kelompok |
| Landing page | label, judul, lead, CTA, tentang, 3 layanan, bagian tampil, kontak, pendaftaran dibuka, konsultan tampil | `maxlength` |
| To-do | pekerjaan, tenggat | `required` |
| Foto profil | JPG/PNG/WEBP | Jenis file |

## 7. Alur bisnis yang terlihat (terbukti)

1. **Calon klien:** gabung member atau formulir sumber → pengajuan → klien dibuat → tahap CRM → follow up → konsultasi awal → IBC atau Pre-Assessment → presentasi → akad → pendampingan.
2. **Verifikasi:** penugasan → unduh template → pengerjaan → submit → QA Pusat → revisi atau lolos → tahap lanjutan → presentasi klien → proyek berjalan → selesai.
3. **Proyek:** buat proyek → anggota dan porsi → tugas → rapat dan notulensi → termin dan biaya → pembagian → selesai.
4. **Jadwal:** konsultan menandai slot tersedia → Tim Pusat menjodohkan sesi dengan klien → link Zoom → status sesi.
5. **Hasil ke klien:** Tim Pusat membagikan hasil dari detail klien → tampil di portal.

## 8. Nilai yang ditanam di kode prototipe (terbukti)

Semua nilai di bawah harus menjadi data (master data, setelan, atau tabel) atau dihitung, bukan konstanta di kode produksi.

| Nilai | Lokasi | Tujuan di produksi |
|---|---|---|
| Daftar provinsi dan kota (sebagian) | `PROV38`, `PROV` 265–267 | Tabel `provinces`, `cities` (sisa Phase 2) |
| Bidang usaha, bidang keahlian, expertise, angkatan | `JB`, `BID`, `EXP`, `ANG` 266–269, 283 | `master_options` (Q-13) |
| Tahap klien (10), langkah portal (8), kolom CRM (7) | `JS`, `CJ`, `CR` 270, 392, 768 | `crm_stages` (ADR-0008, Q-05) |
| Tahap verifikasi (11) | `VS` 272 | `workflow_stages` per versi program |
| Status tugas (4) | `TS` 273 | `project_tasks.status` |
| Kelompok data klien (4) | `SEC` 274 | `client_delegation_groups.field_group` |
| Shift (5 × 2 jam, 07.00–17.00) | `SH` 276 | `consultation_shifts` |
| Hari dan libur pekan contoh | `D` 275 | Kalender dan libur (lihat G-12) |
| Daftar dokumen dan versi | `DOCS` 277 | `documents`, `document_versions` |
| Isi landing page | `LP` 318 | `app_settings` key `landing` |
| Format nomor undangan `001/UND/{kode}/CIC/{bulan Romawi}/{tahun}` | `ntNo` 465 | `meeting_minutes.invitation_no` lewat `number_sequences` |
| Kode `CIC-K-`, `CIC-C-`, `CIC-M-`, `CIC-PRJ-{tahun}-`, `AJU-{tahun}-` | berbagai | `number_sequences` |
| Batas Zoom Basic 40 menit | 549, 555, 565 | Setelan integrasi rapat (Q-09) |
| Tanggal hari ini dikunci 21 Desember 2026 untuk agenda | `AG0` 434 | Waktu server, WIB |

## 9. Integrasi luar yang ditampilkan (terbukti)

| Integrasi | Di prototipe | Rancangan yang berlaku |
|---|---|---|
| Google login | Email diketik | Google OAuth ([ADR-0001](../01-architecture/adr/ADR-0001-cloudflare-d1-google-oauth.md)) |
| Google Drive | Nama folder klien dan proyek; tombol PDF | Outbox ([ADR-0010](../01-architecture/adr/ADR-0010-transactional-outbox.md)), Phase 5 |
| Google Calendar dan email | "Undangan dikirim lewat email dan Google Calendar" | Outbox, Phase 8 |
| Zoom dan Google Meet | Link dan kode sandi, batas 40 menit | Q-09, Phase 8 |
| WhatsApp | Tautan `wa.me` | Tautan biasa; WhatsApp otomatis ditunda (Q-27) |
| Google Fonts | Dimuat dari server Google | Rekomendasi: font disimpan sendiri. Lihat [UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md) bagian 2 |

## 10. Keadaan layar yang belum ada di prototipe

| Keadaan | Temuan | Rekomendasi |
|---|---|---|
| Memuat | Tidak ada; data selalu langsung tersedia | Pakai skeleton untuk kartu dan tabel; teks "Memuat…" seperti `DataTable` |
| Gagal | Tidak ada, kecuali galat login (`.err`) | Pakai `ErrorNotice` dengan tombol Coba lagi |
| Kosong | Sebagian ada ("Belum ada rapat.", "Belum ada pengajuan") | Satu komponen `EmptyState` dengan ajakan tindakan |
| Tidak berhak | Tidak ada; menu disembunyikan saja | Server menjawab 403 atau 404; halaman "Tidak punya akses" sudah ada di `RequirePermission` |
| Konflik simpan (versi berubah) | Tidak ada | Pesan "Data sudah diubah orang lain, muat ulang" (optimistic locking) |
| Sesi habis | Tidak ada | Arahkan ke halaman masuk; sudah ada di `AppLayout` |
| Offline atau lambat | Tidak ada | Pesan gagal yang sama, tanpa mekanisme offline |
| Konfirmasi sebelum tindakan berisiko | Tidak ada (cabut delegasi, keluarkan anggota, nonaktifkan member langsung terjadi) | Pakai `ConfirmDialog` yang sudah ada |
| Batas panjang dan format isian | Sebagian besar hanya `required` | Validasi Zod bersama di `packages/contracts` |
