# ADR-0007: Penugasan selalu berada di dalam proyek

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Spesifikasi menyimpan klien, konsultan, program, dan tahap di penugasan sekaligus di proyek.

## Keputusan

`assignments.project_id` wajib diisi. Klien dan tim diambil dari proyek. Program dan tahap proyek diturunkan dari penugasannya. Satu proyek bisa punya beberapa penugasan.

## Konsekuensi

Tidak ada data ganda yang bisa berbeda. IBC tanpa Ruang Proyek tidak bisa dibuat; perlu konfirmasi Q-08.

## Alternatif yang dipertimbangkan

Penugasan mandiri dengan relasi opsional ke proyek.
