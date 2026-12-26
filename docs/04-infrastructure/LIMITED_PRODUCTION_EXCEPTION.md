# Draf Pengecualian: Rilis Production Terbatas

> **DRAF. BELUM BERLAKU.** Dokumen ini bukan izin rilis. Ia baru berlaku bila pemilik proyek mengisi semua baris Bagian 5 dan menyetujuinya secara tertulis. Selama masih ada yang kosong, production tetap **NO-GO** dan `DEPLOY_PRODUCTION` tetap `false`.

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

Usulan yang sudah disetujui pemilik proyek pada prinsipnya, 26 Desember 2026. Baru berlaku bila ditulis di Bagian 5:

- TD-18 diterima **hanya** untuk rilis ini, karena tidak ada klien yang bisa dipindahkan.
- Paling lama **30 hari** sejak pengecualian berlaku.
- TD-18 tetap terbuka, dan diputuskan lagi sebelum klien pertama dimasukkan.

## 4. Berakhir atau dihentikan

- Berakhir pada tanggal di Bagian 5, atau saat Phase R disetujui, mana yang lebih dulu. Sesudah itu aplikasinya ditutup, kecuali ada izin tertulis baru.
- Aplikasi **segera ditutup** dengan melepas alamatnya bila: ada temuan keamanan sedang atau lebih, ada data yang dilarang di dalamnya, alamat production dijawab lingkungan lain, atau kuota paket Free mendekati habis.
- Menutup aplikasi tidak menghapus database.

## 5. Persetujuan pemilik proyek

**Selama masih ada baris yang kosong, pengecualian ini tidak berlaku.** Diisi pemilik proyek; Claude hanya menuliskan batas yang sudah diputuskan.

| Isian | Nilai |
|---|---|
| Commit di `main` (40 karakter) | |
| Berlaku mulai dan sampai (paling lama 30 hari) | |
| Akun yang boleh masuk | Super Admin saja; jumlahnya: |
| Teks halaman depan disetujui (ya/tidak, tanggal) | |
| Halaman depan boleh masuk mesin pencari | Tidak, selama rilis terbatas |
| Keputusan TD-18 untuk rilis ini | |
| Pernyataan persetujuan, nama, dan tanggal | |
