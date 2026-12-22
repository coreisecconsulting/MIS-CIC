# ADR-0009: Kolom tambahan: definisi relasional, nilai JSON

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Super Admin bisa menambah kolom tanpa mengubah skema.

## Keputusan

Definisi di `custom_field_definitions`, nilai di `custom_fields_json` milik konsultan atau klien, divalidasi server memakai definisi itu.

## Konsekuensi

Tidak ada tambahan rows read saat menampilkan daftar. Pilihan di dalam JSON tidak dijaga foreign key, sehingga pilihan hanya boleh dinonaktifkan.

## Alternatif yang dipertimbangkan

EAV, kolom baru lewat ALTER TABLE.
