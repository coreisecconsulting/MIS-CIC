# Data wilayah: provinsi, kabupaten, dan kota

**Status:** dipakai sejak migration `0004_regions.sql` (C1, 23 Desember 2026) · **Pemilik:** modul `master-data` (lihat [MODULE_BOUNDARIES](../../01-architecture/MODULE_BOUNDARIES.md))

## Sumber dan lisensi

| Hal | Isi |
|---|---|
| Sumber resmi | Keputusan Menteri Dalam Negeri Nomor 300.2.2-2138 Tahun 2025 tentang Pemberian dan Pemutakhiran Kode, Data Wilayah Administrasi Pemerintahan, dan Pulau (ditetapkan 25 April 2025) |
| Salinan terbaca mesin | [cahyadsn/wilayah](https://github.com/cahyadsn/wilayah), berkas `db/wilayah.sql`, commit `d68e8d5516f969d1905d0b2940f20034becb0db7` (13 Februari 2026). Kepala berkasnya menyebut Kepmendagri 300.2.2-2138 Tahun 2025 |
| SHA-256 berkas sumber | `c4c3396d9380d4edee072af1d9dff83573b574d7cd00a6562cf82e200e954031` |
| Lisensi salinan | MIT, "Copyright (c) 2017-2025 Cahya DSN". Teks lisensi lengkap disalin di bawah, sesuai syaratnya. Lisensi ini berlaku untuk salinan dan susunannya oleh pembuatnya, bukan untuk data pemerintahnya (lihat "Hak redistribusi") |
| Isi yang dipakai | Hanya tingkat provinsi (kode dua angka) dan kabupaten/kota (kode `NN.NN`). Kecamatan, desa, pulau, luas, dan penduduk tidak dipakai |
| Jumlah | 38 provinsi; 514 kabupaten dan kota (416 kabupaten, 98 kota). Sama dengan jumlah yang diumumkan untuk Kepmendagri 2025 |
| Diperiksa | 23 Desember 2026 |

**Hak redistribusi.** Ada dua hal yang terpisah:

1. **Salinan terbaca mesin (berkas `wilayah.sql`).** Berlisensi MIT dari pembuatnya. MIT mengizinkan pemakaian, perubahan, dan redistribusi, termasuk komersial, dengan syarat teks lisensi dan pemberitahuan hak cipta disertakan. Syarat itu dipenuhi di bagian akhir dokumen ini. Lisensi ini milik salinan tersebut, bukan lisensi repository MIS-CIC (repository ini belum menetapkan lisensi sendiri).
2. **Data pemerintah di dalamnya (kode dan nama wilayah).** Ditetapkan Kepmendagri dan dipakai luas sebagai acuan resmi. Kode dan nama adalah fakta, bukan ciptaan. UU 28/2014 tentang Hak Cipta Pasal 42 menyatakan tidak ada hak cipta atas peraturan perundang-undangan, dan Pasal 43 huruf b membatasi hak cipta atas penggandaan yang dilakukan oleh atau atas nama pemerintah. Kepmendagri adalah keputusan, bukan peraturan perundang-undangan dalam arti sempit, jadi penerapan pasal ini **belum dikonfirmasi penasihat hukum**. Dokumen resminya tidak memuat larangan penggandaan yang kami ketahui, tetapi PDF amandemennya belum terbaca (lihat di bawah).

Penilaian saat ini: risiko redistribusi rendah, karena yang dipakai hanya kode dan nama wilayah yang bersifat faktual dan diumumkan untuk umum. Tinjauan hukum ikut daftar Phase R (verifikasi yang belum selesai di PROGRESS).

**Belum diverifikasi.** Kepmendagri Nomor 300.2.2-2430 Tahun 2025 mengubah 300.2.2-2138. Menurut sumber sekunder, perubahannya menyangkut kepemilikan pulau antara Aceh dan Sumatera Utara (Kabupaten Aceh Singkil), bukan daftar provinsi atau kabupaten/kota. PDF resminya (peraturan.bpk.go.id, berupa hasil pindai) belum bisa dibaca langsung. Bila ternyata mengubah kabupaten/kota, buat migration baru.

**Berbeda dengan BPS.** Kode BPS untuk provinsi di Papua berbeda dengan kode Kemendagri (misalnya BPS 91 = Papua Barat, Kemendagri 91 = Papua). Aplikasi ini hanya memakai kode Kemendagri. Data dari BPS harus dipetakan dulu sebelum diimpor.

## Bentuk data

- `provinces.code`: dua angka, misalnya `32`. `sort_order` mengikuti urutan kode resmi.
- `cities.code`: empat angka tanpa titik, misalnya `3201` untuk kode Kemendagri `32.01`. Dua angka pertama selalu sama dengan `province_code` (dijaga `CHECK`).
- Nama ditulis seperti di sumber, termasuk awalan "Kabupaten" atau "Kota", sehingga "Kabupaten Bandung" dan "Kota Bandung" berbeda. Hanya spasi berlebih yang dirapikan.
- Nama provinsi DKI Jakarta mengikuti sumber ("Daerah Khusus Ibukota Jakarta"), walaupun UU 2/2024 memakai "Daerah Khusus Jakarta". Ubah lewat migration baru bila Kepmendagri berikutnya mengubahnya.

## API

Butuh login, tanpa izin khusus, karena bukan data pribadi dan dipakai di isian alamat dan wilayah tugas.

| Endpoint | Hasil |
|---|---|
| `GET /api/v1/regions/provinces` | 38 provinsi, urut kode resmi |
| `GET /api/v1/regions/cities?province=32` | Kabupaten dan kota satu provinsi, urut nama. Kode salah: 400. Provinsi tidak dikenal: 404 |

Biaya Free Plan: satu query per permintaan, paling banyak 38 baris dibaca untuk provinsi dan sekitar 40 untuk kota (index unik `province_code, name`). Provinsi yang tidak dikenal menambah satu query yang membaca satu baris.

## Membuat ulang migration

Hanya bila sumber resmi berubah, dan selalu sebagai migration **baru** (migration lama tidak diubah).

1. Unduh `db/wilayah.sql` dari commit yang dipilih ke folder di luar repository.
2. Periksa SHA-256 dan kepala berkasnya (nomor Kepmendagri).
3. Jalankan `node docs/02-database/regions/convert.mjs <wilayah.sql> <keluaran.sql>`. Skrip menolak data yang tidak berisi 38 provinsi dan 514 kabupaten/kota, kode induk yang hilang, atau nama ganda dalam satu provinsi.
4. Ubah keluarannya menjadi migration baru yang hanya berisi perbedaannya, lalu perbarui tabel di atas.

## Pemberitahuan lisensi salinan

```text
MIT License

Copyright (c) 2017-2025 Cahya DSN

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
