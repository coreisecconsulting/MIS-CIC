# Batch UAT M1: CRM untuk Tim Pusat

**Status:** belum dijalankan · **Lingkungan:** development, data fiktif, sesudah satu pemasangan yang memuat semua tugas di bawah

Satu daftar untuk seluruh milestone M1. Pemasangannya butuh persetujuan pemilik proyek tersendiri.

## Sebelum mulai

- [ ] `/api/v1/health` menyebut commit yang dipasang, dan smoke test lulus 8 dari 8.
- [ ] Commit itu memuat semua tugas di daftar ini. Hasil di commit lain tidak dihitung.

## P4-08A Jumlah kartu per kolom (PR #116)

**Risiko:** tinggi (konkurensi dan hak akses). **Tinjauan independen:** Codex, GO pada `26452f0`, [hasilnya](https://github.com/coreisecconsulting/MIS-CIC/pull/116#issuecomment-8087539480). Tidak perlu verifikasi remote terpisah sebelum batch ini.

| # | Skenario (checklist Codex) | Lulus bila | Hasil |
|---|---|---|---|
| A1 | Ukuran awal 5, 10, dan 20; lalu **Muat lagi** sampai 50 di beberapa kolom | Setiap kolom bertambah sendiri, paling banyak 50 kartu biasa | |
| A2 | Kolom berisi lebih dari 50 klien | Jumlahnya sebenarnya; tautan setiap tahap membuka Data Klien dengan saringan tahap itu | |
| A3 | Klien dipindahkan orang lain di antara dua pemuatan | Tidak ada kartu yang hilang atau tampil dua kali | |
| A4 | Kartu lama dimajukan ke kolom yang ramai; lalu lebih dari 20 kartu tambahan | Kartu tetap ditemukan. Yang belum mendapat tempat kembali pada pembacaan sesudah ada tempat | |
| A5 | Regresi TD-14: langkah 3.9 di [rencana pemeriksaan](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md) | Sama dengan langkah 3.9, juga bila kartunya di luar batas kolom | |
| A6 | Regresi TD-15: langkah 3.10, kedua cara kembali | Sama dengan langkah 3.10; **Muat lagi** ikut terkunci | |
| A7 | Akun diganti atau izinnya dicabut selagi **Muat lagi** tertahan | Jawaban lama tidak tampil di akun atau izin yang baru | |

## P4-09 Follow up

Belum dimulai. Skenarionya ditambahkan bersama Pull Request-nya.
