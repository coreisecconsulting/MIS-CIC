# ADR-0011: Mencegah double booking dengan kunci slot

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Dua orang bisa menjadwalkan konsultan yang sama pada saat bersamaan.

## Keputusan

Setiap rapat mengisi baris `booking_slots` per 30 menit untuk setiap konsultan dan akun Zoom. Primary key menolak slot kedua.

## Konsekuensi

Database menjamin tidak ada bentrok, tanpa kunci aplikasi. Waktu rapat dibulatkan ke 30 menit.

## Alternatif yang dipertimbangkan

Memeriksa bentrok dengan SELECT sebelum INSERT, yang rawan race condition.
