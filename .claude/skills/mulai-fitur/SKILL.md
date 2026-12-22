---
name: mulai-fitur
description: Menyiapkan branch baru dari development terbaru sebelum mengerjakan fitur atau perbaikan. Pakai saat pengguna ingin memulai pekerjaan baru.
argument-hint: "[nama atau penjelasan fitur]"
---

Siapkan pekerjaan baru: $ARGUMENTS

1. Jalankan `git status`. Bila ada perubahan yang belum di-commit, berhenti dan tanyakan apakah perubahan itu milik fitur sebelumnya. Jangan membuangnya.
2. Bila fiturnya belum jelas, tanyakan satu hal: apa yang harus bisa dilakukan pengguna aplikasi setelah fitur ini selesai?
3. Cari fiturnya di `docs/00-discovery/REQUIREMENTS_ANALYSIS.md`, `docs/06-planning/IMPLEMENTATION_ROADMAP.md`, dan `docs/00-discovery/OPEN_QUESTIONS.md`. Bila ada pertanyaan terbuka yang menahannya, sampaikan bahwa pemilik proyek perlu menjawab dulu.
4. Pilih nama pendek: `feature/data-konsultan` untuk fitur, `fix/filter-kosong` untuk perbaikan.
5. Jalankan `git fetch origin`, lalu `git switch --create <nama> origin/development`, lalu `pnpm install`.
6. Tulis rencana singkat dalam bahasa sehari-hari: layar yang dibuat, siapa yang bisa membukanya, dan data yang disimpan. Tunggu persetujuan pengguna sebelum menulis kode.
7. Kerjakan mengikuti `docs/05-development/FEATURE_RECIPE.md`.
