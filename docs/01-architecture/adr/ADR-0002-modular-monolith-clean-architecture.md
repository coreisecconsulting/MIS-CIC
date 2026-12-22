# ADR-0002: Modular monolith dengan Clean Architecture pragmatis

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Ada sekitar 16 modul bisnis, satu tim kecil, dan pengembangan bertahap dengan bantuan Claude.

## Keputusan

Satu aplikasi yang dibagi per modul. Modul beraturan berat memakai domain, application, infrastructure, dan presentation. Modul sederhana memakai bentuk ringan. Arah dependency diperiksa otomatis di CI.

## Konsekuensi

Aturan bisnis bisa diuji tanpa Cloudflare. Butuh disiplin pada `public.ts`.

## Alternatif yang dipertimbangkan

Layered biasa, Clean Architecture penuh, microservices.
