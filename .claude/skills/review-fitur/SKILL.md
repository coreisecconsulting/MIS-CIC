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
3. Periksa kelas risiko yang ditulis di Pull Request menurut `docs/05-development/GIT_WORKFLOW.md` bagian 7; naikkan bila kurang tepat. Risiko tinggi butuh tinjauan independen, dan tinjauan ini dihitung hanya bila bukan dari penulisnya.
4. Pastikan CI hijau; jangan mengulang seluruh test untuk commit yang sama. Untuk menjalankannya: `git switch <branch>`, `pnpm install`, lalu `pnpm dev`. Coba dengan akun contoh yang berhak dan yang tidak berhak.
5. Kelompokkan hasilnya: **harus diperbaiki sebelum digabung** dan **bisa dirapikan nanti**. Tulis masukan dengan kalimat yang bisa langsung ditempel teman kerja ke Claude miliknya.
