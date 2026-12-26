# Pengecualian: Rilis Production Terbatas

> **BERLAKU 26 Desember 2026 sampai 25 Januari 2027**, disetujui tertulis oleh pemilik proyek, hanya untuk commit `7d0b29c`. Bukan izin operasional, dan bukan izin untuk commit lain atau [EOR](../06-planning/EARLY_OPERATIONAL_RELEASE.md).

**Disusun:** 26 Desember 2026 · **Status syarat:** [PRODUCTION_READINESS](PRODUCTION_READINESS.md) · **Cara memasang:** [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md)

## 1. Yang dikecualikan

Hanya satu aturan: "rilis production pertama menunggu Phase R". Pengecualian ini mengizinkan **satu rilis terbatas** lebih dulu.

**Phase R tidak dihapus dan tidak dianggap terpenuhi.** Seluruhnya tetap wajib sebelum penggunaan operasional atau data nyata apa pun. Pengecualian ini tidak bisa diperluas menjadi izin operasional.

## 2. Yang boleh dan tidak

| Boleh | Tidak boleh |
|---|---|
| Halaman depan publik bertanda `noindex`, dengan teks yang sudah disetujui pemilik proyek | Data bisnis nyata, atau data pribadi klien, konsultan, dan member |
| Dashboard **kosong** untuk akun Super Admin | Data demo atau fiktif. Riwayat klien tidak bisa dihapus, jadi akan menetap di database production |
| Email dan nama Super Admin sebagai satu-satunya data pribadi | Impor, ekspor untuk pekerjaan, dan akun peran lain |
| Memasang ulang dengan pengecualian baru | Pendaftaran publik, layanan berbayar, atau memakai database dan login Google milik development |

Demonstrasi dengan data fiktif dilakukan di development.

## 3. Syarat sebelum disetujui

1. Tingkat A di PRODUCTION_READINESS terpenuhi seluruhnya, termasuk A10 (tidak ada *route* yang menangkap alamat utama).
2. B3 sampai B7 terpenuhi: UAT dicatat, TD-14 dan TD-15 lulus, TD-05 ditutup sesudah tinjauan independen, TD-18 diputuskan, dan teks halaman depan disetujui. **TD-05 tidak bisa dikecualikan.**
3. CI commit yang dirilis lulus di `main`, dan isinya sama dengan yang sudah lulus UAT di development.

### TD-18 selama rilis terbatas

Disetujui pemilik proyek, 26 Desember 2026:

- TD-18 diterima **hanya** untuk rilis ini, karena tidak ada klien yang bisa dipindahkan.
- Paling lama **30 hari** sejak pengecualian berlaku.
- TD-18 tetap terbuka, dan diputuskan lagi sebelum klien pertama dimasukkan.

## 4. Berakhir atau dihentikan

- Berakhir pada tanggal di Bagian 5, atau saat Phase R disetujui, mana yang lebih dulu. Sesudah itu aplikasinya ditutup, kecuali ada izin tertulis baru.
- Aplikasi **segera ditutup** dengan melepas alamatnya bila: ada temuan keamanan sedang atau lebih, ada data yang dilarang di dalamnya, alamat production dijawab lingkungan lain, atau kuota paket Free mendekati habis.
- Menutup aplikasi tidak menghapus database.

## 5. Persetujuan pemilik proyek

Diputuskan pemilik proyek; Claude hanya menuliskannya.

| Isian | Nilai |
|---|---|
| Commit di `main` (40 karakter) | `7d0b29c0d073af1f333e0232ed4ed8eea0e3da81` |
| Berlaku mulai dan sampai (paling lama 30 hari) | 26 Desember 2026 sampai 25 Januari 2027 |
| Akun yang boleh masuk | Super Admin saja; jumlahnya: 1 |
| Teks halaman depan disetujui (ya/tidak, tanggal) | Ya, laptop dan HP, 26 Desember 2026 |
| Halaman depan boleh masuk mesin pencari | Tidak, selama rilis terbatas |
| Keputusan TD-18 untuk rilis ini | Diterima paling lama 30 hari, dengan pemantauan harian |
| Keputusan TD-16 untuk rilis ini | Diterima paling lama 30 hari; token development diganti sebelum itu |
| Langkah UAT yang ditunda | 1.9, 3.5 dan 3.7 sebagian, dan 3.6. Wajib selesai sebelum fitur terkait dipakai. 1.3 dan 1.8 lulus di production |
| Pernyataan persetujuan, nama, dan tanggal | Disetujui pemilik proyek, 26 Desember 2026 |
