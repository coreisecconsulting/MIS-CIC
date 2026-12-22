# ADR-0008: Satu daftar tahap klien kanonik

**Status:** proposed · **Tanggal:** 22 Desember 2026 · Menunggu persetujuan pemilik proyek

## Konteks

Spesifikasi punya tiga daftar tahap yang berbeda.

## Keputusan

Tabel `crm_stages` menjadi satu-satunya tahap. Kolom papan CRM dan langkah portal adalah pemetaan dari tabel itu.

## Konsekuensi

CRM dan portal tidak mungkin berbeda. Pemetaan perlu dikonfirmasi pada Q-05.

## Alternatif yang dipertimbangkan

Menyimpan tiga status dan menyinkronkannya.
