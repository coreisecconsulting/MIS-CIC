# Architecture Decision Records

Status `accepted` hanya untuk keputusan yang sudah ditetapkan pemilik proyek. Status `proposed` menunggu persetujuan. ADR yang sudah diterima tidak diubah; keputusan baru dibuat sebagai ADR baru yang menggantikannya.

| ADR | Keputusan | Status |
|---|---|---|
| [ADR-0001](ADR-0001-cloudflare-d1-google-oauth.md) | Cloudflare, D1, dan Google OAuth | accepted |
| [ADR-0002](ADR-0002-modular-monolith-clean-architecture.md) | Modular monolith dengan Clean Architecture pragmatis | accepted |
| [ADR-0003](ADR-0003-typescript-hono-react-vite.md) | TypeScript, Hono, React, dan Vite | accepted |
| [ADR-0004](ADR-0004-drizzle-with-explicit-sql.md) | Drizzle dengan SQL eksplisit untuk operasi atomik | accepted |
| [ADR-0005](ADR-0005-single-worker-static-assets.md) | Satu Worker dengan Static Assets | accepted |
| [ADR-0006](ADR-0006-sessions-in-d1.md) | Sesi dan izin disimpan di D1, tanpa KV pada MVP | accepted |
| [ADR-0007](ADR-0007-assignment-belongs-to-project.md) | Penugasan selalu berada di dalam proyek | accepted |
| [ADR-0008](ADR-0008-canonical-crm-stages.md) | Satu daftar tahap klien kanonik | proposed |
| [ADR-0009](ADR-0009-custom-fields-json-values.md) | Kolom tambahan: definisi relasional, nilai JSON | accepted |
| [ADR-0010](ADR-0010-transactional-outbox.md) | Outbox di D1 untuk integrasi luar | accepted |
| [ADR-0011](ADR-0011-booking-slots-unique-key.md) | Mencegah double booking dengan kunci slot | accepted |
| [ADR-0012](ADR-0012-money-integer-versioned-plans.md) | Uang sebagai integer rupiah dan pembagian berversi | accepted |
| [ADR-0013](ADR-0013-frontend-atomic-design-families.md) | Komponen frontend bersama disusun dengan Atomic Design per family | accepted |

ADR-0008 tetap proposed, karena pemetaan tahapnya menunggu jawaban Q-05.
