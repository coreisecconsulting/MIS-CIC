# Implementation Roadmap

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal:** 22 Desember 2026 · **Diperbarui:** 22 Desember 2026, Phase 2A dan 2B ditambahkan dengan persetujuan pemilik proyek; fase lain tidak berubah

Setiap fase dimulai setelah fase sebelumnya disetujui. Roadmap ini tidak memuat tanggal, karena jumlah orang dan ketersediaan Tim Pusat belum diketahui. Kompleksitas: S (kecil), M (sedang), L (besar), relatif antar fase.

## 1. Urutan fase

```mermaid
flowchart LR
  P0["0 Discovery"] --> P1["1 Foundation"] --> P2["2 Auth & Master"] --> P2A["2A Prototype Analysis"] --> P2B["2B UI Foundation"] --> P3["3 Consultants"] --> P4["4 Clients & CRM"] --> P5["5 Files & Notifications"] --> P6["6 Projects"]
  P6 --> P7["7 Assessment & QA"]
  P6 --> P8["8 Scheduling"]
  P7 --> P9["9 Portal & Landing"]
  P8 --> P9
  P9 --> PR["R Go-live MVP"]
  PR --> P10["10 Finance"]
  PR --> P11["11 Reporting & Extended"]
```

## 2. Perubahan dari usulan di prompt

| Perubahan | Alasan |
|---|---|
| Project Workspace (6) sebelum Assessment (7) | Penugasan dan delegasi berada di dalam proyek |
| File, email, dan notifikasi dasar menjadi Phase 5 | Submit, template, dan jadwal membutuhkannya |
| Landing dan portal sebelum keuangan | Dibutuhkan agar klien bisa masuk; keuangan bisa dicatat manual sementara |
| Production readiness menjadi Phase R sebelum fase lanjutan | MVP bisa dipakai lebih cepat; pemeriksaan keamanan tetap ada di setiap fase |
| Phase 2A dan 2B ditambahkan sebelum Phase 3 (22 Desember 2026) | Prototipe HTML menjadi acuan UI; fondasi tampilan dibuat sekali sebelum layar fitur |
| Prioritas sesudah 2B.5A (23 Desember 2026, keputusan pemilik proyek): 2B.5B (Playwright) dan 2B.5C (uji tampilan otomatis) ditunda; 2B.5D disederhanakan menjadi pemeriksaan minimal kesiapan rilis; lalu persiapan Cloudflare Workers, Static Assets, D1, Google OAuth, dan deploy development pertama; sesudah deploy berhasil, sisa Phase 2 dan Phase 3 | Aplikasi perlu berjalan di lingkungan development lebih dulu. Test otomatis ditambah bertahap bersama fitur sesuai kebutuhan dan risiko. Playwright tetap pilihan alat uji, belum dipasang. Semua test, batas arsitektur, pemeriksaan keamanan, Git hooks, dan gerbang CI yang ada tetap berlaku |

## 3. Batas rilis

| Kelompok | Isi |
|---|---|
| **MVP** (Phase 1–9 dan R) | Login, konsultan, member, klien, CRM, dokumen, notifikasi, proyek, delegasi, assessment, QA, jadwal, notulensi, portal, landing page |
| **Post-MVP** (Phase 10–11) | Keuangan proyek, dashboard visual dan peta, kolom tambahan, formulir proyek, template tugas, pengumuman, konfirmasi ketersediaan berkala |
| **Opsional** (butuh persetujuan) | Koordinator Wilayah, rekomendasi konsultan, kalkulator imbalan, WhatsApp otomatis, laporan lanjutan |

Bila MVP perlu lebih kecil, kandidat pertama untuk ditunda adalah integrasi rapat otomatis di Phase 8 (link diisi manual) dan pengaturan landing page di Phase 9.

**Milestone tambahan, disetujui 26 Desember 2026:** [Early Operational Release](EARLY_OPERATIONAL_RELEASE.md) membuka bagian internal lebih dulu. Hanya untuk EOR, syarat Phase R "Phase 1–9 selesai" tidak berlaku; semua pemeriksaannya tetap. Urutan fase dan syarat MVP tidak berubah.

**Usulan 24 Desember 2026:** MVP Operasional yang lebih kecil, beserta perkiraan waktunya, ada di [MVP_SCOPE](MVP_SCOPE.md). Tabel di atas tetap berlaku sampai usulan itu disetujui.

## 4. Rincian fase

### Phase 1 — Base Project & Engineering Foundation

| Aspek | Isi |
|---|---|
| Objective | Kerangka monorepo yang bisa dijalankan, diuji, dan di-deploy ke development. |
| Scope | Monorepo, Worker dengan `/health`, SPA kosong, CI, D1 lokal, tiga spike teknis. |
| Prerequisites | Persetujuan Phase 0; repository GitHub; akun Cloudflare untuk development. |
| Dependencies (fase) | Tidak ada. |
| Tasks | Lihat BASE_PROJECT_PLAN. |
| Deliverables | Repository berjalan, CI hijau, laporan spike. |
| Acceptance criteria | Orang baru bisa menjalankan proyek dari README; pelanggaran batas modul menggagalkan CI; ketiga spike punya jawaban tertulis. |
| Testing | Smoke test API dan web; test migration contoh. |
| Risks | Guard batch D1 tidak berjalan (R-08); CPU melebihi batas (R-01). |
| Kompleksitas | S |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 2 — Authentication, Authorization & Master Data

| Aspek | Isi |
|---|---|
| Objective | Login aman dan kerangka izin yang dipakai semua modul. |
| Scope | Dua pintu login, sesi, peran, permission, pengguna, master data, setelan, audit. |
| Prerequisites | Phase 1; project Google Cloud uji; Q-01 dan Q-11. |
| Dependencies (fase) | 1 |
| Tasks | Alur OAuth; middleware sesi; katalog permission; policy engine kecil; layar pengguna dan peran; seed wilayah; layar audit. |
| Deliverables | Login berjalan di development; matriks izin sebagai data yang diuji. |
| Acceptance criteria | Pintu salah ditolak; sesi dicabut langsung mati; setiap route punya deklarasi izin; perubahan peran berlaku pada request berikutnya. |
| Testing | TC-AUTH, TC-AUTHZ, TC-AUDIT; e2e login dengan penyedia palsu. |
| Risks | Susunan peran berubah; salah konfigurasi redirect URI. |
| Kompleksitas | L |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 2A — Prototype Analysis & UI Mapping

| Aspek | Isi |
|---|---|
| Objective | Memetakan prototipe HTML ke kebutuhan, arsitektur, database, dan hak akses yang berlaku. |
| Scope | Daftar layar, design system, inventaris komponen, pemetaan API dan tabel, analisis celah, tinjauan privasi. Hanya dokumen. |
| Prerequisites | Phase 1; prototipe tersedia secara privat. |
| Dependencies (fase) | 1 |
| Deliverables | Dokumen di [docs/07-prototype](../07-prototype/PROTOTYPE_ANALYSIS.md). |
| Acceptance criteria | Setiap layar prototipe punya fase dan status; setiap perbedaan dengan dokumen tercatat; prototipe asli tidak masuk repository. |
| Testing | Pemeriksaan tautan, secret, dan data pribadi pada dokumen. |
| Risks | Spesifikasi asli belum dibandingkan langsung (pemeriksaan terarah tertunda). |
| Kompleksitas | S |
| Definition of Done | Dokumen disetujui pemilik proyek dan digabung ke `development` |

### Phase 2B — UI Foundation

| Aspek | Isi |
|---|---|
| Objective | Aplikasi tampil dengan identitas visual prototipe dan punya dasar tampilan untuk semua fitur. |
| Scope | 2B.1 token desain, 2B.2 komponen bersama, 2B.3 tata letak aplikasi, 2B.3A susunan komponen Atomic Design (perubahan struktur saja), 2B.4A penyelarasan halaman Pengguna serta Kategori & Pilihan dan penataan komponen fitur, 2B.4B penyelarasan landing page publik dengan prototipe HTML (bagian statis; Dampak, Konsultan dengan peta provinsi, kontak, dan pendaftaran hanya tampil dengan data contoh di mode pratinjau, data sungguhan dan fiturnya tetap di Phase 9; implementasi selesai dan tampilan disetujui), 2B.5 verifikasi kualitas: 2B.5A merek dashboard dan perbaikan aksesibilitas; 2B.5B dasar E2E Playwright dan 2B.5C uji tampilan deterministik ditunda; 2B.5D pemeriksaan minimal kesiapan rilis. Rincian di [UI_FOUNDATION_PLAN](../07-prototype/UI_FOUNDATION_PLAN.md). |
| Prerequisites | Phase 2A digabung. |
| Dependencies (fase) | 2A |
| Deliverables | Token di `global.css`, komponen bersama, `AppLayout` baru, dua halaman acuan, uji tampilan Playwright. |
| Acceptance criteria | Halaman acuan sesuai prototipe di 375 px dan 1280 px; kontras sesuai WCAG 2.2 AA; tidak ada perubahan peran, permission, kontrak API, atau skema database; fungsi yang ada tetap berjalan. |
| Testing | `pnpm check`, regresi fungsi manual, uji responsif dan aksesibilitas, Playwright di 2B.5B dan 2B.5C (ditunda; test ditambah bertahap bersama fitur). |
| Risks | Tampilan halaman yang ada berubah; ukuran CSS bertambah. |
| Kompleksitas | M |
| Definition of Done | Setiap sub-fase lewat Pull Request sendiri, disetujui pemilik proyek, dan PROGRESS diperbarui |

### Phase 3 — Consultant Management

| Aspek | Isi |
|---|---|
| Objective | Database Konsultan lengkap sebagai modul contoh untuk modul berikutnya. |
| Scope | CRUD, pencarian, filter, impor, ekspor, foto kecil, status Bersedia, profil sendiri. |
| Prerequisites | Phase 2; Q-13. |
| Dependencies (fase) | 2 |
| Desain | [CONSULTANT_MODULE_DESIGN](../01-architecture/CONSULTANT_MODULE_DESIGN.md) (C2): modul, migration `0005`, izin, izin per kolom, impor dan ekspor CSV, tugas T1–T7 |
| Kemajuan (24 Desember 2026) | T1–T7 selesai, digabung, dan ditinjau. Acceptance criteria belum terbukti di development; itu menunggu deploy pertama. Foto kecil ditunda sampai penyimpanan file di Phase 5. Rinciannya di [PROGRESS](PROGRESS.md) |
| Tasks | Komponen DataTable, FilterBar, DetailDrawer, ImportWizard; pembuatan akun bersama profil; adapter penyimpanan foto sementara memakai versi uji. |
| Deliverables | Modul consultants; komponen tabel bersama. |
| Acceptance criteria | 500 baris bisa diimpor dengan pratinjau; filter gabungan benar; konsultan hanya melihat profilnya; tampilan 375 px rapi. |
| Testing | TC-CRUD, TC-IMPORT, TC-AUTHZ. |
| Risks | Data sumber tidak rapi; CPU saat impor. |
| Kompleksitas | M |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 4 — Member, Client & CRM Management

| Aspek | Isi |
|---|---|
| Objective | Calon klien masuk, dikualifikasi, dan ditindaklanjuti. |
| Scope | Pendaftaran member, Database Member, Data Klien, tahap kanonik, papan CRM, follow up, pengajuan, ringkasan dashboard dasar. |
| Prerequisites | Phase 3; Q-03, Q-05, Q-06, Q-07, Q-14, Q-18, Q-22. |
| Dependencies (fase) | 2, 3 |
| Rencana rinci | [PHASE_4_PLAN](PHASE_4_PLAN.md): keputusan, tahap, matriks izin, dan 16 tugas. Impor dan ekspor klien ditunda (P4-10) |
| Kemajuan (26 Desember 2026) | P4-01 sampai P4-08A Integrated. Berikutnya P4-09 (follow up), lalu [Batch UAT M1](BATCH_UAT_M1.md). Rinciannya di [PROGRESS](PROGRESS.md) |
| Tasks | Form member dengan Turnstile dan persetujuan; kelompok kolom klien; papan CRM; follow up; pemetaan tahap ke portal. |
| Deliverables | Modul clients; portal member minimal untuk pengajuan. |
| Acceptance criteria | Pengajuan pertama membuat satu klien; papan dan portal menunjukkan tahap yang sama; konsultan tidak bisa membuka daftar klien; klien bisa dibuat hanya dengan nama usaha, nama pemilik, dan WA; QA dan Marketing tidak menerima data keuangan lewat jalan apa pun; Manajemen tidak bisa mengubah klien. |
| Testing | TC-CRM, TC-DUP, TC-FIELD, TC-PORTAL. |
| Risks | Pemetaan tahap salah; form publik disalahgunakan. |
| Kompleksitas | L |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 5 — Files, Documents & Notifications

| Aspek | Isi |
|---|---|
| Objective | File, template, email, dan pekerjaan latar yang dibutuhkan semua fase berikutnya. |
| Scope | Outbox, cron, adapter Google, folder klien, unggah dan unduh, template berversi, panduan imbalan, notifikasi lonceng, email. |
| Prerequisites | Phase 4; Q-10 dan Q-21; akun Google lembaga atau akun uji. |
| Dependencies (fase) | 2, 4 |
| Tasks | Outbox runner; Drive dan Gmail adapter; sesi unggah; dokumen berversi; notifikasi; halaman status integrasi. |
| Deliverables | Modul documents dan notifications; platform outbox. |
| Acceptance criteria | Drive mati tidak membatalkan pembuatan klien; job diulang tanpa folder ganda; unduhan tercatat. |
| Testing | TC-INTEG, TC-JOB. |
| Risks | Pilihan akun Google tertunda; kuota email. |
| Kompleksitas | M |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 6 — Project Workspace

| Aspek | Isi |
|---|---|
| Objective | Tim bekerja di dalam proyek dengan akses klien yang terbatas. |
| Scope | Proyek, kode, anggota, delegasi klien, tugas, komentar, lampiran, to-do, penutupan proyek. |
| Prerequisites | Phase 5; Q-08 dan Q-20. |
| Dependencies (fase) | 3, 4, 5 |
| Tasks | Nomor atomik; peran proyek; delegasi per kelompok data; papan tugas; pencabutan akses saat tutup. |
| Deliverables | Modul projects dan client-access. |
| Acceptance criteria | Klien tidak didelegasikan menghasilkan 404; menutup proyek langsung menutup data klien; 50 proyek bersamaan tetap unik. |
| Testing | TC-DELEG, TC-CODE, TC-FIELD, TC-AUTHZ. |
| Risks | Kebocoran data klien (R-03). |
| Kompleksitas | L |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 7 — Assignment, Assessment & QA

| Aspek | Isi |
|---|---|
| Objective | IBC dan Pre-Assessment berjalan dari penugasan sampai lolos QA. |
| Scope | Program berversi, tahap, checklist, penugasan, submit, persetujuan ketua, QA, revisi, kanban, tenggat. |
| Prerequisites | Phase 6; Q-02 dan Q-15. |
| Dependencies (fase) | 5, 6 |
| Tasks | Editor program; mesin transisi; submission berversi; layar QA; peringatan tenggat; sinkron tahap CRM. |
| Deliverables | Modul programs dan assignments. |
| Acceptance criteria | Program bisa digabung tanpa mengubah penugasan lama; revisi menyimpan semua versi; pemeriksa bukan pengirim. |
| Testing | TC-WORKFLOW, TC-DUP, TC-JOB. |
| Risks | Checklist belum siap; alur nyata berbeda dari spesifikasi. |
| Kompleksitas | L |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 8 — Scheduling, Meetings & Minutes

| Aspek | Isi |
|---|---|
| Objective | Jadwal tanpa bentrok, undangan otomatis, dan notulensi. |
| Scope | Ketersediaan, shift, rapat, Calendar, Zoom atau Meet, pengingat, notulensi, kehadiran. |
| Prerequisites | Phase 6; Q-09 dan Q-24; akun rapat. |
| Dependencies (fase) | 5, 6 |
| Tasks | Slot booking; pemilih peserta; tombol Bergabung; adapter rapat; pengingat; format notulensi dan nomor undangan. |
| Deliverables | Modul scheduling. |
| Acceptance criteria | 20 pemesanan bersamaan menghasilkan satu rapat; link hanya untuk undangan; perubahan jadwal mengirim pengingat yang benar. |
| Testing | TC-BOOK, TC-CODE, TC-INTEG, TC-FIELD. |
| Risks | Batas durasi dan host Zoom (R-06). |
| Kompleksitas | L |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 9 — Client Portal & Landing Page

| Aspek | Isi |
|---|---|
| Objective | Klien memantau progres, dan publik melihat layanan lembaga. |
| Scope | Progres, hasil, jadwal klien, landing page, setelan landing, profil publik konsultan. |
| Prerequisites | Phase 7 dan 8; Q-04, Q-19, Q-26. |
| Dependencies (fase) | 4, 7, 8 |
| Tasks | Berbagi hasil; portal; landing statis dengan data cache; persetujuan profil publik; metadata SEO. |
| Deliverables | Modul portal dan landing. |
| Acceptance criteria | Hanya hasil yang dibagikan terlihat; response publik tanpa data pribadi; konsultan tanpa persetujuan tidak tampil. |
| Testing | TC-PORTAL, TC-PUBLIC. |
| Risks | Konten belum siap; data pribadi bocor lewat cache. |
| Kompleksitas | M |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase R — Production Readiness MVP

| Aspek | Isi |
|---|---|
| Objective | Memastikan MVP aman untuk data nyata, lalu go-live. |
| Scope | Uji keamanan, performa, pemulihan, privasi, domain, pelatihan singkat. |
| Prerequisites | Phase 1–9; Q-12 dan Q-25; tinjauan hukum. |
| Dependencies (fase) | 1–9 |
| Tasks | Pemeriksaan OWASP; uji beban; latihan restore; penilaian dampak data pribadi; kebijakan privasi; pemantauan kuota; panduan pengguna. |
| Deliverables | MVP di production. |
| Acceptance criteria | Tidak ada temuan keamanan tinggi; restore berhasil; p95 CPU di bawah 10 ms atau Workers Paid disetujui; dua admin aktif; TD-14 dan TD-15 (papan CRM) lulus UAT di staging, dan TD-18 diperbaiki atau diterima lagi secara tertulis untuk production. |
| Testing | Regression, performa, keamanan, smoke. |
| Risks | Tinjauan hukum terlambat; kuota Free tidak cukup. |
| Kompleksitas | M |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 10 — Project Finance

| Aspek | Isi |
|---|---|
| Objective | Pencatatan uang proyek dan pembagian penghasilan. |
| Scope | Kontrak, termin, biaya, pembagian berversi, persetujuan, pembayaran, rekap, tagihan di portal. |
| Prerequisites | Phase R; Q-16 dan Q-17. |
| Dependencies (fase) | 6, 9 |
| Tasks | Value object Money; sisa terbesar; alur persetujuan; layar anggota dan ketua; rekap konsultan. |
| Deliverables | Modul finance. |
| Acceptance criteria | Total pembagian selalu tepat; anggota hanya melihat bagiannya; perubahan porsi butuh persetujuan. |
| Testing | TC-MONEY, TC-FIELD, TC-DUP. |
| Risks | Skema bagi hasil belum disepakati. |
| Kompleksitas | L |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |

### Phase 11 — Reporting & Extended Features

| Aspek | Isi |
|---|---|
| Objective | Melengkapi fitur yang tidak menahan operasional. |
| Scope | Dashboard visual, peta, tren, kolom tambahan, filter tersimpan, formulir proyek, template tugas, pengumuman, konfirmasi ketersediaan, sumber pendaftaran, PDF notulensi, laporan. |
| Prerequisites | Phase R. |
| Dependencies (fase) | 3–9 |
| Tasks | Metrik harian; peta 38 provinsi; editor kolom dan formulir; ekspor laporan. |
| Deliverables | Modul reporting dan pelengkap. |
| Acceptance criteria | Dashboard di bawah 2.000 rows read per pembukaan; kolom baru tanpa deploy. |
| Testing | TC-FIELD, TC-JOB, TC-CRUD. |
| Risks | Lingkup melebar; rows read naik. |
| Kompleksitas | M |
| Definition of Done | Definition of Done umum di [CODING_STANDARDS](../05-development/CODING_STANDARDS.md), semua acceptance criteria terbukti di development, dan persetujuan pemilik proyek |
