# ADR-0008: Satu daftar tahap klien kanonik

**Status:** proposed, **disetujui sementara** pemilik proyek 24 Desember 2026 · Daftar tahap dan aturannya di [PHASE_4_PLAN](../../06-planning/PHASE_4_PLAN.md) bagian 2A

## Konteks

Spesifikasi punya tiga daftar tahap yang berbeda.

## Keputusan

Tabel `crm_stages` menjadi satu-satunya tahap. Kolom papan CRM dan langkah portal adalah pemetaan dari tabel itu.

## Konsekuensi

CRM dan portal tidak mungkin berbeda. Pemetaan perlu dikonfirmasi pada Q-05.

## Alternatif yang dipertimbangkan

Menyimpan tiga status dan menyinkronkannya.
