# Git Workflow

**Status:** aturan 1 dan 2 diminta pemilik proyek pada 22 Desember 2026; bagian 7 sampai 10 disetujui 26 Desember 2026; aturan lain usulan yang sudah diterapkan dan bisa diubah · **Diperbarui:** 26 Desember 2026

**Dokumen ini sumber utama aturan kerja.** Dokumen lain cukup merujuk ke sini. Bila berbeda, dokumen ini yang berlaku, kecuali aturan keamanan di [CLAUDE.md](../../CLAUDE.md) yang lebih ketat.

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
| Ruleset GitHub (`protect-integration`, aktif sejak 26 Desember 2026) | Push langsung, force push, Pull Request tanpa CI hijau | Tidak, kecuali oleh yang diberi izin bypass |
| CI (`Aturan branch dan migration`) | Tujuan Pull Request, nama branch, migration lama | Tidak; ruleset menahan penggabungan sampai hijau |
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
4. Aktifkan **Require a pull request before merging** dengan **0 persetujuan** selama pengembangnya satu orang, karena orang yang membuat Pull Request tidak bisa menyetujui miliknya sendiri. Ubah menjadi 1 bila pengembang kedua bergabung.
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

## 7. Pemeriksaan menurut risiko

Penulis menentukan kelasnya dan menulis alasannya di Pull Request. Kelas tertinggi yang berlaku; bila ragu, naik satu tingkat. Pemilik proyek bisa menaikkannya. CI memberi tanda bila area yang dijaga pemilik tersentuh.

| Risiko | Contoh | Sebelum push | Tinjauan |
|---|---|---|---|
| **Rendah** | Dokumentasi, teks, tampilan sederhana | `pnpm lint`, dan test komponennya bila ada | Penulis dan CI |
| **Sedang** | Fitur rutin dengan pola dan izin yang sudah ada | Ditambah `pnpm typecheck`, `pnpm boundaries`, dan test modul yang berubah | Penulis dan CI |
| **Tinggi** | Lihat di bawah | Ditambah test penolakan, data yang bentrok, dan modul lain yang terdampak | Ditambah **satu tinjauan independen** |

**Risiko tinggi:** login dan sesi, hak akses, migration, konkurensi, integritas data, aturan bisnis kritis, uang, data pribadi per kolom, layanan luar, serta CI dan pemasangan.

- **Seluruh test dijalankan CI di setiap Pull Request, dan CI merah menahan penggabungan.** `pnpm check` di komputer sendiri tidak wajib. Jalankan bila CI tidak tersedia, kegagalan CI perlu ditelusuri, atau perubahannya menyentuh fondasi bersama (`kernel/`, `platform/`, `session/`, `config/`, dependency).
- Jangan mengulang seluruh test untuk commit yang CI-nya sudah lulus.
- Setiap bug yang diperbaiki tetap mendapat test yang gagal sebelum perbaikan. Test tidak dilemahkan atau dilewati.
- Endpoint baru atau yang berubah selalu disertai integration test untuk input salah, tanpa login, peran salah, dan data milik orang lain. Unit test tidak bisa membuktikannya.
- Git hook dan pagar tidak pernah dilewati, termasuk dengan `--no-verify`. Bila menolak, perbaiki penyebabnya.
- Cara memilih test: [TESTING_STRATEGY bagian 4](TESTING_STRATEGY.md#4-pemeriksaan-lokal-dan-ci).

**Tinjauan independen** dilakukan oleh yang bukan penulisnya: Codex untuk pekerjaan Claude, dan sebaliknya. Tinjauan oleh penulisnya sendiri tidak dihitung. Cukup satu kali per perubahan. Diulang hanya untuk temuan yang belum selesai atau perubahan berisiko yang baru, dan hanya selisihnya yang diperiksa. Commit yang hanya mengubah dokumentasi tidak membatalkan hasilnya. Verdict, commit yang ditinjau, dan temuannya ditulis di Pull Request.

Pemilik proyek boleh menundanya sampai akhir sprint. Yang tertunda dicatat di dokumen sprint dan **menahan status Verified dan rilis** sampai GO. Pemeriksaan oleh penulisnya tidak menggantikannya.

## 8. Status pekerjaan

| Status | Artinya |
|---|---|
| **Integrated** | Digabung ke `development` dengan CI hijau |
| **Deployed** | Commit yang memuatnya berjalan di development, dibuktikan `/api/v1/health` |
| **Verified** | Semua skenarionya di Batch UAT lulus pada pemasangan itu |
| **Released** | Berjalan di production, dan pemeriksaan sesudah rilisnya lulus |

Berurutan dan tidak boleh dilompati. "Selesai" untuk satu tugas berarti **Integrated**, bukan terverifikasi. Bila bagian yang sudah Verified berubah lagi, statusnya kembali ke Integrated, dan skenario yang terdampak diulang.

## 9. Batch UAT dan pemasangan development

Pekerjaan dikelompokkan dalam sprint. Yang berjalan sekarang: [Sprint EOR-01](../06-planning/SPRINT_EOR_01.md).

| Kapan | Yang dilakukan | Yang tidak dilakukan |
|---|---|---|
| **Per fitur** | Unit test, test terarah menurut bagian 7, lint, tipe, batas modul, CI hijau | Regresi penuh di komputer sendiri, UAT, pemasangan |
| **Akhir sprint** | Regresi penuh, tinjauan yang tertunda, satu pemasangan development, smoke test, Batch UAT, pemeriksaan performa dan keamanan menurut risiko, perbaikan, uji ulang yang terdampak | Mengulang UAT yang lulus dan kodenya tidak berubah |
| **Rilis** | Regresi penuh, semua syarat Phase R atau EOR, dan izin tertulis pemilik proyek | |

1. Penggabungan tidak memasang apa pun: `DEPLOY_STAGING` tetap `false`.
2. Setiap sprint punya satu dokumen tugas dan **satu** daftar Batch UAT di `docs/06-planning/`. Daftar UAT berisi acceptance criteria, skenario regresi, risiko, dan hasil. Pull Request yang mengubah perilaku menambahkan skenarionya di sana.
3. Development dipasang sekali per sprint, atas persetujuan pemilik proyek, sesudah pemeriksaan di bawah.
4. UAT yang lulus tidak diulang, kecuali kode yang diujinya berubah.
5. Regresi penuh dan UAT menyeluruh tetap dilakukan di akhir fase dan sebelum penggunaan operasional.

**Dipasang lebih awal**, tetap atas persetujuan, hanya untuk hal yang tidak bisa dibuktikan di luar Cloudflare, misalnya login Google atau batas CPU, atau bila tinjauan memintanya.

**Sebelum memasang satu batch:**

- [ ] Daftar migration yang belum terpasang, urutannya, dan tidak ada nomor yang ganda atau terlewat.
- [ ] Migration hanya menambah, atau Worker lama terbukti tetap berjalan dengan skema baru. Migration dipasang sebelum Worker.
- [ ] CI lulus pada commit yang akan dipasang.
- [ ] Titik pemulihan D1 dicatat pemilik akun: waktu, database, dan bookmark. Workflow development tidak mencatatnya sendiri.
- [ ] Cara mundur ditulis: versi Worker sebelumnya, dan apakah versi itu masih cocok dengan skema baru.

## 10. Bacaan dan laporan

- **Dibaca di awal sesi:** `CLAUDE.md` atau `AGENTS.md`, dan [PROGRESS](../06-planning/PROGRESS.md). Dokumen lain hanya bila terkait tugasnya. Arsip dibaca bila histori atau buktinya memang dibutuhkan.
- **PROGRESS paling banyak sekitar 5 KB.** Yang sudah selesai dipindahkan ke [PROGRESS_ARCHIVE](../06-planning/PROGRESS_ARCHIVE.md) beserta keputusan dan buktinya.
- **Laporan** memuat paling banyak: hasil, tautan Pull Request dan CI, risiko tersisa, keputusan yang dibutuhkan, dan langkah berikutnya. Tanpa histori proyek atau log penuh.

## 11. Rilis

Tag `vMAJOR.MINOR.PATCH` di `main` dan catatan rilis singkat dalam Bahasa Indonesia. Alur deploy dan rollback ada di [DEPLOYMENT_STRATEGY](../04-infrastructure/DEPLOYMENT_STRATEGY.md).
