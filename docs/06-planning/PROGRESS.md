# Progress

Keadaan sekarang saja, paling banyak sekitar 5 KB. Diperbarui saat milestone ditutup. Histori, keputusan lama, dan buktinya ada di [PROGRESS_ARCHIVE](PROGRESS_ARCHIVE.md); dibaca hanya bila dibutuhkan. Arti status ada di [GIT_WORKFLOW bagian 8](../05-development/GIT_WORKFLOW.md#8-status-pekerjaan).

**Diperbarui:** 1 Januari 2027

## Fokus

**Peluncuran operasional production.** Isinya di [keputusan 31 Desember 2026](EARLY_OPERATIONAL_RELEASE.md#keputusan-peluncuran-operasional-31-desember-2026). Production sekarang `654e1e2`, development `9826e9b`; rilis berikutnya menunggu izin tertulis. TD-35 sudah di `development` (#244) dan terbukti pada rilis production berikutnya.

**Migrasi akun.** Repository pindah ke `cicconsulting-tech/MIS-CIC` dan pemasangan development sesudahnya lulus. Menurut pemilik proyek, akun baru sudah memegang akses tertinggi di Cloudflare dan di kedua project Google Cloud; resource, domain, dan kredensial login tidak berubah, dan akses lama masih ada. **Sisanya:** token pemasangan tingkat akun lewat [#209](https://github.com/cicconsulting-tech/MIS-CIC/pull/209) dan [peralihan secret](../04-infrastructure/DEPLOYMENT_STRATEGY.md#peralihan-ke-secret-baru), uji login Google di kedua lingkungan, lalu pencabutan akses lama atas izin tertulis.

**[Rencana pengembangan cepat](FAST_DEVELOPMENT_PLAN.md):** batch pertama dan perbaikan portalnya **Deployed** di development `9e88d5e`, **belum Verified**. Skenarionya di [UAT Portal Member](BATCH_UAT_PORTAL_MEMBER.md).

| Tugas | PR | Keadaan |
|---|---|---|
| 1A Profil nama dan alamat usaha | #189 | Deployed |
| 2A Kontrak pengajuan, migration `0015`, dan formulir 37 pertanyaan | #187, #188 | Deployed |
| 2B API pengajuan dan integrasi CRM | #191 | Deployed |
| 2C Formulir dan status di portal, lima langkah | #190, #196, #197 | Deployed, tinjauan #197 GO |
| 3B Saringan expertise dan wilayah tugas | #193 | Deployed |
| LP-02A Direktori konsultan di landing, **data demo** | #195, #198 | Deployed hanya di development, tinjauan #198 GO |
| LP-05 Direktori konsultan terbit otomatis dari database (Q-04) | #240 | Deployed di development, tinjauan independen GO. Gerbang tertutup di development dan production |
| LP-06 Spesialisasi, Bidang Industri, pembatas laju, dan simpanan direktori | #241 | **Selesai, Integrated** di `af16554`, tinjauan keamanan independen GO. Deployed di development; TD-36 **ditutup** 1 Januari 2027, semua ujinya PASS di Cloudflare. Pembukaan production menunggu [syaratnya](../01-architecture/CONSULTANT_MODULE_DESIGN.md#syarat-membuka-direktori-di-production) |
| 2D Daftar pengajuan Tim Pusat | – | Menunggu Q-63 |
| 3A Peran Lead Consultant | – | Menunggu Q-60 |
| 1B Sakelar pendaftaran | – | Belum dimulai; pembukaannya menunggu Q-36 |

**Smoke test `9e88d5e`, 30 Desember 2026:** landing, peta, ranking, kartu, dan filter lulus di development, di desktop dan HP. Alur member sampai CRM lulus **hanya di komputer lokal** dengan akun contoh; di development belum dijalankan, karena belum dipastikan ada akun uji Member. Pengajuan tetap tertutup di production, dan pendaftaran tetap tertutup di semua lingkungan.

Empat temuan portal dari uji 29 Desember sudah diperbaiki di #196. Temuan dari tinjauan #197 dan #198 dicatat di TD-33 dan TD-34; perbedaan dari gambar desain di Q-75.

**Masih terbuka dari pekerjaan sebelumnya:**

- Sprint EOR-01 dan Dashboard-01 **belum Verified**: sisa [Batch UAT gabungan](BATCH_UAT_DASHBOARD_01.md).
- [Early Operational Release](EARLY_OPERATIONAL_RELEASE.md): syaratnya tidak berubah dan belum terpenuhi.
- PR #183 (pembaruan minor dan patch) **HOLD**; PR #178 (TypeScript 7) ditunda.

## Fase

| Fase | Status |
|---|---|
| 0, 2A, 3 | Selesai. Phase 3: impor dan ekspor untuk pekerjaan belum diizinkan |
| 1, 2, 2B | Bagian yang dibutuhkan selesai; sisanya di [arsip](PROGRESS_ARCHIVE.md) |
| 4 Member, Klien, dan CRM | P4-01 sampai P4-07 Integrated; P4-08A dan P4-09 Deployed, belum Verified; P4-10 ditunda; P4-15 Integrated, tanpa member baru; P4-11, P4-12, dan P4-13 Deployed, belum Verified; pendaftaran tetap tertutup; P4-14 dipecah menjadi 2A sampai 2D; 2A, 2B, dan 2C Deployed, belum Verified |
| 6 Ruang Proyek | P6-01, P6-02, dan P6-03 Deployed, belum Verified. P6-04 menunggu Q-55; P6-05 menunggu Q-54 dan Q-60. TD-28 menahan pembukaan pendaftaran sampai diverifikasi di development |
| 5, 7 sampai 11 | Belum dimulai |
| R | Pemeriksaannya berlaku untuk EOR tanpa dikurangi; belum terpenuhi |

## Lingkungan

| Lingkungan | Commit | Keadaan |
|---|---|---|
| Development | `9826e9b` | Data uji. Migration sampai `0015`. Dipasang 1 Januari 2027 pukul 18.55 WIB, [run 53134461852](https://github.com/cicconsulting-tech/MIS-CIC/actions/runs/53134461852) percobaan 2, lulus. Jangan dijalankan ulang |
| Production | `654e1e2` | **Deployed, belum Verified, belum Released, dan bukan EOR.** Dipasang dari `main` 31 Desember 2026 pukul 10.44 WIB, [run 52895904446](https://github.com/cicconsulting-tech/MIS-CIC/actions/runs/52895904446), tanpa migration baru. Batas rilis terbatas tetap berlaku sampai 25 Januari 2027 |

`DEPLOY_STAGING` dan `DEPLOY_PRODUCTION` bernilai `false`. **Pemasangan production berikutnya: NO-GO** sampai [blocker rilis](SPRINT_DASHBOARD_01.md#blocker-rilis) terpenuhi dan ada izin tertulis baru.

## Insiden terbuka

| ID | Status | Hal | Menunggu |
|---|---|---|---|
| INC-01 Data production | **OPEN** sejak 26 Desember 2026 | Ada aktivitas tulis di production selama rilis terbatas, yang seharusnya kosong. Pelaku, izin, jenis data, metode, dan cakupannya **belum terbukti**. Terjadi sebelum pemasangan development `0e289db` | Verifikasi dan keputusan penahanan dari pemilik proyek. Sampai itu, tidak ada pemasangan, pemulihan, penghapusan, atau perubahan di production |

Bukti dan rincian INC-01 disimpan di luar repository.

## Tenggat dan keputusan yang ditunggu

- **25 Januari 2027:** rilis terbatas berakhir. Sebelum itu token development diganti dan token production diberi masa berlaku (TD-16).
- **Stakeholder:** penasihat hukum, Super Admin kedua, volume data awal, dan rancangan cadangan.
- Pertanyaan bisnis yang terbuka: [OPEN_QUESTIONS](../00-discovery/OPEN_QUESTIONS.md). Utang teknis: [TECHNICAL_DEBT](TECHNICAL_DEBT.md).
