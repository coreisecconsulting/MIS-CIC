# ADR-0005: Satu Worker dengan Static Assets

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Frontend dan backend harus terpisah, tetapi biaya dan perawatan harus rendah.

## Keputusan

Dua aplikasi dalam monorepo, di-deploy sebagai satu Worker. `/api/*` dan `/auth/*` dijalankan Worker; sisanya file statis.

## Konsekuensi

Tanpa CORS dan cookie bisa seketat mungkin. Rilis frontend dan API terjadi bersama; pemisahan menjadi dua Worker di domain yang sama hanya perubahan konfigurasi.

## Alternatif yang dipertimbangkan

Pages ditambah Worker terpisah, dua subdomain.
