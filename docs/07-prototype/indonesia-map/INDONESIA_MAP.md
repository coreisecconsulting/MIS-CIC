# Peta provinsi Indonesia

Peta di bagian Konsultan landing page. Berkas: `apps/web/src/features/landing/assets/indonesia-provinces.svg`. Saat ini hanya dimuat dalam mode pratinjau (`--mode demo`), tidak di build produksi.

## Sumber dan lisensi

| Hal | Nilai |
|---|---|
| Dataset | geoBoundaries gbOpen, Indonesia ADM1 (provinsi) |
| Halaman resmi | https://www.geoboundaries.org/ (API metadata: https://www.geoboundaries.org/api/current/gbOpen/IDN/ADM1/) |
| ID rilis | `IDN-ADM1-65028918` (snapshot `1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc`) |
| Tahun batas | 2017 (`boundaryYearRepresented`) |
| Sumber asli | OpenStreetMap, lewat Wambacher (https://wambachers-osm.website/boundaries/), diperbarui 19 Januari 2023 |
| Build geoBoundaries | 2 November 2026 |
| Berkas yang dipakai | `geoBoundaries-IDN-ADM1_simplified.geojson`, SHA-256 `1f75ba5b05d53793b235327a306b33af2195ccef8b388a10b2d90498d87b02a1` |
| Diunduh | 23 Desember 2026 |
| Lisensi | Open Data Commons Open Database License 1.0 (ODbL), https://opendatacommons.org/licenses/odbl/1-0/ ; rincian OpenStreetMap: https://www.openstreetmap.org/copyright |
| Pemakaian komersial dan redistribusi | Diizinkan |
| Kewajiban | Atribusi "© OpenStreetMap contributors" di dekat peta dengan tautan ke halaman lisensi. Berkas SVG adalah turunan basis data, jadi bila dibagikan tetap berlisensi ODbL (share-alike); berkasnya memuat keterangan itu. |

Atribusi ditampilkan di bawah legenda peta: "Peta: geoBoundaries, © kontributor OpenStreetMap, batas provinsi 2017." dengan tautan "Lisensi".

## Cakupan

34 bentuk provinsi (batas 2017). Empat provinsi hasil pemekaran 2022 belum punya bentuk sendiri; angkanya dijumlahkan ke bentuk induknya:

| Bentuk | Kode | Juga memuat |
|---|---|---|
| Papua | 91 | 93 Papua Selatan, 94 Papua Tengah, 95 Papua Pegunungan |
| Papua Barat | 92 | 96 Papua Barat Daya |

Jadi ke-38 kode provinsi tetap terpetakan. Setiap `path` membawa `data-code` (kode wilayah dua digit, sama dengan kolom `provinces.code` di DATA_DICTIONARY), `data-also`, `data-name`, dan `data-label` (titik angka). Data jumlah konsultan nanti cukup dikelompokkan per `province_code`; tidak ada perubahan database.

## Transformasi

1. Proyeksi ekuirektangular ke kotak 992 × 376, skala dan geseran disetel agar siluetnya berimpit dengan prototipe (tumpang tindih 95%).
2. Hanya cincin luar; pulau di bawah 1,5 piksel persegi dibuang.
3. Penyederhanaan Douglas–Peucker 0,6 piksel; koordinat dibulatkan 0,1.
4. Titik angka: titik berat pulau terbesar setiap provinsi.
5. Nama provinsi diganti ke Bahasa Indonesia dan kode ISO 3166-2 ke kode Kemendagri.

Hasil: 55,7 KB (21,2 KB gzip), lebih kecil dari peta prototipe (71,8 KB).

## Membuat ulang

```sh
curl -o idn.geojson "<simplifiedGeometryGeoJSON dari API metadata di atas>"
node docs/07-prototype/indonesia-map/convert.mjs idn.geojson apps/web/src/features/landing/assets/indonesia-provinces.svg
```

Unduh ke luar repository. Periksa SHA-256 dan `boundaryLicense` di metadata; bila ID rilis berubah, perbarui tabel di atas. Skrip tidak memakai dependency.

## Tidak dipakai

- Peta di prototipe: sumber dan lisensinya tidak diketahui, tidak disimpan di repository dan tidak ikut pratinjau publik.
- Natural Earth: domain publik, tetapi juga hanya 34 provinsi, jadi tidak menambah cakupan.
- Simplemaps: lisensinya tidak konsisten.
