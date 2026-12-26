# Catatan untuk peninjau: persiapan rilis terbatas

**Status:** selesai. Codex menjawab **GO** untuk PR A, B, dan C di `5008ff3`, 26 Desember 2026. Isi di bawah adalah catatan sebelum tinjauan. Penulisnya Claude; tinjauan yang dijalankan Claude sendiri bukan tinjauan independen.

Yang belum digabung boleh digabung dalam urutan apa pun. **PR C sudah digabung 26 Desember 2026 sebelum ditinjau secara independen**, jadi tinjauannya dilakukan sesudah penggabungan; belum terpasang di mana pun.

| PR | Branch | Commit saat catatan ini ditulis | Isi |
|---|---|---|---|
| A | `fix/soft-launch` | Lihat Pull Request-nya | Halaman depan, noindex, dokumen |
| B, [#112](https://github.com/coreisecconsulting/MIS-CIC/pull/112) | `fix/request-body-limit` | `91eb73d` | TD-05. **Wajib ditinjau sebelum rilis production** |
| C, [#111](https://github.com/coreisecconsulting/MIS-CIC/pull/111) | `fix/crm-pending-note` | `ac75104`, sudah digabung (`b6009a1`) | TD-15 |
| C lanjutan, [#113](https://github.com/coreisecconsulting/MIS-CIC/pull/113) | Sama | `e8b422c` | Hanya test: penghitung waktu yang tertinggal |

Bila commit di Pull Request sudah lebih baru, tinjau yang terbaru dan sebut nomornya di hasil tinjauan.

## PR B: yang harus selalu benar

1. Isi JSON tepat 196.608 byte diterima; satu byte lebih dijawab 413. Yang dihitung byte yang benar-benar datang, bukan `Content-Length`.
2. Login, izin, dan pengirim diperiksa sebelum isinya dibaca.
3. Di luar komputer lokal, `POST /auth/local` menjawab 404 tanpa membaca isinya.
4. Endpoint tulis baru yang tidak membatasi ukurannya membuat test merah.
5. Perilaku impor CSV tidak berubah; test lamanya tidak disentuh.

**Coba dipatahkan:** jenis isi yang tidak biasa, `Content-Length` palsu atau kosong, aliran yang terpotong di tengah huruf, dan alamat yang menyamar sebagai komputer lokal.

**Di luar cakupan:** JSON rusak yang dijawab 500 (TD-08), dan batas panjang `userId` serta setiap `roleIds`.

**Permintaan berukuran besar hanya dikirim ke aplikasi lokal.** Jangan ke development atau production tanpa persetujuan pemilik proyek.

## PR C: yang harus selalu benar

1. Bila Maju menunggu lebih dari 1 detik, penjelasannya tampil, juga bila pengguna kembali sebelum Beranda sempat dimuat.
2. Penyimpanan yang cepat tidak menampilkan apa pun.
3. Penjaga pengiriman ganda, isolasi akun, dan pembacaan ulang papan tidak berubah.

## PR A: yang harus selalu benar

1. Tanpa mode pratinjau, halaman depan tidak menawarkan pendaftaran atau konsultasi. Satu-satunya jalan masuk adalah **Masuk**.
2. Production dan development bertanda `noindex`. Pengaturannya `indexed` di `scripts/deploy-config.mjs`; `_headers` yang berbeda ditolak test, dan smoke test memeriksanya di alamat sungguhan.
3. Draf pengecualian tetap **belum berlaku**, dan Phase R tidak dilonggarkan.

## Sesudah semuanya digabung

Satu pemasangan development, atas persetujuan pemilik proyek. Lalu Codex menguji ulang di versi itu:

- 3.10 dengan **kedua** cara kembali; TD-15 baru ditutup bila lulus.
- 3.9, impor CSV biasa, dan login Google.
- Halaman depan di laptop dan HP, serta `pnpm smoke https://dev.coreisecconsulting.my.id development`.

## Hasil tinjauan

Diisi peninjau: commit, temuan beserta tingkatnya, lalu GO atau NO-GO per Pull Request.
