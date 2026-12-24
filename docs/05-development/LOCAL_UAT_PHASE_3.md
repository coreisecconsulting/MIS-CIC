# UAT Lokal Phase 3

**Status:** siap dijalankan · **Versi yang diuji:** `development` `1b3c16f` · **Diperbarui:** 24 Desember 2026

UAT (*user acceptance test*) adalah mencoba aplikasi seperti pengguna, untuk memastikan hasilnya sesuai kebutuhan. Panduan ini dijalankan di komputer sendiri, dengan data fiktif. Tidak ada yang tersambung ke internet, Cloudflare, atau database development.

**Jangan memasukkan data orang sungguhan**, juga di tangkapan layar: repository ini publik.

## 1. Yang bisa dan tidak bisa dibuktikan di sini

| Dibuktikan di sini | Baru bisa sesudah deploy ([rencana](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md)) |
|---|---|
| Alur layar, isian, dan pesan kesalahan | Login Google. Di sini diganti tombol "Akun contoh" yang hanya ada di komputer sendiri |
| Hak akses setiap peran | Penolakan akun Google yang tidak terdaftar |
| Data acuan, konsultan, impor, dan ekspor | Domain, HTTPS, sertifikat, dan noindex |
| Riwayat Aktivitas dan pengakhiran sesi | Waktu proses (CPU) dan kuota D1. Kecepatan di komputer sendiri **bukan** ukurannya |
| Tampilan ukuran HP di browser | Dibuka dari HP sungguhan; akun contoh hanya bekerja di `localhost` |
| Hasil ekspor di Excel | Rollback dan pemulihan database |

## 2. Menyiapkan

UAT memakai folder sendiri, `D:\company\CIC-uat`, dengan database lokalnya sendiri. Folder kerja lain tidak tersentuh. Semua perintah di bawah diketik di **PowerShell**.

**Hanya bila folder itu belum ada** (untuk komputer ini sudah disiapkan):

```powershell
git -C D:\company\CIC fetch origin
git -C D:\company\CIC worktree add --detach D:\company\CIC-uat 1b3c16f
cd D:\company\CIC-uat
pnpm install --frozen-lockfile
```

**Menjalankan aplikasi:**

```powershell
cd D:\company\CIC-uat
pnpm dev
```

Perintah itu juga menyiapkan database lokal dan akun contoh; data yang sudah ada tidak dihapus. Tunggu sampai muncul `Local: http://localhost:5173/`, biarkan jendelanya terbuka, lalu buka **http://localhost:5173/app/masuk**. Untuk berhenti, tekan `Ctrl+C` di jendela itu. Datanya tetap ada saat dijalankan lagi.

**Membuat berkas konsultan fiktif** (sudah tersedia di `D:\company\CIC-uat-data`). Memakai `cmd` supaya hurufnya tidak dirusak PowerShell:

```powershell
cd D:\company\CIC-uat
mkdir D:\company\CIC-uat-data -Force
cmd /c "node scripts\create-sample-consultants.mjs > D:\company\CIC-uat-data\konsultan-uji.csv"
```

| Berkas | Isi |
|---|---|
| `konsultan-uji.csv` | 210 konsultan fiktif, semuanya benar |
| `konsultan-salah.csv` | 6 baris: 1 benar dan 5 sengaja salah. Bila belum ada, salin beberapa baris dari berkas di atas lalu ubah sesuai skenario C2 |

**Mengulang dari awal.** Hentikan aplikasi, lalu ganti nama database lokal UAT. Data lama tidak terhapus:

```powershell
cd D:\company\CIC-uat\apps\api
Rename-Item .wrangler ".wrangler-lama-$(Get-Date -Format yyyyMMdd-HHmm)"
```

**Masalah umum:** bila `pnpm dev` menyebut alamat 5173 atau 8787 sudah dipakai, tutup jendela lain yang menjalankan aplikasi ini lebih dulu.

## 3. Akun contoh

| Akun | Menu yang tampil | Yang boleh pada konsultan |
|---|---|---|
| Alya (Super Admin) | Beranda, Konsultan, Pengguna, Kategori, Riwayat Aktivitas, Status | Semua |
| Bagas (Manajemen) | Beranda, Konsultan, Status | Lihat dengan kontak, ekspor |
| Citra (Operasional) | Beranda, Konsultan, Status | Semua |
| Dimas (QA) | Beranda, Konsultan, Status | Lihat tanpa kontak dan catatan |
| Eka (Marketing) | Beranda, Konsultan, Status | Lihat tanpa kontak dan catatan |
| Farhan (Konsultan) | Beranda, Status, Profil | Hanya profilnya sendiri |

Ganti akun: **menu akun** di kanan atas → **Keluar**, lalu pilih akun lain.

## 4. Skenario

Kerjakan berurutan, karena data satu bagian dipakai bagian berikutnya. Tandai **Lulus**, **Gagal**, atau **Tidak jelas**. Perkiraan waktu semuanya sekitar 90 menit.

### A. Masuk dan hak akses

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| A1 | – | Buka `http://localhost:5173` | Halaman depan tampil, dengan tombol Masuk |
| A2 | Semua | Masuk bergantian dengan keenam akun | Menunya persis seperti tabel di Bagian 3 |
| A3 | Dimas | Ketik alamat `/app/pengguna` | "Tidak punya akses" |
| A4 | Farhan | Ketik alamat `/app/konsultan` | "Tidak punya akses" |
| A5 | Alya | Keluar, lalu tekan tombol kembali di browser | Diminta masuk lagi; data tidak tampil |

### B. Kategori dan pengguna

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| B1 | Alya | **Kategori** → kelompok **Angkatan** → **Tambah pilihan** `Angkatan Uji 1` | Tampil dengan kode `angkatan-uji-1` |
| B2 | Alya | Kelompok **Bidang usaha** → tambah `Perdagangan` | Kode `perdagangan`. Di profil konsultan kelompok ini tampil sebagai "Bidang keahlian" |
| B3 | Alya | Tambah lagi `perdagangan` dengan huruf kecil | Ditolak karena sudah ada |
| B4 | Alya | Kelompok **Expertise** → pindahkan urutan satu pilihan, lalu muat ulang halaman | Urutan baru tetap |
| B5 | Alya | Nonaktifkan `Operasional`, lalu sebagai Citra buka formulir **+ Konsultan** | `Operasional` tidak ada di pilihan Expertise. Aktifkan kembali sesudahnya |
| B6 | Alya | **Pengguna** → **Tambah pengguna** `Gita Uji`, `gita@contoh.test`, peran Marketing | Tampil di daftar; `Gita Uji` muncul di halaman masuk |
| B7 | Alya | Tambah pengguna lain dengan email yang sama | Ditolak dengan pesan di isian Email |

**B1 dan B2 wajib berhasil** sebelum Bagian C; tanpa itu berkas impor ditolak.

### C. Impor

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| C1 | Citra | **Konsultan** → **Impor CSV** → **Unduh template** | Berkas berisi satu baris judul kolom |
| C2 | Citra | Pilih `konsultan-salah.csv` | "1 siap diimpor, 5 perlu diperbaiki". Disebutkan nomor baris dan sebabnya: email salah, kota `9999` tidak ada, angkatan tidak ada, email dan WA ganda, dan nama berisi rumus. **Jangan** tekan Impor |
| C3 | Citra | Di dialog yang sama, pilih `konsultan-uji.csv` | Hasil berkas lama hilang; nama berkas berganti; "210 siap diimpor" |
| C4 | Citra | Tekan **Impor 210 konsultan** | "210 masuk" |
| C5 | Citra | Pilih `konsultan-uji.csv` sekali lagi | "210 sudah ada"; tidak ada tombol Impor |
| C6 | Alya | **Pengguna**, saring **Nonaktif** | Akun konsultan uji semuanya Nonaktif, dan tidak muncul di halaman masuk |
| C7 | Dimas | Buka **Konsultan** | Tidak ada tombol Impor, Ekspor, atau + Konsultan |

### D. Daftar dan rincian konsultan

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| D1 | Citra | Cari `Konsultan Uji 0001` | Satu orang; buka rinciannya: WA, email, dan aktivitas `Mengajar;=1+1;x` tampil |
| D2 | Citra | Saring provinsi, kelas, expertise, dan ketersediaan; ganti urutan dan halaman | Hasil sesuai saringan. Muat ulang halaman: saringan tetap |
| D3 | Dimas | Buka rincian orang yang sama | Tanpa WA, email, link rapat, dan catatan |
| D4 | Dimas | Cari `konsultan-uji-0001@` | Tidak ada hasil: ia tidak boleh mencari lewat kontak |
| D5 | Citra | **+ Konsultan** → **Buat akun baru**, isi data fiktif, WA `+620000009999`, email `hana@contoh.test`, catatan `Catatan uji` | Tersimpan dengan kode berikutnya; akunnya nonaktif |
| D6 | Citra | Ulangi D5 dengan WA yang sama dan email lain | Ditolak di isian WA, tanpa menyebut pemiliknya |
| D7 | Citra | **+ Konsultan** → **Tautkan akun yang ada** → Farhan, lengkapi, simpan | Profil Farhan dibuat; akunnya tetap aktif |
| D8 | Citra | Buka D5 → **Ubah**, ganti panggilan dan domisili | Tersimpan dan langsung terlihat |
| D9 | Citra | Ubah ketersediaan menjadi **Tidak bersedia**, lalu saring **Tidak bersedia** | Orang itu ada di hasil |
| D10 | Citra | **Arsipkan**, saring **Terarsip**, lalu **Pulihkan** | Hilang dari daftar aktif, lalu kembali |
| D11 | Citra | Buka orang yang sama di dua tab. Simpan perubahan di tab pertama, lalu di tab kedua | Tab kedua ditolak dengan pesan sudah diubah orang lain; perubahan pertama tidak tertimpa |
| D12 | Citra | Arsipkan `Konsultan Uji 0002`, lalu impor lagi `konsultan-uji.csv` | "209 sudah ada, 1 terarsip"; orang itu tidak dipulihkan |

### E. Profil sendiri

Butuh D7.

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| E1 | Farhan | Buka **Profil** | Data sendiri tampil, **tanpa** catatan internal |
| E2 | Farhan | Ubah panggilan, domisili, aktivitas, dan WA `+620000008888` | Tersimpan |
| E3 | Farhan | Matikan **Bersedia menerima proyek baru** | Tersimpan; Citra melihat status yang sama di daftar |
| E4 | Farhan | Cari cara mengubah nama, email, kode, atau angkatan | Tidak bisa diubah |

### F. Ekspor

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| F1 | Citra | Saring **Semua status** ketersediaan → **Ekspor CSV** → **Unduh CSV** | Jumlah di dialog sama dengan jumlah di daftar |
| F2 | Citra | Buka berkasnya di Excel dengan klik dua kali | **Tidak ada sel berisi angka `2`** dan tidak ada peringatan rumus. Kolom boleh bergeser |
| F3 | Citra | Excel: **Data → Dari Teks/CSV**, pemisah **Koma** | Kolom rapi. Aktivitas tampil `Mengajar;'=1+1;x` dan WA diawali `'+62`; tanda `'` memang disengaja |
| F4 | Bagas | Ekspor | Berhasil, dengan email dan WA |
| F5 | Citra | Cari kata yang tidak ada, lalu ekspor | "Tidak ada konsultan yang cocok" |

Catat versi Excel dan pengaturan wilayahnya. Berkas hasil ekspor hanya untuk uji ini.

### G. Sesi dan perubahan hak

Pakai jendela biasa dan jendela **samaran** (*incognito*) sebagai dua perangkat.

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| G1 | Citra | Masuk di kedua jendela. Di jendela biasa: menu akun → **Perangkat masuk**, akhiri sesi lainnya | Jendela samaran diminta masuk lagi saat membuka halaman |
| G2 | Alya dan Dimas | Dimas masuk di jendela samaran. Alya mengubah peran Dimas menjadi **Operasional** | Dimas memuat ulang halaman: tombol Impor dan kontak muncul tanpa masuk ulang. Kembalikan ke **QA** |
| G3 | Alya dan Dimas | Alya mengubah status Dimas menjadi **Nonaktif** | Dimas keluar pada tindakan berikutnya dan hilang dari halaman masuk. Aktifkan kembali |
| G4 | Alya | Menonaktifkan akunnya sendiri | Ditolak |
| G5 | Citra dan Dimas | Citra membuka formulir **+ Konsultan**. Di tab lain jendela yang sama, keluar dan masuk sebagai Dimas. Kembali ke tab pertama, simpan | Tidak tersimpan, dan formulirnya tertutup. *Belum ada penjelasan di layar; sudah dicatat sebagai TD-02* |

### H. Riwayat Aktivitas

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| H1 | Alya | Buka **Riwayat Aktivitas** | Kejadian dari Bagian A sampai G ada, dengan pelaku yang benar dan jam WIB |
| H2 | Alya | Saring satu jenis kejadian, lalu tanggal hari ini | Hasil sesuai |
| H3 | Alya | Periksa kejadian konsultan, impor, dan ekspor | **Tidak ada** WA, isi catatan, isi pencarian, atau email konsultan |
| H4 | Alya | Cari cara mengubah atau menghapus catatan | Tidak ada |

Satu kali memeriksa berkas 210 baris menghasilkan 21 catatan "Berkas impor konsultan diperiksa". Itu memang disengaja, satu untuk setiap 10 baris.

### I. Tampilan HP

Di Chrome tekan `F12`, lalu `Ctrl+Shift+M`, dan pilih lebar 375.

| # | Akun | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| I1 | Citra | Daftar, rincian, formulir, impor, dan ekspor konsultan | Tidak ada gulir mendatar; tombol mudah ditekan; menu ada di bawah |
| I2 | Farhan | Profil dan ubah ketersediaan | Sama |
| I3 | Alya | Pengguna, Kategori, dan Riwayat Aktivitas | Sama |

## 5. Melaporkan masalah

Buat **Issue** di [GitHub](https://github.com/coreisecconsulting/MIS-CIC/issues/new), satu masalah per Issue. Issue bisa dibaca publik, jadi hanya data fiktif.

```text
Judul: [UAT] C4 - ringkasan masalah

Skenario    : C4
Akun        : Citra (Operasional)
Versi       : 1b3c16f
Browser     : Chrome 131, lebar 1280
Langkah     : 1. ...  2. ...
Diharapkan  : ...
Yang terjadi: ... (salin pesan errornya, termasuk kode permintaan bila ada)
Terulang    : selalu / kadang / sekali
Tingkat     : Kritis / Tinggi / Sedang / Rendah
Tangkapan layar:
```

| Tingkat | Artinya |
|---|---|
| Kritis | Data atau hak akses bocor, atau data hilang. **Celah keamanan jangan ditulis di Issue publik**; sampaikan langsung ke pemilik proyek |
| Tinggi | Pekerjaan utama tidak bisa diselesaikan |
| Sedang | Bisa diselesaikan dengan cara lain |
| Rendah | Tulisan, jarak, atau warna |

Tulis juga hal yang membingungkan walau tidak salah. Itu bukan cacat, tetapi berguna.

**UAT diterima** bila semua skenario dijalankan, tidak ada yang Kritis atau Tinggi, dan pemilik proyek menyetujui sisanya. Penerimaan ini **tidak** menggantikan pemeriksaan sesudah deploy, dan impor data sungguhan tetap dilarang.

## 6. Hasil

| Bagian | Tanggal | Penguji | Lulus | Gagal | Nomor Issue |
|---|---|---|---|---|---|
| A. Masuk dan hak akses | | | /5 | | |
| B. Kategori dan pengguna | | | /7 | | |
| C. Impor | | | /7 | | |
| D. Konsultan | | | /12 | | |
| E. Profil sendiri | | | /4 | | |
| F. Ekspor | | | /5 | | |
| G. Sesi | | | /5 | | |
| H. Riwayat Aktivitas | | | /4 | | |
| I. Tampilan HP | | | /3 | | |
