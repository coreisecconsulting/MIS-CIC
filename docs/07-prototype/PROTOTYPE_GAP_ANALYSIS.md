# Prototype Gap Analysis

**Status:** final untuk Phase 2A (22 Desember 2026). Temuan dan usulan tetap berstatus usulan kecuali tercantum di tabel keputusan tetap · Pemeriksaan terhadap spesifikasi asli belum dilakukan (bagian 8)

Dokumen ini mencatat perbedaan antara prototipe dan dokumen yang berlaku: spesifikasi (lewat [REQUIREMENTS_ANALYSIS](../00-discovery/REQUIREMENTS_ANALYSIS.md)), ADR, ERD, dan [AUTHORIZATION_MATRIX](../03-security/AUTHORIZATION_MATRIX.md). **Tidak ada yang diputuskan di sini.** Setiap temuan punya usulan penanganan yang berlaku sampai pemilik proyek memutuskan lain.

Aturan penanganan sementara:

1. ADR berstatus `accepted` menang atas prototipe.
2. Untuk hak akses, matriks dan peran yang ada di kode tetap berlaku. Tidak ada peran atau izin yang diubah, ditambah, digabung, atau dihapus (instruksi pemilik proyek, 22 Desember 2026).
3. Untuk tampilan, prototipe menjadi acuan utama.
4. Bila prototipe berbeda dengan spesifikasi soal aturan bisnis, spesifikasi berlaku dan perbedaannya ditanyakan.

### Keputusan tetap dari pemilik proyek (22 Desember 2026)

Keputusan ini **sudah disetujui** dan berbeda kedudukannya dari temuan dan usulan di bawah.

| No | Keputusan |
|---|---|
| K-01 | Phase 2A dan usulan Phase 2B (UI Foundation) disetujui secara prinsip |
| K-02 | Semua peran dan permission yang ada dipertahankan; arsitektur otorisasi tidak diubah |
| K-03 | Clean Architecture dan arsitektur frontend yang ada dipertahankan |
| K-04 | Tailwind CSS yang ada menjadi framework styling utama, dengan konfigurasi `@theme` |
| K-05 | Tidak ada framework UI baru; dependency production baru butuh persetujuan |
| K-06 | Mode gelap ditunda |
| K-07 | Perubahan skema database dan endpoint baru ditunda sampai fase fitur terkait |
| K-08 | Prototipe asli tetap privat |
| K-09 | Koreksi rujukan ADR-0008 di CLAUDE.md disetujui secara prinsip; teksnya ditinjau dulu (bagian 4) |
| K-10 | Playwright dipakai sebagai devDependency di Phase 2B, dipasang di sub-fase pengujian, bukan di branch dokumentasi |
| K-11 | V-01 sampai V-10 disetujui; V-04 memakai pilihan b. Ketentuan implementasi di UI_DESIGN_SYSTEM bagian 7.1 |
| K-12 | Rencana 2B.1 sampai 2B.5 disetujui; satu branch dan satu Pull Request per sub-fase, masing-masing dari `development` terbaru |
| K-13 | Koreksi rujukan ADR-0008 di CLAUDE.md disetujui dan diterapkan (bagian 4) |
| K-14 | Phase 2A dan 2B dicatat di IMPLEMENTATION_ROADMAP tanpa mengubah fase lain |
| K-15 | Logo CORe ISEC belum boleh masuk repository publik; tata letak memakai merek berbentuk teks |
| K-16 | Data prototipe asli diperlakukan sebagai berpotensi sensitif; salinan bersih boleh dibuat secara lokal dan belum boleh di-commit sebelum ditinjau |
| K-17 | Pola nama file prototipe asli ditambahkan ke `.gitignore`; `.git/info/exclude` lokal dipertahankan. CI secret scanning, perluasan pre-commit hook, `scripts/`, `.github/`, dan setelan GitHub ditunda sebagai perbaikan keamanan terpisah |
| K-18 | Q-28 sampai Q-32 tetap terbuka; rekomendasinya dicatat sebagai proposed dan tidak menahan Phase 2B |

**Yang tidak berubah status karena persetujuan ini:** AUTHORIZATION_MATRIX tetap `proposed`, ADR-0008 tetap `proposed`, dan semua usulan skema (bagian 5) serta endpoint bertanda `*` tetap ditunda sampai fase fiturnya.

## 1. Temuan di luar prototipe

| ID | Temuan | Bukti | Usulan |
|---|---|---|---|
| D-01 | File spesifikasi `Spesifikasi Sistem — Dashboard CORe ISEC Consulting (v0.1).md` tidak ada di folder kerja maupun di repository | `git ls-files` dan pencarian folder, 22 Desember 2026 | **Keterbatasan:** prototipe **belum** dibandingkan langsung dengan spesifikasi asli. Analisis memakai REQUIREMENTS_ANALYSIS dan INITIAL_PROMPT; rujukan bab (misalnya 4.12) dikutip dari REQUIREMENTS_ANALYSIS. Pemeriksaan terarah di bagian 8 tetap menjadi pekerjaan tertunda |
| D-02 | CLAUDE.md menyebut "ADR-0008, matriks hak akses". ADR-0008 sebenarnya **Satu daftar tahap klien kanonik** | `docs/01-architecture/adr/ADR-0008-canonical-crm-stages.md` | Koreksi di bagian 4. Tidak diubah tanpa izin |
| D-03 | Tidak ada ADR tentang matriks hak akses. Matriks berada di `AUTHORIZATION_MATRIX.md` dengan status `proposed`. ADR terdekat adalah [ADR-0006](../01-architecture/adr/ADR-0006-sessions-in-d1.md) (`accepted`), yang menyimpan sesi dan izin di D1 | Daftar ADR di `adr/README.md` | Rujukan yang benar untuk otorisasi: AUTHORIZATION_MATRIX (proposed) dan ADR-0006 (accepted, hanya penyimpanan) |
| D-04 | Deskripsi PR #2 menulis "Matriks hak akses (ADR-0008) masih berstatus usulan". Kesalahan yang sama dengan D-02 | PR #2, sudah digabung | Tidak bisa diubah lewat commit. Cukup dicatat; PR berikutnya memakai rujukan yang benar |

## 2. Prototipe dibandingkan dengan dokumen

| ID | Topik | Prototipe | Dokumen yang berlaku | Dampak | Usulan sementara | Kelas |
|---|---|---|---|---|---|---|
| G-01 | Peran Tim Pusat | Satu pengguna "Operasional" melihat dan melakukan semuanya | Lima peran Tim Pusat dengan hak berbeda | Tinggi | Lihat A-01 | REQUIRES_CLARIFICATION |
| G-02 | Tahap klien | 10 tahap tanpa `extended_engagement`. Kolom papan "Pendampingan lanjutan" berisi klien bertahap **Selesai**. Portal punya 8 langkah termasuk "Pendampingan lanjutan" | Q-05: 11 tahap kanonik; `completed` tidak tampil di papan ([ADR-0008](../01-architecture/adr/ADR-0008-canonical-crm-stages.md), proposed) | Tinggi | Ikuti pemetaan Q-05 sampai dijawab; tambahkan pertanyaan Q-28 | BLOCKED |
| G-03 | Penugasan dan delegasi | Penugasan dibuat tanpa proyek (`CIC-P-…`), dan delegasi bisa diberikan dari detail klien tanpa proyek | [ADR-0007](../01-architecture/adr/ADR-0007-assignment-belongs-to-project.md) `accepted`: penugasan selalu di dalam proyek. `client_delegations.project_id` wajib | Tinggi | Ikuti ADR-0007. Form Penugasan dan Delegasi meminta proyek. Tampilan prototipe dipertahankan, ditambah satu pilihan proyek | REQUIRES_CLARIFICATION (tampilan) |
| G-04 | Tahap verifikasi | 11 kolom: Penugasan sampai Selesai | Spesifikasi 4.3: alur 10 tahap | Rendah | Tahap disimpan di `workflow_stages`, jadi jumlahnya bisa diatur. Daftar akhir ditanyakan bersama Q-15 | REQUIRES_CLARIFICATION |
| G-05 | Persetujuan ketua dan checklist QA | Submit langsung ke QA. QA memutuskan Lolos atau Revisi untuk keseluruhan | BR-07 dan FR-ASG-02: ketua menyetujui sebelum QA. FR-QA-01: QA per butir checklist | Tinggi | Ikuti spesifikasi. Tambahkan langkah "Disetujui ketua" dan layar QA per butir dengan gaya prototipe | REQUIRES_CLARIFICATION |
| G-06 | Tahap proyek | Proyek memakai 11 tahap verifikasi (`p.st`) | `projects.status`: preparation, running, on_hold, completed, cancelled | Sedang | Tahap ditampilkan dari penugasan di proyek itu, bukan disimpan dua kali | REQUIRES_CLARIFICATION |
| G-07 | Peran di proyek | Ketua Proyek, Konsultan Pusat, Konsultan Daerah. PIC ditulis terpisah; QA proyek tidak ada | `project_members.project_role`: lead, pic, consultant, qa | Sedang | Pakai empat peran ERD. "Pusat" atau "Daerah" ditampilkan sebagai keterangan, bukan peran. Tanyakan arti "Konsultan Pusat" (Q-29) | REQUIRES_CLARIFICATION |
| G-08 | Formulir calon klien tanpa akun | Link per sumber membuat calon klien langsung | Q-07: usulan wajib akun member; FR-CLI-04 Post | Sedang | Tetap tertahan Q-07 | BLOCKED |
| G-09 | Email saat daftar dan masuk | Email Google diketik | GAP-16: masuk Google dahulu, email terkunci | Sedang (keamanan) | Ikuti GAP-16. Tampilan dua tab dipertahankan; isian email diganti tombol "Masuk dengan Google" | PROTOTYPE_ONLY (isian email) |
| G-10 | Notulen | Bisa lebih dari satu orang | `meeting_minutes.note_taker_user_id` hanya satu | Rendah | Tanyakan (Q-30). Sementara satu notulen | REQUIRES_CLARIFICATION |
| G-11 | Konsultan di landing page | Semua yang Bersedia tampil kecuali dimatikan Tim Pusat | Q-04: usulan tampil hanya setelah konsultan menyetujui | Tinggi (UU PDP) | Tetap tertahan Q-04. Sakelar Tim Pusat dipertahankan untuk menyembunyikan | BLOCKED |
| G-12 | Hari libur | Jumat 25 Desember ditandai libur dan tidak bisa dijadwalkan | ERD tidak punya data hari libur | Sedang | Usulan skema di bagian 5 (S-01) | NOT_IMPLEMENTED |
| G-13 | To-do Tim Pusat | Satu daftar bersama untuk semua Tim Pusat | Matriks bagian 4: to-do milik pribadi, tidak bisa dilihat siapa pun | Sedang (privasi) | Ikuti matriks: to-do per pengguna | PROTOTYPE_ONLY (daftar bersama) |
| G-14 | Simulasi imbalan | Kalkulator di halaman Imbalan | FR-FIN-04 masih Usulan (opsional) | Rendah | Tidak dibangun sampai disetujui. Halaman Imbalan dibangun tanpa kotak Simulasi | REQUIRES_CLARIFICATION |
| G-15 | Mode gelap | Otomatis mengikuti setelan perangkat | Tidak diatur di spesifikasi | Rendah | **Diputuskan (K-06):** ditunda | Selesai |
| G-16 | Daftar peran di Pengaturan | Menampilkan "Keuangan" dan "Konsultan Daerah" | Kode: enam peran tanpa Keuangan. Keuangan masih Usulan (Q-01) | Rendah | Tidak ada peran yang ditambah. Daftar peran dibaca dari server | REQUIRES_CLARIFICATION |
| G-17 | Pendampingan lanjutan | Frekuensi follow up per klien ("Setiap bulan") | FR-CRM-02 Post; ERD belum punya kolom frekuensi | Rendah | Dibahas saat Phase 11 | NOT_IMPLEMENTED |
| G-18 | Tindakan tanpa konfirmasi | Cabut delegasi, keluarkan anggota, nonaktifkan member langsung terjadi | Prinsip aman di CODING_STANDARDS | Sedang | Tambahkan `ConfirmDialog` (perubahan perilaku kecil, bukan desain ulang) | Rekomendasi |

## 3. Temuan otorisasi

Semua temuan ini dicatat untuk pembahasan berikutnya. **Matriks, peran, dan izin tidak diubah.** Bila prototipe memperlihatkan data lebih luas daripada matriks, implementasi mengikuti matriks.

| ID | Prototipe | Matriks yang berlaku | Akibat bagi tampilan |
|---|---|---|---|
| A-01 | Semua menu Tim Pusat tampil untuk satu pengguna | Menu dan data dibatasi per peran (matriks bagian 2) | Menu dibentuk dari izin, seperti `navigation.ts` sekarang. QA dan Marketing melihat lebih sedikit menu daripada prototipe |
| A-02 | Tim Pusat memutuskan QA (Periksa, Lolos, Revisi) | Persetujuan QA hanya peran QA; pemeriksa bukan pengirim | Tombol QA hanya untuk peran QA, dan disembunyikan bagi pengirim |
| A-03 | Rekap imbalan semua konsultan terlihat Tim Pusat | Penghasilan semua anggota: Super Admin, Manajemen (P), Operasional (L); QA dan Marketing tidak | Kotak rekap tidak tampil untuk QA dan Marketing |
| A-04 | Detail klien menampilkan omzet dan kontak ke Tim Pusat | QA dan Marketing: nilai spesifikasi berlaku, ada usulan pembatasan (Q-03) | Kolom ditampilkan sesuai jawaban server; UI tidak menebak |
| A-05 | Ekspor klien tersedia untuk Tim Pusat | Ekspor klien: Super Admin, Manajemen*, Operasional; Marketing usulan tidak (Q-22) | Tombol Ekspor tampil hanya bila izinnya ada |
| A-06 | Konsultan "Klien Saya" melihat kelompok data yang dicentang | Sama (BR-01), tetapi delegasi terikat proyek dan berakhir saat proyek selesai | Sesuai, dengan G-03 |
| A-07 | Link rapat untuk peserta dan pengelola; lainnya melihat "Hanya untuk peserta" | BR-12 | Sesuai. Server tidak mengirim link ke yang bukan peserta |
| A-08 | Member melihat nilai kontrak dan termin miliknya | Klien: nilai kontrak dan termin L (miliknya) | Sesuai |
| A-09 | Anggota proyek melihat "Bagian Anda" saja; ketua dan Tim Pusat melihat pembagian | BR-08 dan jaminan wajib 2 | Sesuai. Query dibatasi di server |
| A-10 | Visibilitas hanya diatur dengan menyembunyikan menu | Deny by default di server; di luar scope dijawab 404 | UI tetap menyembunyikan, tetapi bukan pengaman |

Rekomendasi tambahan (tidak dikerjakan): evaluasi kelompok izin yang bisa diatur ditunda sesuai instruksi pemilik proyek.

## 4. Koreksi rujukan ADR-0008 di CLAUDE.md (disetujui dan diterapkan 22 Desember 2026)

| Aspek | Isi |
|---|---|
| Rujukan yang keliru | CLAUDE.md, bagian "Status proyek", baris 9: `` - ADR berstatus `accepted` berlaku. Yang `proposed` (ADR-0008, matriks hak akses) jangan disebut sudah disetujui. `` |
| Rujukan yang benar | `` - ADR berstatus `accepted` berlaku. Yang `proposed` jangan disebut sudah disetujui: ADR-0008 (satu daftar tahap klien) dan `docs/03-security/AUTHORIZATION_MATRIX.md` (matriks hak akses, belum ada ADR-nya). `` |
| Dokumen pendukung | [ADR-0008](../01-architecture/adr/ADR-0008-canonical-crm-stages.md): judul "Satu daftar tahap klien kanonik", status proposed. [adr/README](../01-architecture/adr/README.md): daftar 12 ADR, tidak ada yang membahas matriks hak akses. [AUTHORIZATION_MATRIX](../03-security/AUTHORIZATION_MATRIX.md): status proposed. [ADR-0006](../01-architecture/adr/ADR-0006-sessions-in-d1.md): accepted, hanya mengatur penyimpanan sesi dan izin di D1 |
| Dampak koreksi | Hanya memperbaiki rujukan. Status kedua dokumen tetap proposed. Tidak ada isi otorisasi, peran, izin, atau keputusan ADR yang berubah. Manfaatnya, sesi Claude berikutnya tidak lagi menganggap ADR-0008 berisi matriks hak akses |
| Yang tidak diubah | Isi ADR-0008, isi matriks, kode, dan bagian lain CLAUDE.md |
| Cara menerapkan | Diterapkan di branch `feature/prototype-analysis` bersama dokumen Phase 2A |

## 5. Celah skema database (usulan, tidak dijalankan)

Tidak ada migration yang dibuat. Semua usulan memakai migration baru; migration lama tidak diubah.

| ID | Skema sekarang | Celah | Usulan | Alasan | Dampak | Migration | Risiko |
|---|---|---|---|---|---|---|---|
| S-01 | Tidak ada data hari libur | Prototipe menutup jadwal pada hari libur | Tabel `holidays (on_date TEXT PRIMARY KEY, label TEXT NOT NULL, created_by, created_at)` milik modul scheduling | Penjodohan sesi tidak boleh jatuh di hari libur | Satu tabel kecil; dibaca per pekan dengan index primary key | Tambah tabel di Phase 8 | Rendah |
| S-02 | `meeting_minutes.note_taker_user_id` tunggal | Prototipe membolehkan beberapa notulen | Bila Q-30 dijawab "beberapa": tabel `meeting_note_takers (minutes_id, user_id)` | Mengikuti jawaban | Kolom lama tetap, diisi notulen utama | Phase 8 | Rendah |
| S-03 | Tidak ada frekuensi follow up | Prototipe menyimpan "Setiap bulan" per klien | Kolom `clients.followup_interval_days INTEGER` | FR-CRM-02 | Kolom nullable | Phase 11 | Rendah |
| S-04 | Persetujuan konsultan tampil di landing | Q-04 belum dijawab; ERD hanya punya `is_hidden_on_landing` | Bila jawaban "setelah menyetujui": catat di `consent_records` dengan tujuan `landing_profile` | UU PDP | Tanpa tabel baru | Phase 9 | Sedang, bila salah tafsir |

Tidak ditemukan celah untuk: kecamatan dan logo member (`members.district_name`, `logo_file_id`), kelayakan klien (`clients.qualification`), kode sumber (`intake_sources`), shift (`consultation_shifts`), setelan landing (`app_settings`), to-do (`personal_todos`), dan notulensi berformat (`meeting_minute_items`).

## 6. Pertanyaan Q-28 sampai Q-32

Ringkasannya juga ada di [OPEN_QUESTIONS](../00-discovery/OPEN_QUESTIONS.md). Semua tetap **terbuka**; rekomendasi di bawah hanya proposed dan tidak diimplementasikan sebelum fase terkait dan persetujuan pemilik bisnis. Tidak satu pun menahan Phase 2B, karena 2B hanya mengubah tampilan halaman yang sudah ada.

### Q-28 — Kolom "Pendampingan lanjutan" di papan CRM

- **Konteks bisnis.** Spesifikasi punya tiga daftar tahap klien (GAP-02). Q-05 mengusulkan 11 tahap kanonik, dengan `extended_engagement` sebagai tahap tersendiri dan `completed` tidak tampil di papan. Prototipe tidak punya tahap "pendampingan lanjutan"; kolom papan dengan nama itu berisi klien yang sudah **Selesai**. Portal klien di prototipe tetap punya langkah "Pendampingan lanjutan".
- **Pilihan dan dampaknya.**
  - a) Ikuti pemetaan Q-05. Pendampingan lanjutan menjadi tahap aktif dengan follow up rutin (FR-CRM-02), dan klien selesai keluar dari papan. Papan, portal, dan laporan memakai satu arti yang sama.
  - b) Ikuti prototipe. Klien selesai tetap terlihat di kolom "Pendampingan lanjutan". Lebih sederhana, tetapi "selesai" dan "masih didampingi" tercampur, sehingga laporan klien aktif bisa salah.
  - c) Daftar lain sesuai praktik tim.
- **Rekomendasi (proposed, 22 Desember 2026):** a. Status pertanyaan: **terbuka**.
- **Menahan 2B:** tidak. Menahan Phase 4 (CRM) dan persetujuan ADR-0008.

### Q-29 — Arti "Konsultan Pusat" dan "Konsultan Daerah" di tim proyek

- **Konteks bisnis.** Prototipe memberi anggota proyek peran Ketua Proyek, Konsultan Pusat, atau Konsultan Daerah, dan PIC Pusat ditulis terpisah. ERD memakai empat peran proyek: lead, pic, consultant, qa.
- **Pilihan dan dampaknya.**
  - a) Hanya keterangan asal konsultan. Peran proyek tetap empat; "Pusat/Daerah" ditampilkan sebagai label dari profil. Tanpa perubahan skema atau hak akses.
  - b) Peran proyek yang haknya berbeda. Perlu nilai `project_role` baru dan baris baru di matriks bagian 3, padahal peran dan izin sedang dikunci (K-02).
- **Rekomendasi (proposed, 22 Desember 2026):** a. Status pertanyaan: **terbuka**.
- **Menahan 2B:** tidak. Menahan Phase 6.

### Q-30 — Jumlah notulen per rapat

- **Konteks bisnis.** Prototipe membolehkan beberapa notulen per rapat. ERD hanya menyimpan satu (`meeting_minutes.note_taker_user_id`). BR-14 membatasi siapa yang boleh menulis.
- **Pilihan dan dampaknya.**
  - a) Satu notulen. Sesuai ERD, tanpa tabel baru. Bila notulen berhalangan, ketua rapat atau Tim Pusat menulis.
  - b) Beberapa notulen. Butuh tabel `meeting_note_takers` (S-02) dan pemeriksaan izin per orang.
- **Rekomendasi (proposed, 22 Desember 2026):** a, dengan dukungan revisi notulensi bila diperlukan (riwayat perubahan oleh yang berhak menulis menurut BR-14). Status pertanyaan: **terbuka**.
- **Menahan 2B:** tidak. Menahan Phase 8.

### Q-31 — Daftar tahap verifikasi dan letak persetujuan ketua

- **Konteks bisnis.** Spesifikasi 4.3 menyebut alur 10 tahap; prototipe punya 11 kolom. BR-07 dan FR-ASG-02 mewajibkan ketua menyetujui hasil sebelum QA, tetapi prototipe tidak punya langkah itu.
- **Pilihan dan dampaknya.**
  - a) Ikuti daftar 10 tahap spesifikasi. Perlu dicocokkan dengan kolom prototipe satu per satu.
  - b) Pakai 11 kolom prototipe, ditambah langkah "Disetujui ketua" di antara Submit dan QA Pusat. Tampilan papan mengikuti prototipe; aturan BR-07 terpenuhi.
  - Karena tahap disimpan di `workflow_stages` per versi program, kedua pilihan tidak mengubah skema.
- **Rekomendasi (proposed, 22 Desember 2026):** pertahankan spesifikasi yang berlaku (pilihan a) sampai keputusan bisnis disetujui. Kolom prototipe tidak dipakai sebagai acuan aturan. Status pertanyaan: **terbuka**.
- **Menahan 2B:** tidak. Menahan Phase 7.

### Q-32 — Pengelolaan hari libur

- **Konteks bisnis.** Prototipe menutup jadwal pada hari libur. ERD belum menyimpan hari libur.
- **Pilihan dan dampaknya.**
  - a) Tim Pusat mengisi manual di Pengaturan. Sederhana, butuh satu tabel kecil (S-01), dan tergantung ketelitian admin.
  - b) Diisi dari daftar resmi libur nasional dan cuti bersama tiap tahun. Lebih lengkap, tetapi butuh sumber data resmi dan proses impor tahunan.
- **Rekomendasi (proposed, 22 Desember 2026):** a. Status pertanyaan: **terbuka**.
- **Menahan 2B:** tidak. Menahan Phase 8.

## 7. Blocker Phase 2B

Phase 2B hanya mengganti token desain, melengkapi komponen bersama, menyesuaikan `AppLayout`, dan menyelaraskan halaman Pengguna serta Kategori & Pilihan. Tidak ada aturan bisnis, data, atau hak akses yang berubah. Karena itu hampir semua pertanyaan bisnis **tidak** menahan 2B.

| Hal | Menahan 2B? | Alasan |
|---|---|---|
| Persetujuan V-01 sampai V-10 | Selesai (K-11) | - |
| Pilihan V-04 | Selesai: pilihan b (K-11) | - |
| Persetujuan rencana 2B ([UI_FOUNDATION_PLAN](UI_FOUNDATION_PLAN.md) bagian 4) | Selesai (K-12) | - |
| Logo CORe ISEC | Selesai: belum diizinkan, merek berbentuk teks (K-15) | - |
| Pull Request Phase 2A digabung ke `development` | **Ya** | Phase 2B dimulai dari `development` yang sudah memuat dokumen ini |
| Q-01 (susunan peran Tim Pusat) | Tidak | 2B tidak mengubah peran; menu tetap dibentuk dari izin yang ada |
| Q-03, Q-22 (data klien untuk QA dan Marketing) | Tidak | Data klien belum ada di 2B |
| Q-04 (konsultan di landing) | Tidak | Landing page tidak termasuk 2B |
| Q-05, Q-28 (tahap klien) | Tidak | CRM belum ada di 2B |
| Q-07 (formulir tanpa akun) | Tidak | Fitur Phase 4 atau 11 |
| Q-09 (akun rapat) | Tidak | Fitur Phase 8 |
| Q-11 (masa sesi) | Tidak | Sudah memakai usulan sementara di kode; tidak disentuh |
| Q-13 (daftar expertise) | Tidak | Menahan Phase 3, bukan 2B |
| Q-15, Q-31 (checklist dan tahap verifikasi) | Tidak | Fitur Phase 7 |
| Q-29, Q-30, Q-32 | Tidak | Fitur Phase 6 dan 8 |
| Spesifikasi asli (D-01) | Tidak | Batas 860 px sudah tercatat dari spesifikasi 4.21 lewat REQUIREMENTS_ANALYSIS; pemeriksaan ulang di bagian 8 tidak mengubah 2B kecuali ditemukan aturan tampilan lain |
| Playwright | Tidak | 2B bisa diverifikasi tanpa Playwright; uji tampilan otomatis menyusul setelah disetujui |

## 8. Pemeriksaan terarah terhadap spesifikasi asli (tertunda)

**Keterbatasan yang berlaku:** sampai pemeriksaan ini selesai, dokumen Phase 2A **tidak** boleh disebut sudah diverifikasi langsung terhadap spesifikasi asli.

Dikerjakan setelah pemilik proyek menyediakan file spesifikasi. Hanya bagian yang menyentuh temuan analisis ini yang dibaca ulang; analisis lain tidak diulang. Hasilnya ditambahkan sebagai kolom "Hasil" di tabel ini.

| No | Bagian spesifikasi | Yang dicocokkan | Temuan terkait |
|---|---|---|---|
| 1 | Tautan prototipe di spesifikasi | Apakah prototipe yang dianalisis sama dengan yang ditautkan, atau versi yang lebih baru | Seluruh dokumen |
| 2 | 2.1 dan 2.2 | Daftar peran dan matriks: apakah ada aturan tampilan per peran Tim Pusat yang dicontohkan prototipe | A-01–A-05, G-16 |
| 3 | 4.1 dan 4.16 | Isi Beranda Pusat dan Beranda Konsultan | C-01, K-01 |
| 4 | 4.2 dan 4.15 | Kolom konsultan, filter, impor, foto, status Bersedia | C-03–C-06, K-02 |
| 5 | 4.3 dan 4.12 | Jumlah dan nama tahap verifikasi, persetujuan ketua, peran proyek, tab Ruang Proyek | G-04–G-07, Q-29, Q-31 |
| 6 | 4.4, 4.13, 4.18 | Tiga daftar tahap klien dan kolom papan CRM | G-02, Q-28 |
| 7 | 4.5 dan 4.24 | Formulir calon klien dan pendaftaran member | G-08, G-09 |
| 8 | 4.6 | Shift, hari libur, batas Zoom | G-12, Q-32 |
| 9 | 4.14 | To-do pribadi | G-13 |
| 10 | 4.17 dan 4.23 | Profil konsultan di landing page | G-11 |
| 11 | 4.21 | Aturan tampilan HP dan menu bawah | V-06–V-08, 2B.3 |
| 12 | 4.25 | Notulen dan format nomor undangan | G-10, Q-30 |
| 13 | 10.3 dan bagian lain tentang tampilan | Ketentuan warna, merek, huruf, atau aksesibilitas | UI_DESIGN_SYSTEM |
