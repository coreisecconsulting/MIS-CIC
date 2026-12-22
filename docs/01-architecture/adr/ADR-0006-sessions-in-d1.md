# ADR-0006: Sesi dan izin disimpan di D1, tanpa KV pada MVP

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Spesifikasi menyimpan sesi di KV. Dokumentasi Cloudflare menyatakan perubahan KV bisa butuh 60 detik atau lebih untuk terlihat di lokasi lain.

## Keputusan

Sesi, peran, dan izin dibaca dari D1 pada setiap request. Cookie hanya berisi token acak; database menyimpan hash-nya. KV tidak dipakai pada MVP. Data publik memakai Cache API.

## Konsekuensi

Pencabutan akses langsung berlaku. Setiap request membaca sekitar selusin baris, dan ini sudah masuk simulasi kuota.

## Alternatif yang dipertimbangkan

KV untuk sesi, JWT tanpa penyimpanan, Durable Objects.
