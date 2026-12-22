# ADR-0012: Uang sebagai integer rupiah dan pembagian berversi

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Pembagian penghasilan harus tepat dan bisa dilacak.

## Keputusan

Semua nominal INTEGER rupiah, persentase dalam basis poin, pembulatan dengan metode sisa terbesar. Perubahan pembagian membuat versi baru yang harus disetujui.

## Konsekuensi

Total selalu sama dengan dasarnya dan riwayat tidak berubah.

## Alternatif yang dipertimbangkan

REAL atau desimal teks, menimpa pembagian lama.
