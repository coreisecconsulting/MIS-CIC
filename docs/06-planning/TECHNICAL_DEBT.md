# Utang Teknis

Hal yang diketahui, tidak menahan rilis, dan belum dikerjakan. Pindahkan ke PROGRESS saat selesai.

| ID | Tingkat | Hal | Dampak | Usulan | Asal |
|---|---|---|---|---|---|
| TD-05 | Sedang | Hanya impor yang membatasi ukuran permintaan. Endpoint tulis lain membaca seluruh JSON sebelum memeriksanya | Pengguna yang sudah login bisa menghabiskan CPU satu permintaan; tidak membuka data | Pasang `bodyLimit` untuk semua endpoint tulis, dengan batas kecil | [Tinjauan PR #51](https://github.com/coreisecconsulting/MIS-CIC/pull/51#issuecomment-8000240765) |
| TD-06 | Rendah | Pemeriksaan email dan WA lewat impor tercatat, tetapi tidak dibatasi jumlahnya | Orang yang memang boleh melihat kontak bisa memeriksa 10 kontak per permintaan. Terlihat di Riwayat Aktivitas | Batasi bila ada penyalahgunaan; butuh keputusan tentang batasnya | [Tinjauan PR #51](https://github.com/coreisecconsulting/MIS-CIC/pull/51#issuecomment-8000240765) |
| TD-03 | Rendah | Catatan "halaman terakhir terkirim" berarti server melayani setiap halaman ekspor itu secara berurutan sampai habis. Bukan bukti semua profil yang cocok ikut terkirim (TD-04), dan bukan bukti berkasnya diunduh | Super Admin tidak bisa memakai catatan ini sebagai bukti kelengkapan | Batas yang wajar untuk development | Perbaikan T6 |
| TD-04 | Rendah | Ekspor beberapa halaman tidak memakai satu keadaan database. Bila nilai urutan profil di batas halaman berubah di tengah ekspor (misalnya namanya diganti saat urut nama), banyak profil bisa terlewat sekaligus, dan "halaman terakhir terkirim" tetap tercatat. Tidak ada data tambahan yang terbuka | Hanya untuk lebih dari 200 profil dan urutan selain kode; urutan kode, yang tidak pernah berubah, tidak terpengaruh | Bandingkan jumlah baris dengan `matchedRows`, atau selalu ekspor urut kode. **Target: sebelum berkas ekspor dipakai untuk pekerjaan** | Tinjauan PR #47 dan [PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) |
| TD-07 | Rendah | Perlindungan rumus belum dicoba di Excel, Google Sheets, atau LibreOffice sungguhan | Dibuktikan dengan tiruan pembaca CSV untuk pemisah koma, titik koma, dan tab | Buka satu ekspor contoh berisi `Mengajar;=1+1;x` di Excel dengan pengaturan Indonesia | [Tinjauan PR #50](https://github.com/coreisecconsulting/MIS-CIC/pull/50#issuecomment-8000239746) |
| TD-08 | Rendah | JSON yang rusak atau kosong dijawab 500, bukan 400, dan tercatat sebagai error server. Berlaku untuk semua endpoint tulis; sudah ada sebelum Phase 3 | Log error berisi kejadian yang bukan kesalahan server | Ubah menjadi 400 di `platform/http/validate.ts`. **Target: bersama TD-05, sebelum impor sungguhan** | [Tinjauan PR #53](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848) |
| TD-09 | Info | Catatan ekspor versi lama tidak punya rahasia, dan nilai kosongnya diterima sebagai kunci, sehingga posisi halaman bisa dikarang | Hanya untuk ekspor milik sendiri yang dimulai kurang dari 15 menit sebelum pergantian versi. Tidak terjadi di Cloudflare, karena versi lama tidak pernah dipasang di sana | Tolak rahasia yang kosong. **Target: sebelum production, atau saat bentuk catatan ekspor berubah lagi** | [Tinjauan PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) |
| TD-12 | Rendah | `DELETE /me/sessions` (keluar dari semua perangkat) tidak dicatat di Riwayat Aktivitas, sedangkan mengakhiri satu sesi dicatat | Belum ada layar yang memakainya, dan hanya bisa mengakhiri sesi milik sendiri | Catat saat layarnya dibuat | Perbaikan tinjauan PR #67 |
| TD-13 | Rendah | Kata pencarian di Database Konsultan dan Pengguna ditulis di alamat halaman dan alamat API. Isinya bisa berupa nama, email, atau nomor WA | Tertinggal di riwayat browser komputer bersama, dan ikut bila alamatnya disalin. Tidak masuk log aplikasi (yang dicatat hanya pola route) dan tidak dikirim ke situs lain (`Referrer-Policy`). Catatan milik Cloudflare belum diperiksa karena belum ada yang dipasang. Hasilnya selalu dibaca ulang dengan hak akses yang sedang masuk | Pakai cara pencarian klien (P4-05) di sini juga setelah terbukti | Keputusan tombol Kembali, 24 Desember 2026 |
| TD-14 | Rendah | Papan CRM: bila jawaban tombol **Maju** hilang tepat saat papan sedang ditutup (sekitar 0,1 detik), peringatannya ikut hilang dan tidak ada pemberitahuan pengganti | Pengguna tidak tahu hasilnya belum pasti. Perpindahan tetap tercatat paling banyak satu kali, tidak ada ajakan mengulang, dan papan menampilkan tahap yang benar saat dibuka lagi | Sampaikan pemberitahuan juga bila papan ditutup sesaat sesudah peringatannya tampil. **Diuji di staging (3.9) dan diputuskan lagi sebelum production** | Uji Chrome P4-08; diterima pemilik proyek 25 Desember 2026 |
| TD-15 | Rendah | Papan CRM: bila pengguna kembali ke papan sebelum jawaban **Maju** datang, kartunya sudah di tahap baru tanpa peringatan, dan tombol **Maju** sudah aktif | Pengguna yang mengira perpindahannya belum terjadi bisa menekan lagi dan memindahkan klien satu tahap lebih jauh. Riwayatnya tidak bisa dihapus; klien hanya bisa dimundurkan dengan alasan. Menekan dari papan yang masih memuat tahap lama ditolak server | Tandai kartu yang jawabannya masih ditunggu, juga sesudah papan dibuka lagi. **Diuji di staging (3.10) dan diputuskan lagi sebelum production** | Uji Chrome P4-08; diterima pemilik proyek 25 Desember 2026 |
| TD-16 | Sedang | Token Cloudflare development berizin lebih luas daripada yang dibutuhkan. Token production belum pernah dipakai dan izinnya belum diperiksa | Bila token bocor, yang bisa diubah lebih dari Worker dan database proyek ini | Buat token tersendiri per lingkungan sesuai [PRODUCTION_RUNBOOK bagian 3](../04-infrastructure/PRODUCTION_RUNBOOK.md#3-token-cloudflare-dengan-izin-sesedikit-mungkin), lalu cabut yang lama. **Target: sebelum production** | Diterima pemilik proyek untuk pemasangan staging pertama, 25 Desember 2026 |
| TD-17 | Rendah | Empat batas waktu test terlampaui sekali di komputer pengembangan (Windows, 8 CPU, 16 GB), 26 Desember 2026, saat test API dan web berjalan bersamaan. Rinciannya di bawah | Pemeriksaan lokal bisa merah tanpa ada kode yang salah. CI tidak terdampak | Bila terulang, catat beban CPU saat itu sebelum menyimpulkan. Jangan memperbesar batas waktu, melewati test, atau melemahkan pemeriksaannya. Untuk sementara, ulangi kedua suite satu per satu | Pemeriksaan PR #105 |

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

**Dugaan, belum dibuktikan:** keduanya berebut CPU atau disk di komputer itu, mungkin ditambah program lain yang sedang berjalan. Pemakaian CPU, memori, dan disk tidak dicatat, dan keadaannya baru terjadi satu kali. Karena CI lulus dengan cara yang sama, berjalan bersamaan saja bukan penjelasan yang cukup.
