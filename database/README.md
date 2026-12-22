# Database

- `migrations/` adalah satu-satunya jalan mengubah skema. File yang sudah masuk `main` tidak diubah.
- Terapkan ke D1 lokal: `pnpm db:migrate:local`.
- Data lokal tersimpan di `apps/api/.wrangler/` dan aman dihapus kapan saja.

Aturan lengkap: [MIGRATION_STRATEGY](../docs/02-database/MIGRATION_STRATEGY.md).
