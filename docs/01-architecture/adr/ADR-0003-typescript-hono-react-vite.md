# ADR-0003: TypeScript, Hono, React, dan Vite

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

Spesifikasi mengusulkan JavaScript tanpa framework; prompt meminta analisis ulang.

## Keputusan

TypeScript strict di seluruh kode, Hono di Worker, React dengan Vite sebagai SPA statis.

## Konsekuensi

Kesalahan tipe ketahuan sebelum rilis dan tampilan tidak memakan kuota Worker. Ada langkah build, dan developer perlu mengenal React.

## Alternatif yang dipertimbangkan

JavaScript native, Vue, Next.js. Skor ada di TECH_STACK_ANALYSIS.
