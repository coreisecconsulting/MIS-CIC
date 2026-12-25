# Draf Pengecualian: Rilis Production Terbatas

> **DRAF. BELUM BERLAKU.** Dokumen ini bukan izin rilis. Ia baru berlaku bila pemilik proyek mengisi dan menyetujui Bagian 5 secara tertulis. Selama Bagian 5 kosong, production tetap **NO-GO** dan `DEPLOY_PRODUCTION` tetap `false`.

**Disusun:** 26 Desember 2026 · **Status syarat:** [PRODUCTION_READINESS](PRODUCTION_READINESS.md) · **Cara memasang:** [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md)

## 1. Yang dikecualikan

Hanya satu aturan: "rilis production pertama menunggu Phase R". Pengecualian ini mengizinkan **satu rilis terbatas** lebih dulu.

**Phase R tidak dihapus dan tidak dianggap terpenuhi.** Seluruhnya tetap wajib sebelum penggunaan operasional atau data nyata apa pun. Pengecualian ini tidak bisa diperluas menjadi izin operasional.

## 2. Yang boleh dan tidak

| Boleh | Tidak boleh |
|---|---|
| Halaman depan publik, dengan teks yang sudah disetujui pemilik proyek | Data bisnis nyata, atau data pribadi klien, konsultan, dan member |
| Dashboard untuk akun Super Admin | Data demo atau fiktif. Riwayat klien tidak bisa dihapus, jadi akan menetap di database production |
| Email dan nama Super Admin sebagai satu-satunya data pribadi | Impor, ekspor untuk pekerjaan, dan akun peran lain |
| Memasang ulang dengan pengecualian baru | Pendaftaran publik, layanan berbayar, atau memakai database dan login Google milik development |

Demonstrasi dengan data fiktif dilakukan di development.

## 3. Syarat sebelum disetujui

1. Tingkat A di PRODUCTION_READINESS terpenuhi seluruhnya, termasuk A10 (alamat utama tidak lagi dilayani Worker development).
2. B3 sampai B6 terpenuhi: UAT dicatat, deploy development kedua berhasil, TD-18 diputuskan, dan teks halaman depan disetujui.
3. CI commit yang dirilis lulus di `main`, dan isinya sama dengan yang sudah lulus UAT di development.

## 4. Berakhir atau dihentikan

- Berakhir pada tanggal di Bagian 5, atau saat Phase R disetujui, mana yang lebih dulu. Sesudah itu aplikasinya ditutup, kecuali ada izin tertulis baru.
- Aplikasi **segera ditutup** dengan melepas alamatnya bila: ada temuan keamanan sedang atau lebih, ada data yang dilarang di dalamnya, alamat production dijawab lingkungan lain, atau kuota paket Free mendekati habis.
- Menutup aplikasi tidak menghapus database.

## 5. Persetujuan pemilik proyek

**Kosong berarti tidak berlaku.** Diisi pemilik proyek, bukan Claude.

| Isian | Nilai |
|---|---|
| Commit di `main` (40 karakter) | |
| Berlaku sampai | |
| Akun yang boleh masuk | Super Admin saja; jumlahnya: |
| Teks halaman depan disetujui (ya/tidak, tanggal) | |
| Halaman depan boleh masuk mesin pencari (ya/tidak) | |
| Keputusan TD-18 untuk rilis ini | |
| Pernyataan persetujuan, nama, dan tanggal | |
