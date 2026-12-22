# Git Workflow

**Status:** aturan 1 dan 2 diminta pemilik proyek pada 22 Desember 2026; aturan lain usulan yang sudah diterapkan dan bisa diubah · **Tanggal:** 22 Desember 2026

## 1. Peran

| Orang | Tugas |
|---|---|
| Pemilik proyek | Struktur dasar, review, merapikan kode, debugging, performa, dan rilis |
| Pengembang fitur | Fitur di branch sendiri, dikerjakan bersama Claude |

## 2. Aturan

1. Branch baru selalu dibuat dari `development` terbaru.
2. Setiap perubahan di-push ke branch-nya sendiri, lalu masuk lewat Pull Request ke `development`.
3. Tidak ada commit atau push langsung ke `main` dan `development`.
4. Satu branch untuk satu fitur: `feature/data-konsultan`, atau `fix/filter-kosong` untuk perbaikan. Huruf kecil, angka, dan tanda hubung.
5. Ambil `development` terbaru sebelum mulai bekerja dan sebelum membuat Pull Request. Pakai merge, bukan rebase.
6. Pull Request digabung setelah CI hijau dan pemilik proyek menyetujuinya. Hanya pemilik yang menggabungkan.
7. Hanya pemilik yang membawa `development` ke `main`.
8. Login, hak akses, fondasi, dependency baru, dan tabel yang berbeda dari [ERD](../02-database/ERD.md) dibicarakan dengan pemilik sebelum dikerjakan.
9. Migration yang sudah masuk `development` tidak diubah. Buat file baru.
10. Tidak ada force push. Secret dan data orang sungguhan tidak masuk repository.

## 3. Alur

```mermaid
flowchart LR
  D["development"] -->|"/mulai-fitur"| F["feature/nama"]
  F -->|"/kirim-fitur"| P["Pull Request"]
  P -->|"CI hijau dan disetujui"| D
  D -->|"rilis oleh pemilik"| M["main"]
```

| Perintah Claude | Fungsi |
|---|---|
| `/mulai-fitur` | Membuat branch dari `development` terbaru dan menyusun rencana |
| `/perbarui-branch` | Mengambil perubahan terbaru dari `development` |
| `/kirim-fitur` | Memeriksa, push, dan membuat Pull Request |
| `/review-fitur` | Membantu pemilik memeriksa Pull Request |

## 4. Siapa yang menjaga aturan

| Penjaga | Yang dijaga | Bisa dilewati? |
|---|---|---|
| Ruleset GitHub | Push langsung, force push, Pull Request tanpa CI hijau atau tanpa persetujuan | Tidak, kecuali oleh yang diberi izin bypass |
| CI (`Aturan branch dan migration`) | Tujuan Pull Request, nama branch, migration lama | Hasilnya terlihat merah, tetapi tanpa ruleset PR tetap bisa digabung |
| Pagar Claude (`.claude/`) | Perintah berbahaya sebelum dijalankan Claude Code di folder ini | Ya, bila perintah diketik sendiri di terminal |
| Git hook (`lefthook.yml`, `.lefthook/`) | Commit dan push ke `main` atau `development`, nama branch, force push, secret | Ya, dengan `--no-verify`, atau bila `pnpm install` belum dijalankan |

Semua penjaga selain ruleset memakai aturan yang sama di `scripts/branch-rules.mjs`.

**Ruleset hanya tersedia** untuk repository publik di GitHub Free, atau repository privat di GitHub Pro, Team, dan Enterprise ([dokumentasi GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)). Repository ini publik, jadi ruleset bisa dipasang gratis. Bila nanti dijadikan privat dengan paket gratis, aturan 2, 3, dan 6 dijaga oleh kebiasaan, hook, dan pagar Claude, bukan oleh GitHub.

Karena publik, siapa pun bisa membaca isi repository, Pull Request, dan log CI. Jangan menulis data klien, konsultan, atau informasi internal lembaga di sana.

### Memasang ruleset

Lakukan dari akun pemilik repository, di Settings > Rules > Rulesets > New branch ruleset:

1. Nama: `Branch utama`. Enforcement: Active. Target: `main` dan `development`.
2. Bypass list: kosongkan.
3. Aktifkan **Restrict deletions** dan **Block force pushes**.
4. Aktifkan **Require a pull request before merging** dengan 1 persetujuan. Orang yang membuat Pull Request tidak bisa menyetujui miliknya sendiri, jadi Pull Request milik pemilik proyek perlu disetujui dari akun lain, atau pemilik dimasukkan ke bypass list khusus Pull Request.
5. Aktifkan **Require status checks to pass**, lalu pilih `Aturan branch dan migration`, `Lint, tipe, batas modul`, dan `Build dan test`. Ketiganya muncul setelah CI pernah berjalan.

## 5. Commit

Format Conventional Commits dengan nama modul: `feat(consultants): add import preview`. Jenis: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `db`. Satu commit berisi satu maksud.

## 6. Pull Request

- Satu tujuan, idealnya di bawah 400 baris perubahan di luar file yang dibuat otomatis.
- `feature/*` dan `fix/*` ke `development` memakai **squash merge**.
- `development` ke `main` memakai **merge commit**, supaya kedua branch tidak menyimpang.
- `fix/*` darurat yang masuk `main` segera digabung balik ke `development`.

### Cara pemilik meninjau

1. Tunggu CI selesai. CI juga menyebut bagian yang perlu diperiksa teliti, misalnya database atau dependency.
2. Di Claude Code, jalankan `/review-fitur` dengan nama branch atau nomor Pull Request.
3. Coba sendiri dengan akun contoh yang berhak dan yang tidak berhak.
4. Tulis masukan di Pull Request. Teman kerja bisa menempelkannya ke Claude miliknya.
5. Setelah sesuai, pilih **Squash and merge** dan hapus branch-nya di GitHub.

Merapikan kode dan memperbaiki performa dilakukan di branch `fix/*` sendiri setelah fitur masuk, supaya tidak bentrok dengan pekerjaan teman di branch yang sama.

## 7. Rilis

Tag `vMAJOR.MINOR.PATCH` di `main` dan catatan rilis singkat dalam Bahasa Indonesia. Alur deploy dan rollback ada di [DEPLOYMENT_STRATEGY](../04-infrastructure/DEPLOYMENT_STRATEGY.md).
