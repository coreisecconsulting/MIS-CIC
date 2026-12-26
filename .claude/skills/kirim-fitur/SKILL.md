---
name: kirim-fitur
description: Memeriksa pekerjaan, push ke GitHub, dan membuat Pull Request ke development. Pakai saat pengguna bilang fiturnya selesai atau ingin mengirim pekerjaan.
---

1. Pastikan sedang di branch `feature/*` atau `fix/*`.
2. Ambil development terbaru dengan langkah di `/perbarui-branch`.
3. Tentukan kelas risikonya menurut `docs/05-development/GIT_WORKFLOW.md` bagian 7. Jalankan `pnpm format`, lalu pemeriksaan untuk kelas itu. Perbaiki yang gagal. Jangan melewati, menghapus, atau melemahkan test. Bila tidak bisa diperbaiki, berhenti dan jelaskan.
4. Baca seluruh perubahan dengan `git diff origin/development`. Pastikan:
   - tidak ada secret atau data orang sungguhan;
   - tidak ada perubahan di luar fitur ini;
   - route baru memakai `requires(...)` dan punya test untuk peran yang tidak berhak.
5. Commit dengan pesan Conventional Commits, misalnya `feat(consultants): add consultant list`.
6. Jelaskan singkat apa yang akan dikirim, lalu minta persetujuan pengguna untuk push.
7. Push: `git push --set-upstream origin HEAD`.
8. Buat Pull Request ke `development`, dengan isi mengikuti `.github/pull_request_template.md`:
   - Bila `gh` tersedia dan sudah login: `gh pr create --base development`.
   - Bila tidak: beri link `https://github.com/coreisecconsulting/MIS-CIC/compare/development...<branch>?expand=1`, beserta judul dan isi yang siap ditempel.
9. Tunggu CI selesai. CI menjalankan seluruh test; bila merah, perbaiki. Beri tahu bahwa pemilik proyek akan memeriksa dan menggabungkannya, dan sebutkan bila butuh tinjauan independen. Jangan menggabungkannya sendiri.
10. Bila pemilik meminta perbaikan, kerjakan di branch yang sama, lalu ulangi dari langkah 2. Pull Request diperbarui otomatis.
