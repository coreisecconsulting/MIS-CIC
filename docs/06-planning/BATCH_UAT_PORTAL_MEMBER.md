# UAT Portal Member, Pengajuan, dan Landing

**Status:** disiapkan 30 Desember 2026 · **Lingkungan:** development, https://dev.coreisecconsulting.my.id · **Commit:** `9e88d5e` (cek di `/api/v1/health`)

Hanya data fiktif. Jangan memasukkan nama, nomor WhatsApp, keuangan, atau usaha orang sungguhan. Kolom Hasil diisi `Lulus`, `Gagal`, atau `Belum`; yang belum dicoba tetap `Belum`.

## 1. Akun uji

Masuk hanya lewat Google. Setiap email harus terdaftar sebagai *Test user* di Google Cloud **dan** di aplikasi. Pakai satu jendela samaran per akun.

| Peran | Halaman masuk | Cara mendapat akses |
|---|---|---|
| Tanpa akun | `/` | Tidak perlu |
| Super Admin, Operasional, QA, Konsultan | `/app/masuk` | Super Admin menambahkan emailnya di **Pengguna** |
| Member 1 dan Member 2 | `/portal/masuk` | **Belum tersedia lewat layar**, karena pendaftaran tertutup. Harus disiapkan pemilik proyek dulu |

Tanpa akun uji Member, U5 sampai U15 tidak bisa dijalankan di development.

## 2. Tanpa login

| # | Langkah | Lulus bila | Hasil |
|---|---|---|---|
| U1 | Buka `/`, gulir ke Konsultan | Ada tanda Data Demo, peta, Daerah Terbanyak, dan empat kartu "Konsultan Contoh" | Lulus, Claude, 30 Desember 2026, 1440 dan 390 px |
| U2 | Pilih keahlian SDM, lalu provinsi Jawa Timur, lalu Reset | Dua kartu (A dan D), lalu satu (A), lalu empat | Lulus, sama |
| U3 | Klik Sumatera Barat di peta; Reset; klik Jawa Timur di Daerah Terbanyak | Satu kartu (B), lalu dua (A dan C) | Lulus, sama |
| U4 | Buka `/portal/pengajuan` dan `/app/crm` | Dialihkan ke halaman masuk | Lulus, sama |

## 3. Member

| # | Langkah | Lulus bila | Hasil |
|---|---|---|---|
| U5 | Member 1 membuka Profil, mengisi WhatsApp `+62 000 0000 0001`, domisili, nama dan alamat usaha, lalu Simpan | Ada tanda berhasil dan kembali ke Beranda; isinya tetap ada saat Profil dibuka lagi | Belum |
| U6 | Pengajuan > Buat pengajuan > pilih layanan | Langkah 1 terbuka; nama, email, WhatsApp, dan kota sudah terisi | Belum |
| U7 | Kosongkan nama, Selanjutnya; lalu isi jumlah karyawan `-3` di langkah 2 | Keduanya ditolak dengan pesan di isiannya | Belum |
| U8 | Langkah 2: "Bersama pihak lain". Langkah 4: utang "Ya", lalu "Tidak" | Pertanyaan investor dan pihak terlibat muncul; dua rincian utang muncul lalu hilang | Belum |
| U9 | Tekan Kembali, lalu maju lagi; buka Menu > Profil | Jawaban tetap ada; muncul konfirmasi sebelum meninggalkan formulir | Belum |
| U10 | Langkah 5: kirim tanpa mencentang pernyataan, lalu centang dan kirim | Ditahan, lalu "Pengajuan berhasil dikirim." dan tampil di riwayat | Belum |
| U11 | Ulangi U6 sampai U10 di HP | Satu kolom, tidak bergeser ke samping, semua tombol terjangkau | Belum |
| U12 | Member 2 membuka Pengajuan | Pengajuan Member 1 tidak terlihat | Belum |

## 4. Tim Pusat dan Konsultan

| # | Langkah | Lulus bila | Hasil |
|---|---|---|---|
| U13 | Operasional membuka CRM, lalu rincian klien baru | Usaha Member 1 ada di Klien Baru, tahap Lead masuk, sumber pendaftaran member | Belum |
| U14 | Di rincian itu, cari jawaban keuangan dan akad | Tidak ada. Isi formulir belum bisa dibaca siapa pun di Tim Pusat (Q-63) | Belum |
| U15 | QA membuka klien yang sama | Kontak pemilik dan nama member tidak tampil | Belum |
| U16 | Operasional membuat proyek untuk klien Layak, lalu menyaring konsultan menurut keahlian dan wilayah tugas | Daftarnya mengikuti kedua saringan; yang tidak bersedia tidak tampil | Belum |
| U17 | Konsultan membuka `/app/crm` dan `/app/klien` | Tidak ada data klien | Belum |

| U18 | Member 1 mengirim pengajuan kedua dengan layanan lain; Operasional membuka **Pengajuan** | Keduanya tampil, terbaru lebih dulu, dengan layanan, waktu WIB, dan status Terkirim. Tidak ada jawaban formulir | Belum |
| U19 | Di sana, saring status dan layanan, cari nama usaha, lalu tekan nama usahanya | Daftarnya mengikuti saringan; rincian klien terbuka | Belum |
| U20 | Manajemen, Marketing, QA, dan Konsultan mencari menu Pengajuan, lalu membuka `/app/pengajuan` | Menunya tidak ada, dan halamannya "Tidak punya akses" | Belum |

U18 sampai U20 membutuhkan versi yang memuat tugas 2D-1 dan migration `0016`, bukan `9e88d5e`.

U6 sampai U10 dan U12 sampai U14 sudah lulus **di komputer lokal** pada `9e88d5e` dengan akun contoh. Penyimpanan profil di U5 juga lulus, tetapi tanda berhasilnya tidak diperiksa. Itu bukan hasil development.

## 5. Yang belum ada

- Tim Pusat membaca isi pengajuan dan mengubah statusnya (2D-2, Q-63).
- Simpan draf. Isian yang belum dikirim hilang bila halamannya ditinggalkan sesudah dikonfirmasi.
- Pendaftaran member, peran Lead Consultant, penjadwalan, unggah dokumen, dan hasil assessment.
- Direktori konsultan sungguhan. Yang tampil di landing hanya data demo, dan tidak ada di production.
