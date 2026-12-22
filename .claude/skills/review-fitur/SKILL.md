---
name: review-fitur
description: Membantu pemilik proyek memeriksa Pull Request sebelum digabung ke development.
argument-hint: "[nomor PR atau nama branch]"
disable-model-invocation: true
---

Periksa $ARGUMENTS sebelum digabung ke `development`. Jangan menggabungkannya, dan jangan mengubah branch teman kerja tanpa diminta.

1. Jalankan `git fetch origin`, lalu baca `git diff origin/development...origin/<branch>`. Bila diberi nomor PR, cari nama branch-nya di halaman PR.
2. Periksa berurutan, dan sebutkan file serta barisnya:
   1. **Kebutuhan.** Sesuai spesifikasi, tanpa keputusan bisnis yang dikarang.
   2. **Hak akses.** Setiap route memakai `requires(...)`; cakupan data diperiksa di use case; kolom yang tidak boleh dilihat tidak di-`SELECT`; ada test untuk peran yang tidak berhak. Perubahan di `access.integration.test.ts` harus punya alasan kuat.
   3. **Database.** Migration baru, cocok dengan ERD, punya index untuk setiap daftar, dan tidak menghapus data.
   4. **Performa.** Tidak ada query di dalam loop, setiap daftar memakai `LIMIT`, dan query yang bisa digabung memakai satu batch.
   5. **Kerapian.** Mengikuti `docs/05-development/CODING_STANDARDS.md`, memakai komponen yang sudah ada, dan tanpa kode mati atau duplikat.
   6. **Test.** Menguji perilaku, bukan sekadar ada.
3. Untuk menjalankannya: `git switch <branch>`, `pnpm install`, `pnpm check`, lalu `pnpm dev`. Coba dengan akun contoh yang berhak dan yang tidak berhak.
4. Kelompokkan hasilnya: **harus diperbaiki sebelum digabung** dan **bisa dirapikan nanti**. Tulis masukan dengan kalimat yang bisa langsung ditempel teman kerja ke Claude miliknya.
