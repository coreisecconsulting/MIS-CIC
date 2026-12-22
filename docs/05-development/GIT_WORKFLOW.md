# Git Workflow

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Branch

| Branch | Fungsi | Aturan |
|---|---|---|
| `main` | Production | Hanya lewat PR dari `development` atau `fix/*` darurat; CI wajib hijau |
| `development` | Integrasi | Hanya lewat PR; deploy otomatis ke lingkungan development |
| `feature/*` | Fitur | Dari `development`; usahakan selesai dalam beberapa hari |
| `fix/*` | Perbaikan bug | Dari `development`, atau dari `main` bila darurat |

Nama branch: `feature/consultant-import`. Kode fitur opsional: `feature/CIC-KON-01-import`.

Perbaikan darurat yang masuk `main` harus segera digabung balik ke `development`.

## 2. Commit

Format Conventional Commits dengan nama modul: `feat(consultants): add import preview`. Jenis: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `db`. Satu commit berisi satu maksud.

## 3. Pull Request

1. Satu PR satu tujuan, idealnya di bawah 400 baris perubahan di luar file yang dibuat otomatis.
2. Isi PR: tujuan, cara menguji, tangkapan layar HP dan desktop, dampak migration, dampak izin.
3. CI hijau dan checklist review di [CODING_STANDARDS](CODING_STANDARDS.md) terpenuhi.
4. `feature/*` ke `development` memakai squash merge. `development` ke `main` memakai merge commit, agar kedua branch tidak menyimpang.

Bila hanya ada satu developer, review dilakukan oleh Claude di sesi terpisah dan disetujui pemilik proyek. Perubahan pada izin, uang, dan migration selalu diperiksa manusia.

## 4. Git hooks

Sebelum commit: Biome pada file yang berubah dan pemeriksaan secret sederhana. Sebelum push: type check. Test lengkap berjalan di CI supaya hook tetap cepat.

## 5. Rilis

Tag `vMAJOR.MINOR.PATCH` di `main` dan catatan rilis singkat dalam Bahasa Indonesia. Alur deploy dan rollback ada di [DEPLOYMENT_STRATEGY](../04-infrastructure/DEPLOYMENT_STRATEGY.md).

## 6. Yang tidak boleh masuk repository

Secret, `.dev.vars`, data konsultan atau klien, ekspor database, dan file hasil build.
