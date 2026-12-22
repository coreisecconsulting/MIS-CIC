# Prototype Privacy Review

**Status:** final untuk Phase 2A (22 Desember 2026) · Salinan bersih belum dibuat

Repository ini **publik**. Prototipe asli tidak di-commit. Perlindungannya dua lapis: pola nama file prototipe di `.gitignore` (berlaku untuk semua kontributor) dan `.git/info/exclude` di komputer pengembang (hanya lokal).

Dokumen ini sengaja **tidak menyalin** nama, nomor, alamat, atau link dari prototipe. Rujukan memakai nomor baris.

## 1. Cara pemeriksaan

- Membaca seluruh data contoh di fungsi `init()` (baris 279–319) dan semua teks yang ditanam di layar.
- Menjalankan `scripts/check-secrets.mjs` pada file prototipe.
- Mencari pola email, nomor telepon, URL, kata kunci kredensial, dan rujukan internal.

## 2. Temuan

| ID | Jenis | Temuan (terbukti) | Risiko | Keterangan |
|---|---|---|---|---|
| PV-01 | Kredensial dan token | Tidak ditemukan. Pemindai secret lulus; tidak ada API key, token, atau kata sandi layanan | - | Kode sandi rapat contoh dibahas di PV-07 |
| PV-02 | Nama orang | 46 nama konsultan dibuat acak dari daftar nama depan dan belakang umum (baris 281). Ditambah satu konsultan utama, satu staf Tim Pusat, sekitar 11 pemilik usaha bergelar, 4 member, dan 2 pendaftar | Sedang | **Belum dipastikan fiktif.** Sesuai keputusan pemilik proyek, semua data contoh diperlakukan sebagai berpotensi sensitif. Di prototipe, nama itu dikaitkan dengan omzet, penghasilan, dan penilaian kelayakan |
| PV-03 | Email | 13 alamat memakai domain `contoh.id` dan subdomainnya | Sedang | `contoh.id` bukan domain cadangan untuk contoh. **Belum diverifikasi** apakah domain itu dimiliki pihak lain. Domain yang aman adalah `.test`, `.example`, atau `example.com` (RFC 2606, RFC 6761), seperti `contoh.test` di seed sekarang |
| PV-04 | Nomor telepon | 7 nomor tertulis dan sekitar 46 nomor dibuat otomatis, semuanya berformat nomor seluler Indonesia yang sah (`62812…`, `62813…`) | Sedang | Nomor itu mungkin milik orang sungguhan. Tombol WhatsApp di prototipe membuka `wa.me` ke nomor tersebut |
| PV-05 | Data usaha | 11 usaha dengan nama, bidang, kota, jumlah karyawan, rentang omzet, sumber modal, uraian usaha, dan isi hasil IBC (baris 287–299) | Sedang | Nama usaha yang umum bisa sama dengan usaha sungguhan, lalu terkesan punya masalah keuangan |
| PV-06 | Alamat | Alamat member memakai nama jalan sungguhan lengkap dengan nomor rumah (baris 318) | Rendah–sedang | Ganti dengan alamat yang jelas fiktif |
| PV-07 | Link rapat | Link `zoom.us/j/…` dengan ID dan kode sandi, serta link yang dibuat otomatis (baris 318, 526, 897), juga link `meet.google.com` | Sedang | ID acak bisa mengarah ke rapat orang lain. Ganti dengan alamat `example.com` |
| PV-08 | Keuangan | Nilai kontrak, termin, biaya, dan porsi per konsultan (baris 302–313) | Sedang | Belum dipastikan angka contoh; diperlakukan sebagai berpotensi sensitif dan diganti di salinan bersih |
| PV-09 | Informasi internal | Komentar kode menyebut nama organisasi lain dan kode fitur internalnya (baris 461 dan 522) | Sedang | Informasi internal yang tidak perlu dipublikasikan |
| PV-10 | Informasi bisnis | Nama program pelatihan dan angkatan, skema akad imbalan, isi dokumen dan versinya, serta jam layanan | Rendah | Belum dikonfirmasi boleh publik; di salinan bersih diganti nama netral |
| PV-11 | Aset merek | Logo CORe ISEC tertanam sebagai base64 | Rendah | **Belum diizinkan** masuk repository publik (keputusan 22 Desember 2026). Aplikasi dan salinan bersih memakai merek berbentuk teks |
| PV-12 | Pihak ketiga | Font dimuat dari Google Fonts, sehingga alamat IP pengunjung terkirim ke Google | Rendah | Untuk produksi disarankan font disimpan sendiri ([UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md) bagian 2) |
| PV-13 | Metadata | Tag `claude:search` berisi deskripsi aplikasi (baris 7) | Rendah | Tidak sensitif |

## 3. Keputusan yang sudah diambil

- **Prototipe asli tetap privat** (keputusan pemilik proyek, 22 Desember 2026). Prototipe tidak di-commit, tidak diunggah, dan tidak diubah.
- **Semua data contoh di prototipe asli diperlakukan sebagai berpotensi sensitif**, karena belum dipastikan fiktif.
- **Salinan bersih boleh dibuat secara lokal** sesuai bagian 4. Salinan itu tidak masuk repository sebelum hasilnya ditinjau dan disetujui. Sampai Phase 2A ditutup, salinan belum dibuat.
- **Logo CORe ISEC belum boleh masuk repository publik.** Pakai merek berbentuk teks.
- **Perlindungan Git:** pola nama file prototipe asli ditambahkan ke `.gitignore`. Lapis lain di bagian 5 ditunda sebagai perbaikan keamanan terpisah.

## 4. Rencana salinan yang dibersihkan (usulan)

### 4.1 Tujuan

Acuan visual yang aman untuk repository publik: tampilan, tata letak, dan interaksi sama persis dengan prototipe asli; semua data fiktif dan jelas fiktif.

### 4.2 Cara membuat

1. Salin file asli ke folder kerja sementara di luar repository. File asli tidak disentuh.
2. Ganti **data sumber**, bukan hasil tampilannya. Hampir semua data dibuat oleh fungsi `init()` dari beberapa daftar, jadi cukup daftar itu yang diganti dan tampilan tetap utuh:

| Data | Lokasi di prototipe | Pengganti |
|---|---|---|
| Daftar nama depan dan belakang konsultan | Baris 281 | Nama depan umum dengan nama belakang penanda fiktif, misalnya "Ahmad Contoh" dan "Siti Fiktif". Panjang nama mirip aslinya, jadi tata letak tidak bergeser |
| Konsultan utama, staf Tim Pusat, pemilik usaha, member, pendaftar | Baris 285, 287–297, 318 | Pola yang sama, tanpa gelar yang mengarah ke orang tertentu |
| Nama usaha | Baris 287–297, 318 | "Usaha Kuliner Contoh", "Toko Retail Contoh", dan seterusnya, sesuai bidangnya |
| Email | Baris 286, 317, 318, 449–459 | Domain cadangan: `nama@contoh.test`; email lembaga `halo@coreisec.test` |
| Nomor telepon dan tautan `wa.me` | Baris 286, 298, 318, 404, 807–809, 876 | Pola yang tidak mungkin dipakai, `+62 000-0000-0001` (digit 0 setelah kode negara tidak dipakai nomor seluler). Tautan WhatsApp diarahkan ke `#` |
| Alamat | Baris 318 | "Alamat Contoh No. 1"; nama kota dan provinsi tetap, karena bukan data pribadi |
| Link dan kode sandi rapat | Baris 318, 526, 528, 897 | `https://zoom.example.com/j/0000000001`, `https://meet.example.com/contoh`, kode sandi `CONTOH` |
| Komentar rujukan internal organisasi lain | Baris 461, 522 | Dihapus |
| Hasil IBC dan uraian usaha | Baris 287–299 | Kalimat umum yang tidak menggambarkan usaha tertentu |
| Angka keuangan | Baris 302–313 | Angka bulat fiktif |
| Logo | Baris 233 (`.brand img`, base64) | Kotak bertuliskan "CORe ISEC"; logo asli belum diizinkan |
| Nama program dan angkatan | Baris 269 | "Program A Angkatan 1" dan seterusnya |

3. Tidak ada kode tampilan, CSS, atau logika interaksi yang diubah.

### 4.3 Pemeriksaan sebelum diajukan

- Pencarian otomatis harus kosong untuk: domain `contoh.id`, pola nomor `62[1-9]` sepanjang 9–13 digit, `zoom.us`, `meet.google.com` dengan kode rapat, `wa.me/62`, nama organisasi lain, dan nama jalan dari aslinya.
- `scripts/check-secrets.mjs` lulus.
- Pemeriksaan otomatis ditambah pencarian nama orang dan usaha dari prototipe asli: tidak boleh ada yang tersisa.
- Buka asli dan salinan berdampingan di 375 px dan 1280 px untuk keempat mode tampilan, lalu bandingkan setiap menu. Perbedaan hanya boleh pada isi data.
- Pemilik proyek memeriksa salinan sebelum commit.

### 4.4 Tempat dan cara menyimpan

- Lokasi usulan: `docs/07-prototype/reference/prototype-sanitized.html` (sekitar 290 KB).
- Commit dokumentasi terpisah setelah disetujui, dengan nama file yang tidak cocok dengan pola pemblokiran di bagian 5.

## 5. Perlindungan Git untuk semua kontributor (evaluasi)

`.git/info/exclude` hanya berlaku di satu komputer. Perlindungan untuk semua orang harus ikut di repository atau di GitHub.

| Lapis | Cara | Berlaku untuk | Bisa dilewati? | Area | Keadaan sekarang |
|---|---|---|---|---|---|
| 1. `.gitignore` | Pola `[Pp]rototipe*.html` | Semua clone setelah digabung | Ya, dengan `git add -f` | Root repository | **Dipasang di Phase 2A.** Tidak ada file proyek yang cocok dengan pola ini |
| 2. Pre-commit | `check-secrets.mjs` juga menolak nama file prototipe asli dan pola data sensitif yang jelas, misalnya domain `contoh.id` | Semua yang menjalankan `pnpm install` (hook dipasang otomatis lewat `prepare: lefthook install`) | Hanya dengan `--no-verify`, yang dilarang aturan proyek | `scripts/`, `.lefthook/` (area pemilik proyek) | Hook secret sudah ada; belum menolak prototipe |
| 3. CI | Langkah di job "Aturan branch dan migration" yang menjalankan `check-secrets.mjs` pada file yang berubah di Pull Request | Semua Pull Request, termasuk dari komputer tanpa hook | Tidak, bila status check diwajibkan ruleset | `.github/`, `scripts/` (area pemilik proyek) | **CI sekarang belum menjalankan pemindai secret** (terbukti dari `ci.yml` dan `check-pr.mjs`) |
| 4. GitHub | Secret scanning dan push protection (tersedia gratis untuk repository publik), ditambah ruleset yang mewajibkan status check sebelum merge | Semua push ke GitHub | Push protection bisa dilewati dengan alasan tercatat | Setelan repository (pemilik proyek) | Ruleset masih di daftar "Menunggu pemilik proyek" |

Catatan: secret scanning GitHub hanya mengenali kredensial, bukan data pribadi. Data pribadi hanya tertahan oleh lapis 1–3.

**Keputusan (22 Desember 2026):** lapis 1 disetujui dan dipasang. Lapis 2, 3, dan 4 **ditunda** sebagai perbaikan keamanan terpisah dan tidak dikerjakan tanpa persetujuan tersendiri. Rekomendasi awal tetap: lapis 1 dan 3 wajib, lapis 2 dianjurkan, lapis 4 diaktifkan pemilik proyek. Lapis 2 dan 3 menyentuh `scripts/`, `.lefthook/`, dan `.github/`, jadi dikerjakan oleh atau dengan izin pemilik proyek. Sekali sebuah file terdorong ke repository publik, menghapusnya butuh penulisan ulang riwayat dan salinannya mungkin sudah tersimpan pihak lain. Karena itu pencegahan lebih penting daripada pembersihan.

## 6. Keputusan

| No | Hal | Keadaan |
|---|---|---|
| 1 | Data prototipe fiktif atau tidak | Belum dipastikan; diperlakukan sebagai berpotensi sensitif |
| 2 | Angka keuangan, skema imbalan, nama program boleh publik | Belum dikonfirmasi; diganti di salinan bersih |
| 3 | Logo di repository publik | Belum diizinkan |
| 4 | Salinan bersih | Boleh dibuat lokal; commit menunggu tinjauan dan persetujuan |
| 5 | Perlindungan Git | Lapis 1 dipasang; lapis 2–4 ditunda |
