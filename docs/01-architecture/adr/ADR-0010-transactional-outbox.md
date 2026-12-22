# ADR-0010: Outbox di D1 untuk integrasi luar

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Drive, Calendar, Gmail, dan Zoom bisa gagal kapan saja.

## Keputusan

Job ditulis dalam batch yang sama dengan perubahan bisnis, dicoba langsung lewat `waitUntil`, lalu diulang cron dengan backoff.

## Konsekuensi

Data bisnis tidak hilang saat layanan luar gagal. Pengguna perlu melihat status sinkron.

## Alternatif yang dipertimbangkan

Memanggil layanan langsung di dalam request; Cloudflare Queues, yang baru layak saat volume naik.
