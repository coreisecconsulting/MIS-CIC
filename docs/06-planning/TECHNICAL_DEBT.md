# Utang Teknis

Hal yang diketahui dan belum selesai. Yang menahan rilis disebut di bagian pertama. Yang sudah ditutup dipindahkan ke bagian terakhir.

## Pengaruhnya pada EOR

Lingkup dan syaratnya di [EARLY_OPERATIONAL_RELEASE](EARLY_OPERATIONAL_RELEASE.md).

| Keadaan | Utang |
|---|---|
| **Wajib selesai sebelum gerbang A** | TD-08, TD-16, TD-18; TD-14 dan TD-15 diulang di [Batch UAT M1](BATCH_UAT_M1.md) |
| Tidak menahan, selama impor dan ekspor massal tertutup di production | TD-03, TD-04, TD-06, TD-07, TD-09 |
| Tidak menahan | TD-12, TD-13, TD-17, TD-19, TD-20, TD-21, TD-22 |

## Daftar

| ID | Tingkat | Hal | Dampak | Usulan | Asal |
|---|---|---|---|---|---|
| TD-06 | Rendah | Pemeriksaan email dan WA lewat impor tercatat, tetapi tidak dibatasi jumlahnya | Orang yang memang boleh melihat kontak bisa memeriksa 10 kontak per permintaan. Terlihat di Riwayat Aktivitas | Batasi bila ada penyalahgunaan; butuh keputusan tentang batasnya | [Tinjauan PR #51](https://github.com/coreisecconsulting/MIS-CIC/pull/51#issuecomment-8000240765) |
| TD-03 | Rendah | Catatan "halaman terakhir terkirim" berarti server melayani setiap halaman ekspor itu secara berurutan sampai habis. Bukan bukti semua profil yang cocok ikut terkirim (TD-04), dan bukan bukti berkasnya diunduh | Super Admin tidak bisa memakai catatan ini sebagai bukti kelengkapan | Batas yang wajar untuk development | Perbaikan T6 |
| TD-04 | Rendah | Ekspor beberapa halaman tidak memakai satu keadaan database. Bila nilai urutan profil di batas halaman berubah di tengah ekspor (misalnya namanya diganti saat urut nama), banyak profil bisa terlewat sekaligus, dan "halaman terakhir terkirim" tetap tercatat. Tidak ada data tambahan yang terbuka | Hanya untuk lebih dari 200 profil dan urutan selain kode; urutan kode, yang tidak pernah berubah, tidak terpengaruh | Bandingkan jumlah baris dengan `matchedRows`, atau selalu ekspor urut kode. **Target: sebelum berkas ekspor dipakai untuk pekerjaan** | Tinjauan PR #47 dan [PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) |
| TD-07 | Rendah | Perlindungan rumus belum dicoba di Excel, Google Sheets, atau LibreOffice sungguhan | Dibuktikan dengan tiruan pembaca CSV untuk pemisah koma, titik koma, dan tab | Buka satu ekspor contoh berisi `Mengajar;=1+1;x` di Excel dengan pengaturan Indonesia | [Tinjauan PR #50](https://github.com/coreisecconsulting/MIS-CIC/pull/50#issuecomment-8000239746) |
| TD-08 | Rendah | **Sudah diperbaiki** (PR #120), belum Verified: skenario C1 di [Batch UAT M1](BATCH_UAT_M1.md). JSON yang rusak atau kosong dijawab 500, bukan 400, dan tercatat sebagai error server. Berlaku untuk semua endpoint tulis; sudah ada sebelum Phase 3 | Log error berisi kejadian yang bukan kesalahan server | Ubah menjadi 400 di `platform/http/validate.ts`. **Disetujui 26 Desember 2026: sebelum EOR**, karena menyentuh semua endpoint tulis yang aktif | [Tinjauan PR #53](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848) |
| TD-09 | Info | Catatan ekspor versi lama tidak punya rahasia, dan nilai kosongnya diterima sebagai kunci, sehingga posisi halaman bisa dikarang | Hanya untuk ekspor milik sendiri yang dimulai kurang dari 15 menit sebelum pergantian versi. Tidak terjadi di Cloudflare, karena versi lama tidak pernah dipasang di sana | Tolak rahasia yang kosong. **Target: sebelum production, atau saat bentuk catatan ekspor berubah lagi** | [Tinjauan PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) |
| TD-12 | Rendah | `DELETE /me/sessions` (keluar dari semua perangkat) tidak dicatat di Riwayat Aktivitas, sedangkan mengakhiri satu sesi dicatat | Belum ada layar yang memakainya, dan hanya bisa mengakhiri sesi milik sendiri | Catat saat layarnya dibuat | Perbaikan tinjauan PR #67 |
| TD-13 | Rendah | Kata pencarian di Database Konsultan dan Pengguna ditulis di alamat halaman dan alamat API. Isinya bisa berupa nama, email, atau nomor WA | Tertinggal di riwayat browser komputer bersama, dan ikut bila alamatnya disalin. Tidak masuk log aplikasi (yang dicatat hanya pola route) dan tidak dikirim ke situs lain (`Referrer-Policy`). Catatan milik Cloudflare belum diperiksa karena belum ada yang dipasang. Hasilnya selalu dibaca ulang dengan hak akses yang sedang masuk | Pakai cara pencarian klien (P4-05) di sini juga setelah terbukti | Keputusan tombol Kembali, 24 Desember 2026 |
| TD-14 | Rendah | **Sudah diperbaiki** (`fix/crm-pending-moves`), dan UAT 3.9 lulus menurut Codex: 5 dari 5 di `047d2fa`, 1 dari 1 di `5008ff3`. P4-08A mengubah bagian ini, jadi ditutup sesudah diulang di [Batch UAT M1](BATCH_UAT_M1.md). Papan CRM: peringatan hasil yang belum pasti hilang bila papan ditutup sesaat sesudah peringatannya tampil, atau tepat saat layarnya berganti | Sebelum perbaikan: pengguna tidak tahu hasilnya belum pasti. Tidak ada perpindahan ganda | Pengguna diberi tahu satu kali, dan peringatannya ada lagi saat papan dibuka. **Baru ditutup sesudah UAT 3.9 lulus di deployment yang memuat perbaikan ini** | Uji Chrome P4-08; CI run 51825052615 |
| TD-15 | Rendah | **Sudah diperbaiki** (`fix/crm-pending-note`), dan UAT 3.10 lulus 5 dari 5 di `5008ff3` menurut Codex. P4-08A mengubah bagian ini, jadi ditutup sesudah diulang di [Batch UAT M1](BATCH_UAT_M1.md). Papan CRM: bila papan dibuka lagi sebelum jawaban **Maju** datang, tombolnya sudah aktif tanpa penjelasan. UAT versi `047d2fa` gagal 5 dari 5: tombolnya sudah terkunci, tetapi **penjelasannya tidak tampil** bila pengguna kembali sebelum Beranda sempat dimuat | Sebelum perbaikan pertama: pengguna bisa memindahkan klien satu tahap lebih jauh tanpa sengaja. Sebelum yang kedua: tidak ada perpindahan ganda, hanya tombol terkunci tanpa alasan | Semua tombol Maju nonaktif sampai hasilnya jelas. Penjelasannya tampil bila papan pernah ditutup, atau bila jawabannya belum datang dalam 1 detik. **Baru ditutup sesudah UAT 3.10 lulus di deployment yang memuat perbaikan ini.** Batas yang tersisa: TD-18 | Uji Chrome P4-08 |
| TD-16 | Sedang | Token Cloudflare development berizin lebih luas daripada yang dibutuhkan. Token production sudah dipakai merilis `7d0b29c` dan punya tepat tiga izin menurut pemilik, tetapi **tanpa masa berlaku** | Bila token bocor, yang bisa diubah lebih dari Worker dan database proyek ini | Buat token tersendiri per lingkungan sesuai [PRODUCTION_RUNBOOK bagian 3](../04-infrastructure/PRODUCTION_RUNBOOK.md#3-token-cloudflare-dengan-izin-sesedikit-mungkin), lalu cabut yang lama. Beri masa berlaku pada token production. **Target: sebelum gerbang A EOR, paling lambat 25 Januari 2027** | Diterima pemilik proyek untuk rilis terbatas saja, paling lama 30 hari, 26 Desember 2026 |
| TD-17 | Rendah | Empat batas waktu test terlampaui sekali di komputer pengembangan (Windows, 8 CPU, 16 GB), 26 Desember 2026, saat test API dan web berjalan bersamaan. Rinciannya di bawah | Pemeriksaan lokal bisa merah tanpa ada kode yang salah. CI tidak terdampak | Bila terulang, catat beban CPU saat itu sebelum menyimpulkan. Jangan memperbesar batas waktu, melewati test, atau melemahkan pemeriksaannya. Untuk sementara, ulangi kedua suite satu per satu | Pemeriksaan PR #105 |
| TD-18 | Rendah | **Diperbaiki seminimal mungkin (PR #119, #121, dan lanjutannya). Belum Verified:** menunggu tinjauan independen di akhir sprint dan [Batch UAT M1](BATCH_UAT_M1.md). Yang tersisa: tab dan perangkat lain tidak mengetahui perpindahan yang masih menunggu, dan catatannya hilang bila halamannya tetap dimuat ulang. Rinciannya di bawah | Pengguna di tab lain bisa memindahkan klien yang sama tanpa tahu ada permintaan yang belum selesai. Server menolak perpindahan kedua dari versi yang sama, jadi tidak ada perpindahan ganda dari satu keadaan | Sinkronisasi antar-tab atau *idempotency key* butuh persetujuan pemilik proyek. **Sisa ini belum diterima untuk data asli** | Penerimaan sebelumnya hanya untuk development terkendali dan rilis terbatas, paling lama 30 hari |
| TD-19 | Rendah | Smoke test berjalan tepat sesudah alamat dibuat dan hanya menulis `fetch failed`, tanpa penyebabnya | Pemasangan yang berhasil bisa tercatat gagal, seperti rilis production pertama | Tulis `error.cause` di `scripts/smoke.mjs`, dan tunggu alamatnya siap sebelum memeriksa. Menyentuh pemasangan, jadi risikonya tinggi | Rilis production 26 Desember 2026 |
| TD-20 | Rendah | Penulisan yang masih menunggu sesudah layarnya ditutup diperiksa TanStack Query setiap 0 ms, karena `useGuardedWrite` memakai `gcTime: 0` | Browser bekerja sia-sia sampai jawabannya datang. Perpindahan tahap kini berhenti paling lama 30 detik; penulisan lain sampai browser menyerah. Tidak memengaruhi data | Beri jeda pembersihan yang wajar di `session/private-data.ts`, dan pastikan isian serta jawabannya tetap dibuang. Berisiko tinggi, karena dipakai semua penulisan | Perbaikan TD-18 |
| TD-21 | Rendah | Bila koneksi putus di celah sangat singkat antara klik dan pengiriman, tombol **Maju** terkunci dan pesannya "masih menunggu jawaban server", padahal belum ada yang terkirim | Pesannya baru benar sesudah tersambung. Tidak ada yang terkirim, dan offline sebelum ditekan tidak terdampak | Tolak langsung tanpa menunggu tersambung, misalnya lewat pilihan pengiriman di `useGuardedWrite`. File bersama, jadi berisiko tinggi | Self-review PR #121 |
| TD-22 | Rendah | Di local dan development, tombol dan dialog impor/ekspor konsultan hilang bila pembacaan ulang `/health` gagal, walau hasil lamanya masih ada. `require-consultant-bulk-data.ts` juga diawali BOM | Dialog yang sedang berjalan bisa tertutup. Production tidak terdampak karena fiturnya tertutup | Pakai data `/health` yang masih tersimpan; tetap tertutup bila belum ada. Hapus BOM saat berkasnya disentuh | [Tinjauan PR #120](https://github.com/coreisecconsulting/MIS-CIC/pull/120#issuecomment-8088532918) |

## Rincian TD-18

Berlaku untuk tombol **Maju** di papan dan formulir **Pindahkan** di rincian klien.

| Keadaan | Yang terjadi sesudah perbaikan |
|---|---|
| Sudah offline saat ditekan, atau koneksinya putus sebelum sempat terkirim | Tidak dikirim dan tidak ditahan, juga bila koneksinya langsung pulih. Disebut belum dipindahkan; pengguna mengulang sendiri |
| Tidak ada jawaban dalam 30 detik, atau koneksi putus sesudah dikirim | Disebut **belum pasti**, bukan gagal. Papan atau rinciannya dibaca ulang, dan tidak ada pengiriman ulang otomatis |
| Permintaan itu ternyata tersimpan belakangan | Papan menyebut tahapnya yang sekarang pada pembacaan berikutnya. Mengulang dari versi lama ditolak server |
| Halaman ditutup atau dimuat ulang selagi menunggu | Browser meminta konfirmasi. **Tidak dijamin**, terutama di HP. Bila tetap dimuat ulang, catatannya hilang |
| **Pindahkan** di rincian selagi Maju menunggu | Terkunci dengan penjelasan |
| Perpindahan berikutnya tidak sempat terkirim, padahal yang sebelumnya belum pasti | Tetap disebut **belum pasti** sampai tahap terbarunya terbaca. Ditambah keterangan bahwa yang terakhir tidak dikirim |

**Yang tersisa:** tab atau perangkat lain tidak mengetahui perpindahan yang menunggu. Dari versi yang sama, server menerima satu dan menolak yang lain. Bila yang lain sudah membaca versi baru, perpindahannya sah dan tercatat atas nama pelakunya. **Yang diharapkan dari pengguna:** sesudah pesan "belum pasti", periksa tahap dan riwayatnya sebelum memindahkan lagi, dan pakai satu tab untuk klien yang sama.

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
