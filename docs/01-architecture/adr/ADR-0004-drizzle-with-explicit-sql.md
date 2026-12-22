# ADR-0004: Drizzle dengan SQL eksplisit untuk operasi atomik

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 22 Desember 2026

## Konteks

D1 tidak mendukung transaksi interaktif, tetapi mendukung batch atomik.

## Keputusan

Drizzle untuk skema dan query umum. SQL tertulis untuk nomor urut, slot jadwal, klaim job, dan penjaga batch. Migration berupa SQL yang ditinjau manusia dan diterapkan dengan Wrangler.

## Konsekuensi

Tipe selalu cocok dengan skema. Drizzle masih 0.x, sehingga pemakaiannya dikurung di folder infrastructure.

## Alternatif yang dipertimbangkan

D1 native, Prisma, Kysely.
