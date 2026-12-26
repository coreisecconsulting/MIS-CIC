# Kesiapan Production

**Diperbarui:** 26 Desember 2026, sesudah rilis terbatas · **Keputusan: tingkat B GO, hanya untuk `7d0b29c` sampai 25 Januari 2027; tingkat C NO-GO**

Menjawab satu pertanyaan: apa yang boleh dilakukan sekarang. Cara memasangnya ada di [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md).

## 1. Tiga tingkat

| Tingkat | Artinya | Keadaan |
|---|---|---|
| **A. Infrastruktur siap** | Kode, workflow, dan akun siap dipakai merilis. Belum ada yang dipasang | **Terpenuhi** untuk rilis `7d0b29c`; TD-16 diterima sementara |
| **B. Rilis terbatas tanpa data nyata** | Aplikasi tampil di alamat production, hanya untuk Super Admin. Tidak ada data konsultan, klien, atau member sungguhan | **GO**, terverifikasi 26 Desember 2026 |
| **C. Operasional dengan data nyata** | Dipakai bekerja sehari-hari | **NO-GO** |

Setiap tingkat mensyaratkan tingkat sebelumnya. Lulus tingkat A tidak mengizinkan rilis apa pun.

**Kebijakan yang berlaku:** rilis production pertama menunggu [Phase R](../06-planning/IMPLEMENTATION_ROADMAP.md), dan Phase R mensyaratkan Phase 1 sampai 9 selesai. Proyek masih di Phase 4. Tingkat B berjalan dengan [pengecualian tertulis](LIMITED_PRODUCTION_EXCEPTION.md) yang menyebut commit, batasnya, dan tanggal berlakunya. Pengecualian untuk B tidak pernah berlaku untuk C.

**Early Operational Release** adalah tingkat C dengan lingkup lebih kecil. Hanya syarat "Phase 1 sampai 9 selesai" (C1) yang diubah; syarat dan keadaannya di [EARLY_OPERATIONAL_RELEASE bagian 3](../06-planning/EARLY_OPERATIONAL_RELEASE.md#3-acceptance-criteria).

**Tabel tingkat A dan B di bawah adalah keadaan sebelum rilis**, disimpan sebagai catatan. Hasil akhirnya di [PRODUCTION_RUNBOOK bagian 11](PRODUCTION_RUNBOOK.md#11-catatan-rilis).

**Tanda:** ✅ terbukti (diperiksa langsung) · 👤 menurut pemilik, belum dilihat Claude · ⬜ belum

## 2. Tingkat A: infrastruktur

| # | Syarat | Keadaan | Bukti atau yang kurang |
|---|---|---|---|
| A1 | Worker, alamat, database, dan `APP_ENV` production terpisah dari development | ✅ | `scripts/check-target.mjs production`; `scripts/deploy.test.mjs` di setiap CI |
| A2 | Rilis hanya dengan tangan, dari `main`, dengan sakelar, konfirmasi, dan CI yang lulus | ✅ | `deploy-production.yml`, `check-release.mjs`. Belum pernah dijalankan |
| A3 | Environment `production` hanya menerima `main`; kedua secret dan `PRODUCTION_URL` ada | ✅ | Dibaca dari GitHub 26 Desember 2026, tanpa melihat isinya |
| A4 | GitHub Actions dikunci ke commit penuh | ✅ | TD-10; dijaga test |
| A5 | Migration `0001`–`0009` berhasil di D1 Cloudflare | ✅ | Di development, run 51785727118. Belum di production |
| A6 | `main` dan `development` dilindungi ruleset | ✅ | `protect-integration` aktif di kedua branch dengan tiga pemeriksaan wajib; dibaca dari GitHub 26 Desember 2026. Daftar pengecualiannya kosong menurut pemilik |
| A7 | Token production tersendiri dengan izin sesedikit mungkin | 👤 | Sudah dibuat dan diisikan menurut pemilik. **TD-16 tetap terbuka**: baru terbukti saat dipakai |
| A8 | `core-isec-prod` ada, ID-nya cocok, dan kosong | 👤 | Kosong menurut pemilik, 26 Desember 2026 |
| A9 | Tidak ada catatan DNS di alamat utama | ✅ | Tidak ada `A`, `AAAA`, atau `CNAME` di DNS publik, 26 Desember 2026. Periksa lagi pada hari rilis |
| A10 | Tidak ada *route* yang menangkap alamat utama | 👤 | Pagi 26 Desember 2026 alamat ini sempat dijawab Worker development; sesudahnya tidak lagi (galat 1016). *Route* sudah bersih menurut pemilik. Periksa lagi pada hari rilis |
| A11 | Project dan *client* Google production terpisah | 👤 | Sudah dibuat menurut pemilik; terbukti saat login pertama |
| A12 | Paket Cloudflare tetap Free | 👤 | Tidak ada langganan yang dibutuhkan rilis |

## 3. Tingkat B: rilis terbatas tanpa data nyata

| # | Syarat | Keadaan | Catatan |
|---|---|---|---|
| B1 | Semua syarat tingkat A | ⬜ | |
| B2 | Pengecualian Phase R secara tertulis | ⬜ | [Drafnya](LIMITED_PRODUCTION_EXCEPTION.md) dilengkapi dan **belum berlaku**; Bagian 5 masih kosong |
| B3 | [Rencana pemeriksaan](DEVELOPMENT_VERIFICATION_PLAN.md) bagian 1 sampai 3 lulus dan dicatat | ⬜ | Sebagian besar lulus menurut laporan UAT Codex. Belum: 2.6, isolasi dua akun di browser yang sama, 3.10, dan beberapa langkah lain; lihat bagian 7 rencana itu |
| B4 | TD-14 dan TD-15 lulus UAT di deployment yang memuat perbaikannya; TD-18 diputuskan untuk production | ⬜ | UAT versi `047d2fa` oleh Codex: TD-14 lulus 5 dari 5, **TD-15 gagal 5 dari 5** di bagian penjelasan. Perbaikannya di `fix/crm-pending-note`, sudah digabung dan belum terpasang |
| B5 | Pemasangan kedua di development berhasil, dan secret Google bertahan | ✅ | Run 51861599568 percobaan ke-2, 26 Desember 2026, smoke test 8 lulus. Login sesudahnya berhasil menurut pemilik |
| B6 | Pemilik proyek menyetujui teks halaman depan, dan setuju halaman itu tampil ke publik | ⬜ | Tombol dan teks pendaftaran sudah dihapus di `fix/soft-launch`; teksnya menunggu persetujuan akhir. Production kini `noindex` |
| B7 | TD-05 ditutup | ⬜ | Perbaikannya di `fix/request-body-limit`; menunggu tinjauan independen |

**Batas selama tingkat B:** hanya akun Super Admin; tidak ada impor, data konsultan, klien, atau member, juga tidak data fiktif yang nanti tercampur; dan aplikasinya ditutup bila ada temuan keamanan.

## 4. Tingkat C: operasional dengan data nyata

Semua syarat [Phase R](../06-planning/IMPLEMENTATION_ROADMAP.md) dan [MVP_SCOPE](../06-planning/MVP_SCOPE.md) berlaku tanpa kecuali. Yang utama:

| # | Syarat | Keadaan |
|---|---|---|
| C1 | Phase 1 sampai 9 selesai | ⬜ Phase 4 berjalan; P4-09 belum dimulai |
| C2 | Tidak ada temuan keamanan sedang atau lebih yang terbuka; pemeriksaan OWASP | ⬜ TD-05 bertingkat sedang |
| C3 | Pemulihan database berhasil dilatih | ⬜ |
| C4 | p95 CPU di bawah 10 ms dan kuota terukur di paket Free | ⬜ |
| C5 | Dua Super Admin aktif | ⬜ |
| C6 | Impor dan ekspor lulus (rencana bagian 4 dan 5), TD-04, TD-05, TD-08 | ⬜ |
| C7 | Masa simpan data dan siapa yang menyetujui penghapusan (Q-12) | ⬜ |
| C8 | Tinjauan hukum, penilaian dampak data pribadi, dan kebijakan privasi | ⬜ |
| C9 | Alamat email pengirim (Q-25) | ⬜ |
| C10 | Panduan pengguna dan pelatihan singkat | ⬜ |

## 5. Berikutnya

Mengikuti critical path di [EARLY_OPERATIONAL_RELEASE](../06-planning/EARLY_OPERATIONAL_RELEASE.md#6-critical-path).
