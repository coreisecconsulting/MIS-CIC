# Resep Fitur Baru

**Tanggal:** 22 Desember 2026

Contoh yang ditiru adalah **Kategori & Pilihan**. Baca file contohnya sebelum menulis, lalu pertahankan susunan, nama, dan gayanya.

## 1. Urutan

| No | Yang dibuat | Contoh |
|---|---|---|
| 1 | Bentuk data dan aturan isian | `packages/contracts/src/master-data.ts`, didaftarkan di `index.ts` |
| 2 | Izin baru bila belum ada | `packages/contracts/src/permissions.ts` |
| 3 | Tabel, index, dan pembagian izin ke peran | `database/migrations/0003_master_options.sql`, `0002_identity.sql` |
| 4 | Data contoh fiktif | `database/seeds/local.sql` |
| 5 | Aturan bisnis murni | `apps/api/src/modules/master-data/domain/` |
| 6 | Use case dan port | `apps/api/src/modules/master-data/application/` |
| 7 | Query database | `apps/api/src/modules/master-data/infrastructure/` |
| 8 | Route API | `apps/api/src/modules/master-data/presentation/` |
| 9 | Merakit dan memasang | `apps/api/src/composition-root.ts`, `apps/api/src/app.ts` |
| 10 | Halaman | `apps/web/src/features/master-data/` |
| 11 | Alamat halaman dan menu | `apps/web/src/app/routes.tsx`, `navigation.ts` |

Bagian yang tidak diperlukan dilewati. Fitur tanpa aturan bisnis tidak butuh folder `domain`, dan use case yang hanya meneruskan panggilan boleh dirakit langsung di `composition-root.ts`.

## 2. Izin

- Setiap route memakai `requires("resource.action")` sebelum `validate(...)`. Bila lupa, `access.integration.test.ts` gagal. Jangan memperbaikinya dengan menambah daftar pengecualian di test itu.
- Izin diberikan ke peran lewat migration baru, mengikuti [AUTHORIZATION_MATRIX](../03-security/AUTHORIZATION_MATRIX.md):

```sql
INSERT INTO role_permissions (role_id, permission_key, scope) VALUES
  ('role-operations', 'consultants.manage', 'all');
```

- `actor.permissions.get("clients.read")` memberi cakupan: `all`, `province`, `assigned`, atau `own`. Untuk cakupan selain `all`, use case membatasi datanya, dan data di luar cakupan dijawab `NotFoundError`.
- Di halaman, `RequirePermission` dan `useCan()` hanya menyembunyikan tampilan. Pengamannya tetap di API.

## 3. Database

- Nomor migration melanjutkan yang terakhir. Tabel mengikuti [ERD](../02-database/ERD.md) dan [DRAFT_SQL_SCHEMA](../02-database/DRAFT_SQL_SCHEMA.md). Bila perlu berbeda, tanyakan ke pemilik proyek.
- Perubahan yang bisa disunting dua orang memakai `version` dan `addVersioned`.
- Penulisan penting disertai `auditLog(...)` di `UnitOfWork` yang sama.
- Setiap daftar memakai `LIMIT` dan index. Kolom ditulis satu per satu.

## 4. Komponen yang sudah tersedia

| Kebutuhan | Pakai |
|---|---|
| Judul halaman | `PageHeader` |
| Tabel, termasuk memuat, gagal, kosong, halaman, dan tampilan HP | `DataTable` |
| Pencarian, filter, dan tombol di atas tabel | `Toolbar`, `SearchInput`, `FilterSelect` |
| Filter dan halaman di URL | `useListParams` |
| Isian form | `TextField`, `SelectField`, `CheckboxGroup` |
| Jendela form dan konfirmasi | `Dialog`, `DialogActions`, `ConfirmDialog` |
| Tombol | `Button` |
| Pesan berhasil dan pesan gagal | `useToast`, `ErrorNotice` |
| Kesalahan dari server di isian yang tepat | `applyServerErrors` |

Tambahkan komponen bersama hanya bila sudah dipakai dua fitur. Jangan memasang library UI lain.

## 5. Test minimal

- Aturan bisnis dan use case: berhasil dan ditolak.
- Repository: di D1 lokal, termasuk versi usang dan data ganda.
- API: berhasil, input salah, dan data milik orang lain. Tanpa login dan tanpa izin sudah diperiksa otomatis untuk semua route.
- Halaman: alur utama dan satu kegagalan. Pakai `openApp` dari `apps/web/test/render-app.tsx`.

## 6. Selesai bila

- [ ] `pnpm check` lulus.
- [ ] Sudah dicoba di `pnpm dev` dengan akun yang berhak dan yang tidak berhak.
- [ ] Rapi di lebar 375 px.
- [ ] Dokumen yang terpengaruh diperbarui: endpoint di [API_STANDARDS](API_STANDARDS.md) dan catatan di [PROGRESS](../06-planning/PROGRESS.md).
