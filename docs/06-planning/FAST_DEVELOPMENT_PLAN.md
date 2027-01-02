# Rencana Pengembangan Cepat

**Status:** strategi, pembagian tugas, dan batch pertama disetujui pemilik proyek 29 Desember 2026. Aturan kerjanya di [GIT_WORKFLOW bagian 7](../05-development/GIT_WORKFLOW.md#7-pemeriksaan-menurut-risiko); dasar kebutuhannya di [audit requirement](../00-discovery/REQUIREMENT_AUDIT_2026_12_29.md).

**Tujuan:** menyelesaikan alur bisnis utuh, dari member mendaftar sampai rekomendasi. Milestone di bawah boleh melintasi fase di [roadmap](IMPLEMENTATION_ROADMAP.md).

## 1. Milestone

UAT, pemasangan development, dan pembaruan dokumen dilakukan sekali per milestone. Tugas berikutnya tidak menunggu milestone selesai, cukup dependency-nya.

| # | Milestone | Requirement | Menahan penutupannya |
|---|---|---|---|
| 1 | Registration & Profiling | CL-01 sampai CL-07, CR-03 | Q-36 (teks persetujuan), Q-61 |
| 2 | Consultation Request | CL-08, CR-01, CR-02, CR-04, CR-05 | Q-62 untuk jalur CIC Care Session; Q-70 |
| 3 | Lead Consultant & Assignment | IAM-06, CR-06, AS-01 sampai AS-04 | Q-60, Q-64 |
| 4 | Scheduling | SC-01, SC-02, AT-01 | Q-65 |
| 5 | Assessment & Document Review | AT-02, AT-03, DOC-01 sampai DOC-05 | Q-60, Q-66, Q-67 |
| 6 | Presentation & Recommendation | AT-04, REC-01 sampai REC-04 | Q-68 |
| 7 | Supporting Features | SC-03, SC-04, CL-09 | Q-46, Q-69 |

## 2. Tugas

Satu tugas, satu pemilik, satu branch, satu worktree. Paling banyak satu tugas implementasi aktif per AI.

| Tugas | Requirement | Pemilik | Level | Branch | Bergantung pada |
|---|---|---|---|---|---|
| **1A** Profil nama dan alamat usaha | CL-02, CL-04 | Codex | 2 | `feature/m1-profil-usaha` | – |
| **2A** Kontrak pengajuan dan migration | CR-04 | Claude | 3 | `feature/m2-pengajuan-kontrak` | – |
| 2B API pengajuan dan integrasi CRM | CR-04 | Claude | 3 | `feature/m2-pengajuan-api` | 1A, 2A |
| 2C Formulir 9 bagian, isian bersyarat, isian awal dari profil, dan status di portal | CL-08, CR-04 | Codex | 2 | `feature/m2-pengajuan-portal` | 1A, 2A, definisi formulir |
| 2D Daftar pengajuan Tim Pusat | CR-05 | Claude | 3 | `feature/m2-daftar-pengajuan` | 2B, Q-63 |
| 1B Sakelar pendaftaran, bawaan tertutup | CL-01 | Codex | 3 | `feature/m1-sakelar-pendaftaran` | – |
| 3B Saringan pemilih konsultan | AS-01 | Claude | 2 | `feature/m3-saring-konsultan` | – |
| 3A Peran Lead Consultant | IAM-06 | Codex | 3 | `feature/m3-lead-consultant` | Q-60 |
| 3C Penerusan dan plotting | CR-06, AS-02 | Claude | 3 | `feature/m3-plotting` | 2D, 3A, 3B |
| 3D Terima atau tolak penugasan | AS-04 | Codex | 3 | `feature/m3-kesediaan` | 3C, Q-64 |

Batch pertama: **1A dan 2A**. 2D naik ke Level 3 karena membutuhkan izin baru untuk membaca kebutuhan klien.

**Nomor migration:** `0015` untuk 2A. `0016` untuk 2D-1 (PR #250). `0017` dan `0018` untuk T1 dan T3 di [sprint Matching & Scheduling](SPRINT_MATCHING_SCHEDULING.md) sejak 2 Januari 2027; 3A dan 3D memakai nomor bebas berikutnya saat dikerjakan. Gender (CL-07) memakai nomor berikutnya sesudah Q-61 dijawab. Nomor baru dicatat di sini sebelum dipakai, dan digabung berurutan.

## 3. Pembagian file

| Area | Pemilik |
|---|---|
| `modules/clients`, `modules/programs`, `modules/projects`, `modules/client-access`, `features/clients`, `features/projects` | Claude |
| `modules/identity`, `session/`, `features/portal`, `features/member-registration`, `features/members`, `features/login` | Codex |
| `packages/contracts/` | Claude. Pengecualian untuk 1A: `members.ts` dipegang Codex sampai PR-nya digabung |
| `app.ts`, `composition-root.ts`, `routes.tsx`, `navigation.ts`, `access.integration.test.ts`, daftar jenis audit | Diubah di commit terakhir; yang digabung kedua mengambil `development` terbaru dulu |
| `package.json`, `pnpm-lock.yaml` | Tidak diubah tanpa persetujuan pemilik proyek |
| `docs/` | Claude, saat milestone ditutup. Codex menulis hasilnya di Pull Request |

## 4. Scope batch pertama

### 1A. Profil nama dan alamat usaha

Kolom `members.business_name` dan `members.business_address` sudah ada, jadi tanpa migration. Requirement 29 Desember 2026 menggantikan ketentuan lama bahwa data usaha hanya diminta saat pengajuan.

- [ ] Member melihat, mengisi, mengubah, dan mengosongkan nama serta alamat usahanya sendiri di Profil.
- [ ] Keduanya opsional. Syarat "profil dasar lengkap" tidak berubah; kewajibannya diputuskan di pengajuan.
- [ ] Isian yang tidak dikirim tidak mengubah nilai lama.
- [ ] Email tetap terkunci. Versi usang dijawab 409. Audit hanya memuat nama kolom, tanpa nilainya.
- [ ] Marketing tetap tidak menerima alamat usaha di Database Member.
- [ ] Gender dan bidang usaha tidak termasuk.

### 2A. Kontrak pengajuan dan migration `0015`

Mengikuti [PHASE_4_PLAN](PHASE_4_PLAN.md) P4-14, Q-07, Q-19, Q-37, dan formulir 37 pertanyaan dari stakeholder (29 Desember 2026).

**Formulir:** seluruh 37 pertanyaan dipertahankan, dalam 9 bagian: identitas pemohon; profil bisnis; manajemen dan operasional; keuangan dan permodalan; akad dan kepatuhan syariah; kebutuhan dan tujuan; preferensi konsultasi; referral; pernyataan persetujuan. Pertanyaan, pilihan jawaban, kewajiban, dan syarat tampil ditulis di kontrak menurut versinya, jadi klarifikasi (Q-70) tidak membutuhkan migration.

- [ ] Tabel `programs` berisi tepat tiga layanan: Konsultasi Awal, Initial Business Check, dan Pre-Assessment.
- [ ] Tabel `consultation_requests` memuat member, klien, layanan, versi formulir, status, dan kunci pencegah kirim ganda per member.
- [ ] Jawaban disimpan **satu baris per bagian**, supaya bagian keuangan dan akad bisa ditutup tanpa ikut dibaca dari database.
- [ ] `clients.member_id` boleh kosong dan unik, jadi satu member paling banyak punya satu klien.
- [ ] Database menolak pengajuan yang klien dan member-nya tidak berpasangan.
- [ ] Izin `portal.requests` cakupan `own` hanya untuk Member. Tidak ada izin baru untuk peran lain, termasuk Lead Consultant.
- [ ] Kontrak isian menolak member, klien, status, dan pembuat yang dikirim dari luar, serta jawaban untuk pertanyaan yang tidak dikenal atau sedang tidak tampil.
- [ ] Naik dari `0014` dengan data contoh tidak mengubah data lama.
- [ ] Tidak ada endpoint atau layar baru. Itu bagian 2B dan 2C.

**Berbeda dari rancangan tabel:** kebutuhan, tanggal, dan shift pilihan menjadi jawaban formulir; `programs` tanpa kolom alur assessment (Phase 7).

### 2B. API pengajuan dan integrasi CRM

Dimulai sesudah 1A, 2A, dan definisi formulir digabung.

| Endpoint | Izin | Jawaban |
|---|---|---|
| `GET /api/v1/portal/requests` | `portal.requests` cakupan `own` | `ownRequestsResponseSchema` |
| `POST /api/v1/portal/requests` | sama | `requestSavedResponseSchema`: 201 baru, 200 kiriman ulang |

- [ ] Ditolak bila profil dasar belum lengkap, belum ada persetujuan pemrosesan data yang berlaku, atau versi formulirnya bukan yang terbaru.
- [ ] Jawaban diperiksa `checkRequestAnswers`. Kesalahannya dikirim per isian memakai kunci pertanyaan, supaya layar bisa membuka bagian yang benar.
- [ ] Pengajuan pertama membuat satu klien di tahap Lead masuk dengan sumber "Pendaftaran member"; berikutnya memakai klien yang sama. Dua kiriman bersamaan tetap menghasilkan satu klien.
- [ ] Klien, riwayat tahap, pengajuan, jawaban, dan audit disimpan dalam satu batch.
- [ ] Ke data klien hanya disalin nama usaha, nama pemilik, WA, dan kota. Jawaban lain, terutama keuangan dan akad, tetap di pengajuan.
- [ ] Audit dan log tidak memuat jawaban. Data member lain dijawab 404.
- [ ] Langkah di portal sama dengan tahap di papan CRM.

### 2C. Formulir dan status di portal

Memakai `currentConsultationForm`, `requestSectionTitles`, `visibleQuestions`, dan `checkRequestAnswers` dari kontrak; pertanyaan tidak ditulis ulang di layar.

- [ ] Memilih layanan (Q-37), lalu sembilan bagian. Isian awal diambil dari profil dan tetap bisa diubah.
- [ ] Jawaban isian yang tersembunyi tidak ikut dikirim, karena server menolaknya.
- [ ] Jawaban hanya disimpan di memori halaman, tidak di penyimpanan browser. Penyimpanan otomatis belum dibuat.
- [ ] Bagian Persetujuan menjelaskan bahwa pernyataan nomor 37 bukan persetujuan pemrosesan data pribadi.

## 5. Ditunda

Optimasi CI, `CODEOWNERS`, pemisahan ruleset, dan auto-merge. Selama itu semua Pull Request digabung manual oleh pemilik proyek. `DEPLOY_STAGING` tetap `false`.
