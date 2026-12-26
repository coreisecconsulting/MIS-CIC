# Progress

Keadaan sekarang saja, paling banyak sekitar 5 KB. Diperbarui di akhir setiap sesi kerja. Histori, keputusan lama, dan buktinya ada di [PROGRESS_ARCHIVE](PROGRESS_ARCHIVE.md); dibaca hanya bila dibutuhkan. Arti status ada di [GIT_WORKFLOW bagian 8](../05-development/GIT_WORKFLOW.md#8-status-pekerjaan).

**Diperbarui:** 26 Desember 2026

## Fokus

**[Early Operational Release (EOR)](EARLY_OPERATIONAL_RELEASE.md):** siap teknis 7–8 Januari 2027; data asli 11–15 Januari 2027, sementara, sesudah semua syaratnya terpenuhi.

## Pekerjaan aktif

| Pekerjaan | Status | Berikutnya |
|---|---|---|
| P4-08A Jumlah kartu per kolom | **Integrated** (`899f960`), belum Deployed, belum Verified | [Batch UAT M1](BATCH_UAT_M1.md) |
| TD-18 Perbaikan minimal | Disetujui, belum dimulai | Claude, sesudah workflow ini terintegrasi dan aba-aba pemilik |
| TD-08 dan penutupan impor/ekspor massal | Disetujui, belum dimulai | Codex, bersamaan dengan TD-18 |
| P4-09 Follow up | **HOLD** | Sesudah TD-18 dan aba-aba pemilik |

## Fase

| Fase | Status |
|---|---|
| 0, 2A, 3 | Selesai. Phase 3: impor dan ekspor untuk pekerjaan belum diizinkan |
| 1, 2, 2B | Bagian yang dibutuhkan selesai; sisanya di [arsip](PROGRESS_ARCHIVE.md) |
| 4 Member, Klien, dan CRM | P4-01 sampai P4-08A Integrated; P4-09 HOLD; P4-10 ditunda; P4-11 dan seterusnya belum dimulai |
| 5 sampai 11 | Belum dimulai. Delegasi klien tetap di Phase 6 |
| R | Pemeriksaannya berlaku untuk EOR tanpa dikurangi; belum terpenuhi |

## Lingkungan

| Lingkungan | Commit | Keadaan |
|---|---|---|
| Development | `5008ff3` | Data fiktif. TD-15 5/5, TD-14 1/1, isolasi akun, dan 2.6 lulus di versi ini |
| Production | `7d0b29c` | **Rilis terbatas** sampai 25 Januari 2027: halaman depan dan dashboard kosong untuk satu Super Admin. Terverifikasi 26 Desember 2026 |

`DEPLOY_STAGING` dan `DEPLOY_PRODUCTION` bernilai `false`.

## Tenggat dan keputusan yang ditunggu

- **25 Januari 2027:** rilis terbatas berakhir. Sebelum itu token development diganti dan token production diberi masa berlaku (TD-16).
- **Stakeholder:** penasihat hukum, Super Admin kedua, volume data awal, dan rancangan cadangan.
- Pertanyaan bisnis yang terbuka: [OPEN_QUESTIONS](../00-discovery/OPEN_QUESTIONS.md). Utang teknis: [TECHNICAL_DEBT](TECHNICAL_DEBT.md).
