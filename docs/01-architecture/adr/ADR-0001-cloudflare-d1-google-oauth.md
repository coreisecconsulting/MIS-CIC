# ADR-0001: Cloudflare, D1, dan Google OAuth

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Ditetapkan pemilik proyek di INITIAL_PROMPT.md

## Konteks

Prompt menetapkan platform, database, dan metode login.

## Keputusan

Memakai Cloudflare Workers, Cloudflare D1 sebagai database utama pengganti Notion, dan Google OAuth. Tidak ada VPS, microservices, atau layanan berbayar tanpa persetujuan.

## Konsekuensi

Biaya awal rendah dan data relasional terjaga. Konsekuensinya, aplikasi terikat pada batas D1: 500 MB per database Free, tanpa transaksi interaktif.

## Alternatif yang dipertimbangkan

Notion (batas sekitar 3 request per detik, tanpa foreign key), PostgreSQL terkelola (biaya dan koneksi tambahan).
