# Utang Teknis

Hal yang diketahui dan belum selesai. Yang menahan rilis disebut di bagian pertama. Yang sudah ditutup dipindahkan ke bagian terakhir.

## Pengaruhnya pada EOR

Lingkup dan syaratnya di [EARLY_OPERATIONAL_RELEASE](EARLY_OPERATIONAL_RELEASE.md).

| Keadaan | Utang |
|---|---|
| **Wajib selesai sebelum gerbang A** | TD-08, TD-16, TD-18; TD-14 dan TD-15 diulang di [Batch UAT M1](BATCH_UAT_M1.md) |
| Tidak menahan, selama impor dan ekspor massal tertutup di production | TD-03, TD-04, TD-06, TD-07, TD-09 |
| Tidak menahan | TD-12, TD-13, TD-17, TD-19 |

## Daftar

| ID | Tingkat | Hal | Dampak | Usulan | Asal |
|---|---|---|---|---|---|
| TD-06 | Rendah | Pemeriksaan email dan WA lewat impor tercatat, tetapi tidak dibatasi jumlahnya | Orang yang memang boleh melihat kontak bisa memeriksa 10 kontak per permintaan. Terlihat di Riwayat Aktivitas | Batasi bila ada penyalahgunaan; butuh keputusan tentang batasnya | [Tinjauan PR #51](https://github.com/coreisecconsulting/MIS-CIC/pull/51#issuecomment-8000240765) |
| TD-03 | Rendah | Catatan "halaman terakhir terkirim" berarti server melayani setiap halaman ekspor itu secara berurutan sampai habis. Bukan bukti semua profil yang cocok ikut terkirim (TD-04), dan bukan bukti berkasnya diunduh | Super Admin tidak bisa memakai catatan ini sebagai bukti kelengkapan | Batas yang wajar untuk development | Perbaikan T6 |
| TD-04 | Rendah | Ekspor beberapa halaman tidak memakai satu keadaan database. Bila nilai urutan profil di batas halaman berubah di tengah ekspor (misalnya namanya diganti saat urut nama), banyak profil bisa terlewat sekaligus, dan "halaman terakhir terkirim" tetap tercatat. Tidak ada data tambahan yang terbuka | Hanya untuk lebih dari 200 profil dan urutan selain kode; urutan kode, yang tidak pernah berubah, tidak terpengaruh | Bandingkan jumlah baris dengan `matchedRows`, atau selalu ekspor urut kode. **Target: sebelum berkas ekspor dipakai untuk pekerjaan** | Tinjauan PR #47 dan [PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) |
| TD-07 | Rendah | Perlindungan rumus belum dicoba di Excel, Google Sheets, atau LibreOffice sungguhan | Dibuktikan dengan tiruan pembaca CSV untuk pemisah koma, titik koma, dan tab | Buka satu ekspor contoh berisi `Mengajar;=1+1;x` di Excel dengan pengaturan Indonesia | [Tinjauan PR #50](https://github.com/coreisecconsulting/MIS-CIC/pull/50#issuecomment-8000239746) |
| TD-08 | Rendah | JSON yang rusak atau kosong dijawab 500, bukan 400, dan tercatat sebagai error server. Berlaku untuk semua endpoint tulis; sudah ada sebelum Phase 3 | Log error berisi kejadian yang bukan kesalahan server | Ubah menjadi 400 di `platform/http/validate.ts`. **Disetujui 26 Desember 2026: sebelum EOR**, karena menyentuh semua endpoint tulis yang aktif | [Tinjauan PR #53](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848) |
| TD-09 | Info | Catatan ekspor versi lama tidak punya rahasia, dan nilai kosongnya diterima sebagai kunci, sehingga posisi halaman bisa dikarang | Hanya untuk ekspor milik sendiri yang dimulai kurang dari 15 menit sebelum pergantian versi. Tidak terjadi di Cloudflare, karena versi lama tidak pernah dipasang di sana | Tolak rahasia yang kosong. **Target: sebelum production, atau saat bentuk catatan ekspor berubah lagi** | [Tinjauan PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) |
| TD-12 | Rendah | `DELETE /me/sessions` (keluar dari semua perangkat) tidak dicatat di Riwayat Aktivitas, sedangkan mengakhiri satu sesi dicatat | Belum ada layar yang memakainya, dan hanya bisa mengakhiri sesi milik sendiri | Catat saat layarnya dibuat | Perbaikan tinjauan PR #67 |
| TD-13 | Rendah | Kata pencarian di Database Konsultan dan Pengguna ditulis di alamat halaman dan alamat API. Isinya bisa berupa nama, email, atau nomor WA | Tertinggal di riwayat browser komputer bersama, dan ikut bila alamatnya disalin. Tidak masuk log aplikasi (yang dicatat hanya pola route) dan tidak dikirim ke situs lain (`Referrer-Policy`). Catatan milik Cloudflare belum diperiksa karena belum ada yang dipasang. Hasilnya selalu dibaca ulang dengan hak akses yang sedang masuk | Pakai cara pencarian klien (P4-05) di sini juga setelah terbukti | Keputusan tombol Kembali, 24 Desember 2026 |
| TD-14 | Rendah | **Sudah diperbaiki** (`fix/crm-pending-moves`), dan UAT 3.9 lulus menurut Codex: 5 dari 5 di `047d2fa`, 1 dari 1 di `5008ff3`. P4-08A mengubah bagian ini, jadi ditutup sesudah diulang di [Batch UAT M1](BATCH_UAT_M1.md). Papan CRM: peringatan hasil yang belum pasti hilang bila papan ditutup sesaat sesudah peringatannya tampil, atau tepat saat layarnya berganti | Sebelum perbaikan: pengguna tidak tahu hasilnya belum pasti. Tidak ada perpindahan ganda | Pengguna diberi tahu satu kali, dan peringatannya ada lagi saat papan dibuka. **Baru ditutup sesudah UAT 3.9 lulus di deployment yang memuat perbaikan ini** | Uji Chrome P4-08; CI run 51825052615 |
| TD-15 | Rendah | **Sudah diperbaiki** (`fix/crm-pending-note`), dan UAT 3.10 lulus 5 dari 5 di `5008ff3` menurut Codex. P4-08A mengubah bagian ini, jadi ditutup sesudah diulang di [Batch UAT M1](BATCH_UAT_M1.md). Papan CRM: bila papan dibuka lagi sebelum jawaban **Maju** datang, tombolnya sudah aktif tanpa penjelasan. UAT versi `047d2fa` gagal 5 dari 5: tombolnya sudah terkunci, tetapi **penjelasannya tidak tampil** bila pengguna kembali sebelum Beranda sempat dimuat | Sebelum perbaikan pertama: pengguna bisa memindahkan klien satu tahap lebih jauh tanpa sengaja. Sebelum yang kedua: tidak ada perpindahan ganda, hanya tombol terkunci tanpa alasan | Semua tombol Maju nonaktif sampai hasilnya jelas. Penjelasannya tampil bila papan pernah ditutup, atau bila jawabannya belum datang dalam 1 detik. **Baru ditutup sesudah UAT 3.10 lulus di deployment yang memuat perbaikan ini.** Batas yang tersisa: TD-18 | Uji Chrome P4-08 |
| TD-16 | Sedang | Token Cloudflare development berizin lebih luas daripada yang dibutuhkan. Token production sudah dipakai merilis `7d0b29c` dan punya tepat tiga izin menurut pemilik, tetapi **tanpa masa berlaku** | Bila token bocor, yang bisa diubah lebih dari Worker dan database proyek ini | Buat token tersendiri per lingkungan sesuai [PRODUCTION_RUNBOOK bagian 3](../04-infrastructure/PRODUCTION_RUNBOOK.md#3-token-cloudflare-dengan-izin-sesedikit-mungkin), lalu cabut yang lama. Beri masa berlaku pada token production. **Target: sebelum gerbang A EOR, paling lambat 25 Januari 2027** | Diterima pemilik proyek untuk rilis terbatas saja, paling lama 30 hari, 26 Desember 2026 |
| TD-17 | Rendah | Empat batas waktu test terlampaui sekali di komputer pengembangan (Windows, 8 CPU, 16 GB), 26 Desember 2026, saat test API dan web berjalan bersamaan. Rinciannya di bawah | Pemeriksaan lokal bisa merah tanpa ada kode yang salah. CI tidak terdampak | Bila terulang, catat beban CPU saat itu sebelum menyimpulkan. Jangan memperbesar batas waktu, melewati test, atau melemahkan pemeriksaannya. Untuk sementara, ulangi kedua suite satu per satu | Pemeriksaan PR #105 |
| TD-18 | Rendah | Catatan "menunggu jawaban" dan "belum pasti" di papan CRM hanya ada di memori satu tab, dan hanya menjaga tombol **Maju** di papan. Rinciannya di bawah | Pengguna bisa memindahkan klien tanpa tahu ada permintaan lain yang belum selesai. Server tetap menolak dua perpindahan dari versi yang sama | **Disetujui 26 Desember 2026: diperbaiki seminimal mungkin sebelum P4-09**, menurut [EOR bagian 4](EARLY_OPERATIONAL_RELEASE.md#4-perbaikan-td-18). Sisanya, yaitu tab dan perangkat lain, ditulis lagi di sini sebelum diterima | Diterima pemilik proyek 26 Desember 2026, **hanya untuk development terkendali dan rilis terbatas**, paling lama 30 hari. Bukan penerimaan untuk data asli |
| TD-19 | Rendah | Smoke test berjalan tepat sesudah alamat dibuat dan hanya menulis `fetch failed`, tanpa penyebabnya | Pemasangan yang berhasil bisa tercatat gagal, seperti rilis production pertama | Tulis `error.cause` di `scripts/smoke.mjs`, dan tunggu alamatnya siap sebelum memeriksa. Menyentuh pemasangan, jadi risikonya tinggi | Rilis production 26 Desember 2026 |

## Rincian TD-18

| Keadaan | Yang terjadi | Yang diharapkan dari pengguna |
|---|---|---|
| Permintaan menggantung | Semua tombol Maju di tab itu nonaktif sampai ada jawaban, browser menyerah, atau halamannya dimuat ulang | Bila lama, muat ulang, periksa tahapnya, baru pindahkan lagi |
| Halaman dimuat ulang | Catatannya hilang. Permintaan lama yang baru sampai sesudahnya bisa mengubah tahapnya satu langkah | Periksa tahapnya di rincian klien |
| Tab atau perangkat lain | Tidak mengetahui catatan ini | Pakai satu tab untuk memindahkan klien yang sama |
| Maju ditekan saat sudah offline | Perpindahannya ditahan browser dan **terkirim sendiri begitu tersambung**, juga sesudah papannya ditinggalkan. Penjelasan "menunggu jawaban server" kurang tepat di sini, karena belum ada yang terkirim. Sudah begitu sebelum PR #108 | Tunggu tersambung, lalu periksa tahapnya |
| Formulir **Pindahkan** di rincian klien | Tidak ikut tertahan selagi Maju di papan menunggu. Tujuannya dipilih sendiri oleh pengguna dari data yang baru dibaca, jadi bukan perpindahan yang tidak disengaja. Sudah begitu sebelum PR #108 | Jangan memindahkan dari rincian selama papan masih menunggu |

**Untuk EOR**, empat baris selain "Tab atau perangkat lain" diperbaiki.

## Rincian TD-17

| Test yang kehabisan waktu | Batas | Tercatat |
|---|---|---|
| `apps/api/test/client-stage.integration.test.ts`: semua pasangan tahap, dari `agreement` | 5.000 ms | 5.754 ms |
| Berkas yang sama, dari `result_presentation` | 5.000 ms | 5.628 ms |
| `apps/api/test/crm-board.integration.test.ts`: tombol Maju, persis satu tahap berikutnya | 5.000 ms | 6.084 ms |
| `apps/web/src/architecture.test.ts`: persiapan `beforeAll` di baris 42; 9 test di berkas itu tidak sempat berjalan | 10.000 ms | 15.078 ms untuk seluruh berkas |

**Terverifikasi:**

- Keempatnya gagal karena batas waktu, bukan karena hasil yang salah. Semua test lain lulus.
- Tanpa mengubah apa pun, kedua suite diulang penuh satu per satu dan lulus: API 1.298, web 677.

  | Lama suite | API | Web |
  |---|---|---|
  | Lokal, bersamaan | 133 detik | 116 detik |
  | Lokal, satu per satu | 57 detik | 82 detik |
  | CI, bersamaan (run 51824475100) | 52 detik | 54 detik |

- `pnpm test`, juga di CI, memang menjalankan API dan web bersamaan, dan CI lulus.

- **Terulang sekali pada hari yang sama**, saat pemeriksaan `fix/request-body-limit` dengan suite dijalankan **satu per satu**: test Maju di `crm-board.integration.test.ts` memakan 5.511 ms. Dijalankan sendirian sesudahnya, kode baru 1.885 dan 1.512 ms, kode lama 1.449 dan 1.497 ms, jadi bukan akibat perubahannya. CPU saat gagal tidak tercatat.

**Dugaan, belum dibuktikan:** keduanya berebut CPU atau disk di komputer itu, mungkin ditambah program lain yang sedang berjalan. Pemakaian CPU, memori, dan disk tidak dicatat, dan keadaannya baru terjadi satu kali. Karena CI lulus dengan cara yang sama, berjalan bersamaan saja bukan penjelasan yang cukup.

## Sudah ditutup

| ID | Hal | Ditutup dengan |
|---|---|---|
| TD-05 | Endpoint tulis membaca seluruh isi permintaan sebelum memeriksanya | Batas 192 KB di `validate("json")` (PR #112), dijaga test untuk semua endpoint tulis. Tinjauan independen Codex: GO di `5008ff3`, 26 Desember 2026. Asalnya [tinjauan PR #51](https://github.com/coreisecconsulting/MIS-CIC/pull/51#issuecomment-8000240765) |
