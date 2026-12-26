---
name: perbarui-branch
description: Mengambil perubahan terbaru dari development ke branch fitur yang sedang dikerjakan. Pakai di awal hari kerja, sebelum membuat Pull Request, atau saat GitHub menyatakan ada konflik.
---

1. Pastikan sedang di branch `feature/*` atau `fix/*`. Bila tidak, tawarkan `/mulai-fitur`.
2. Simpan pekerjaan yang belum di-commit sebagai commit. Jangan membuangnya.
3. Jalankan `git fetch origin`, lalu `git merge origin/development`. Jangan memakai rebase, karena rebase memerlukan force push.
4. Bila ada konflik:
   - Baca kedua sisi dan pahami maksudnya. Pertahankan keduanya bila tidak bertentangan.
   - Bila harus memilih salah satu, jelaskan pilihannya dalam bahasa sehari-hari dan tanyakan.
   - Bila konfliknya di login, hak akses, atau migration, batalkan dengan `git merge --abort` dan minta pengguna menghubungi pemilik proyek.
   - Untuk `pnpm-lock.yaml`, jalankan `pnpm install`. Jangan menyuntingnya.
   - Dua migration dengan nomor yang sama: ganti nomor milik branch ini dengan nomor berikutnya.
5. Jalankan `pnpm install`, `pnpm typecheck`, dan test yang terkait dengan branch ini serta bagian yang konflik. Seluruh test dijalankan CI.
6. Sampaikan apa yang berubah dan apakah semua pemeriksaan lulus.
