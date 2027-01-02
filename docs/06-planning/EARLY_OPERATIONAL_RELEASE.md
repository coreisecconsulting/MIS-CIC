# Early Operational Release (EOR)

**Status:** disetujui pemilik proyek 26 Desember 2026 sebagai milestone sebelum [MVP Operasional](MVP_SCOPE.md) · **Belum mengizinkan** pemasangan, rilis, atau data asli

EOR membuka bagian internal aplikasi lebih dulu untuk Tim Pusat. **Yang diubah hanya satu syarat:** Phase 1 sampai 9 tidak harus selesai, dan hanya untuk EOR. Pemeriksaan keamanan, privasi, integritas data, pemulihan, dan kesiapan rilis tetap berlaku seluruhnya. MVP Operasional tetap menunggu Phase R lengkap.

## 1. Lingkup

| Termasuk | Tidak termasuk; tetap mengikuti roadmap |
|---|---|
| Halaman depan dan login Google | Pendaftaran member dan portal klien |
| Pengguna, peran, dan hak akses | Delegasi klien (Phase 6) |
| Kategori & Pilihan | Assessment, penugasan, dan QA |
| Riwayat Aktivitas | Keuangan |
| Konsultan, termasuk Profil Saya | Email, Google Drive, kalender, dan Zoom |
| Klien, papan CRM, dan follow up internal (P4-09) | Impor dan ekspor klien (P4-10), pengingat di Beranda (P4-15) |

### Keputusan peluncuran operasional, 31 Desember 2026

Keputusan pemilik proyek. **Berlaku di atas** keputusan lama yang berbeda, di dokumen ini maupun di dokumen sprint.

| Fitur di production | Keputusan |
|---|---|
| Impor massal Klien, Konsultan, Pengguna, Member, serta Kategori & Pilihan | **Dibuka** untuk peran yang berwenang. Dari utang yang dulu menahannya hanya TD-06 yang menyangkut impor |
| Ekspor massal konsultan | **Tertutup**, backlog. Menunggu TD-04, TD-07, TD-09, dan INC-01 |
| Pengajuan konsultasi | **Tertutup** sampai pengelolaan pengajuan untuk Tim Pusat selesai (Q-63) |
| Direktori konsultan publik | Semula: tidak menampilkan data asli sampai ada mekanisme persetujuan konsultan. **Diperbarui 31 Desember 2026 (Q-04):** tampil otomatis tanpa persetujuan per konsultan. Gerbangnya di production tetap **tertutup** sampai ada izin tertulis |
| Pendaftaran Member | Dibuka lagi sesudah rilis stabil, **hanya untuk peserta pilot yang diundang** |
| Pembatasan alamat IP sementara di WAF | Dipersempit sesudah rilis stabil, supaya pengguna bisa masuk dari mana saja. Pembatasan pendaftaran pilot dan proteksi lain tetap |
| INC-01 | Tetap **OPEN** |

Setiap rilis dan perubahan WAF tetap butuh izin tertulis tersendiri.

**Q-25 (email pengirim) belum berlaku**, selama tidak ada fitur yang mengirim email.

### Pendaftaran Member selama rilis, 2 Januari 2027

Keputusan pemilik proyek: pendaftaran Member di production **tetap terbuka**, termasuk selama backup dan pemasangan. Ini menggantikan syarat lama bahwa pendaftaran ditutup dulu.

- **Aturan WAF tidak ikut berubah.** Pengiriman formulir dari luar alamat yang dikecualikan tetap diblokir. Melepasnya butuh izin tertulis sendiri dan perubahan `scripts/production-policy.mjs`.
- **Backup tetap menuntut production tidak dipakai.** Login atau pendaftaran selama ekspor menggagalkannya.
- **Rollback Worker tidak menghapus Member baru.** Memulihkan database dari backup menghilangkan Member yang mendaftar sesudahnya beserta persetujuannya, dan pendaftaran langsung terbuka lagi.

## 2. Dua gerbang

| Gerbang | Target | Terbuka bila |
|---|---|---|
| **A. Siap teknis** | 7–8 Januari 2027 | Semua baris bagian 3 bertanda A terpenuhi, dan pemilik proyek menyetujui rilisnya |
| **B. Data asli** | 11–15 Januari 2027, sementara | Gerbang A, semua baris bertanda B, dan izin tertulis pemilik proyek |

Di antara kedua gerbang, production tidak menerima data bisnis, asli maupun fiktif. Sesudah gerbang B, mulai dari Super Admin dan 2 atau 3 pengguna, lalu seluruh tim sesudah beberapa hari stabil.

**Rilis production EOR membutuhkan izin baru.** [Pengecualian rilis terbatas](../04-infrastructure/LIMITED_PRODUCTION_EXCEPTION.md) hanya berlaku untuk commit `7d0b29c`.

**Targetnya digeser**, bukan syaratnya dikurangi, bila jawaban hukum belum ada pada 5 Januari, CPU melewati batas, atau UAT menemukan masalah sedang atau lebih.

## 3. Acceptance criteria

| # | Syarat | Gerbang | Keadaan |
|---|---|---|---|
| E1 | P4-08A dan P4-09 Verified lewat [Batch UAT M1](BATCH_UAT_M1.md), termasuk ulangan TD-14 dan TD-15 | A | ⬜ |
| E2 | TD-18 diperbaiki menurut bagian 4, mendapat GO dari tinjauan independen, dan sisa risikonya diputuskan pemilik | A | ⬜ Integrated |
| E3 | TD-08 diperbaiki di semua endpoint tulis | A | ⬜ Integrated |
| E4 | Ekspor massal ditolak server di production, terbukti lewat test dan pemeriksaan sesudah rilis | A | ⬜ Integrated |
| E5 | UAT minimum EOR lulus untuk setiap peran internal, di 375 px, desktop, dan satu HP sungguhan | A | ⬜ |
| E6 | Pemeriksaan OWASP; tidak ada temuan keamanan sedang atau lebih yang terbuka, termasuk TD-16 | A | ⬜ |
| E7 | p95 CPU di bawah 10 ms untuk endpoint yang dipakai; kuota paket Free cukup | A | ⬜ Impor p95 7 ms; endpoint lain belum |
| E8 | Uji beban terbatas, dengan izin tertulis pemilik proyek | A | ⬜ |
| E9 | Latihan pemulihan D1 dan rollback aplikasi berhasil, tidak di database production | A | ⬜ |
| E10 | Cadangan mingguan terenkripsi berjalan, dan satu cadangan terbukti bisa dipulihkan (bagian 5) | B | ⬜ |
| E11 | Tinjauan hukum, penilaian dampak data pribadi, kebijakan privasi, dan Q-12, termasuk cara menanggapi permintaan penghapusan | B | ⬜ |
| E12 | Dua Super Admin aktif | B | ⬜ |
| E13 | [Data acuan](../04-infrastructure/MASTER_DATA_SETUP.md) resmi terisi lewat Kategori & Pilihan, bukan seed | B | ⬜ |
| E14 | Panduan pengguna dan pelatihan singkat | B | ⬜ |

Utang teknis yang tidak menahan EOR: TD-12, TD-13, dan TD-17, beserta TD-03, TD-04, TD-06, TD-07, dan TD-09 selama ekspor massal tertutup.

## 4. Perbaikan TD-18

Dikerjakan sebelum P4-09, tanpa migration atau dependency.

| Keadaan | Yang harus terjadi |
|---|---|
| Sudah offline sebelum dikirim | Tidak dikirim, dan tidak ditahan untuk dikirim nanti. Boleh disebut "belum dipindahkan" |
| Tidak ada jawaban sampai batas waktu, sesudah dikirim | Hasilnya **belum pasti**, bukan gagal. Memakai peringatan dan pembacaan ulang papan yang sudah ada |
| Halaman dimuat ulang atau ditutup selagi menunggu | Browser meminta konfirmasi (`beforeunload`). Hanya perlindungan tambahan; tidak dijamin tampil |
| Formulir **Pindahkan** di rincian selagi Maju menunggu | Terkunci dengan penjelasan |

**Tidak boleh berubah:** pengiriman tidak pernah diulang otomatis; pemeriksaan versi di server, isolasi akun, TD-14, dan TD-15 tetap berlaku.

**Yang tersisa:** tab atau perangkat lain tidak mengetahui perpindahan yang sedang menunggu. Server menolak perpindahan kedua dari versi yang sama. Ditulis di TECHNICAL_DEBT dan diputuskan pemilik sesudah perbaikannya selesai.

## 5. Cadangan

Disetujui secara prinsip: ekspor mingguan terenkripsi, menurut [DATABASE_DESIGN bagian 14](../02-database/DATABASE_DESIGN.md). Yang harus dirancang dan disetujui sebelum gerbang B: cara menjalankannya, tempat penyimpanan, siapa yang memegang kunci dan aksesnya, masa simpan, pengaruhnya pada permintaan penghapusan, serta langkah pemulihan yang sudah dicoba. Pemulihan bawaan D1 di paket Free hanya 7 hari terakhir.

## 6. Critical path

Tugas dan langkah penutupnya di [Sprint EOR-01](SPRINT_EOR_01.md).

| Perkiraan | Jalur utama | Bersamaan |
|---|---|---|
| 26–28 Des | Workflow terintegrasi; TD-18 | TD-08 dan penutupan impor/ekspor; tinjauan hukum dimulai |
| 28–30 Des | P4-09 dan satu tinjauan independen | Skrip Batch UAT, rancangan cadangan, panduan |
| 30–31 Des | Pemeriksaan pra-pemasangan, satu pemasangan development | Pemeriksaan OWASP |
| 31 Des–5 Jan | Batch UAT, CPU, latihan pemulihan | Dokumen hukum, data acuan |
| 5–6 Jan | Satu putaran perbaikan dan uji ulang | Pelatihan |
| 7–8 Jan | **Gerbang A** dan rilis, atas izin pemilik | Pemantauan |
| 11–15 Jan | **Gerbang B** | |

Jadwal ini hanya memuat satu putaran perbaikan dan melewati libur Tahun Baru. Tinjauan hukum bergantung pada orang lain dan belum punya tanggal.

## 7. Pembagian kerja

| | Claude | Codex |
|---|---|---|
| Kode | TD-18, lalu P4-09 | TD-08 dan penutupan impor/ekspor massal |
| File yang dipegang | `apps/api/src/modules/clients`, `apps/web/src/features/clients` | `apps/api/src/platform/http`, `apps/api/src/config`, `apps/api/wrangler.jsonc`, modul konsultan di API dan web |
| Bersamaan | Rancangan cadangan dan latihan pemulihan, panduan pengguna | Skrip Batch UAT, pemeriksaan OWASP |
| Tinjauan independen | Pekerjaan Codex | Pekerjaan Claude |

**File bersama:** `apps/api/src/composition-root.ts`, `packages/contracts/src/`, `apps/api/test/access.integration.test.ts`, dan `apps/web/src/session/`.

1. TD-18 tidak mengubah `composition-root.ts`, kontrak, atau test akses. Bila butuh `session/`, hanya untuk pilihan pengiriman di `useGuardedWrite`, dan diberitahukan di Pull Request.
2. Codex mengubah file bersama lebih dulu, dan Pull Request-nya digabung sebelum P4-09 menyentuhnya.
3. P4-09 dimulai dari `development` yang sudah memuat keduanya.
4. `PROGRESS.md`, dokumen ini, dan Batch UAT digabungkan oleh Claude; Codex menulis hasilnya di Pull Request.

## 8. Masih menunggu stakeholder

Penasihat hukum, Super Admin kedua, volume data awal, dan rancangan cadangan. Draf dokumen hukum disimpan di luar repository, karena repository ini publik.
