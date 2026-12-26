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
- Di layar, `useCan()(izin, "all")` atau `scope="own"` pada `RequirePermission` dan menu membedakan layar pengelola dan milik sendiri.
- Di halaman, `RequirePermission` dan `useCan()` hanya menyembunyikan tampilan. Pengamannya tetap di API.

**Fitur yang memuat data pribadi** (kontak, omzet, catatan) wajib memakai bagian yang sudah ada:

- API: pasang `sameActor` dari `platform/http` di setiap route tulis, sesudah `requires(...)` dan sebelum `validate(...)`.
- Web, dari `@/session/private-data`: `PRIVATE_DATA` dan `usePrivateRead` untuk membaca, dengan `useAuthorizationKey()` di kunci cache; `useGuardedWrite` untuk menulis, dengan `headers` diteruskan ke `apiSend` atau `apiDelete`; dan `key={useAuthorizationKey()}` pada formulir.
- **Semua** penulisan memakai `useGuardedWrite`, juga yang tanpa data pribadi.
- Sesudah `await mutateAsync(...)`, **selalu** periksa `isCurrent()` sebelum menampilkan pesan, menutup layar, berpindah halaman, atau mengubah apa pun di luar komponennya. `AccountBoundary` membuang dialog dan isian akun lama, tetapi tidak menghentikan kode yang masih berjalan sesudah `await`. Pengecualiannya hanya toast biasa dan state komponen itu sendiri, bila hasilnya memang perlu diumumkan sesudah izin akun yang sama berubah.
- Berpindah halaman lewat kode memakai `useAccountNavigate`, bukan `useNavigate`. Jangan memakai tautan `#bagian` biasa di dalam dashboard: browser mencatatnya di riwayat tanpa lewat router. Pindahkan fokus lewat kode, seperti "Langsung ke isi".
- Bila `isActorMismatch(error)`, sampaikan `ACTOR_MISMATCH_MESSAGE` lewat `toast(..., { forAnyOwner: true })`; toast biasa hilang saat akun berganti.
- Route tulis yang lupa `sameActor` menggagalkan `access.integration.test.ts`. Tidak ada daftar pengecualian.

## 3. Database

- Nomor migration melanjutkan yang terakhir. Tabel mengikuti [ERD](../02-database/ERD.md) dan [DRAFT_SQL_SCHEMA](../02-database/DRAFT_SQL_SCHEMA.md). Bila perlu berbeda, tanyakan ke pemilik proyek.
- Perubahan yang bisa disunting dua orang memakai `version` dan `addVersioned`.
- Penulisan penting disertai `auditLog(...)` di `UnitOfWork` yang sama.
- Setiap daftar memakai `LIMIT` dan index. Kolom ditulis satu per satu.

## 4. Komponen yang sudah tersedia

Impor dari folder family-nya lewat alias `@/`, misalnya `import { DataTable } from "@/components/organisms/DataTable";`, bukan dari berkas di dalamnya (`.../DataTable/DataTable`); `pnpm boundaries` menolaknya. Susunannya dijelaskan di [PROJECT_STRUCTURE](../01-architecture/PROJECT_STRUCTURE.md) bagian 6.

| Kebutuhan | Pakai | Dari |
|---|---|---|
| Judul halaman | `PageHeader` | `molecules/PageHeader` |
| Tabel, termasuk memuat, gagal, kosong, halaman, dan tampilan HP | `DataTable`, `Column` | `organisms/DataTable` |
| Baris di atas tabel | `Toolbar` | `organisms/Toolbar` |
| Pencarian dengan jeda ketik | `SearchInput` | `molecules/SearchField` |
| Filter berupa pilihan | `FilterSelect` | `atoms/Select` |
| Filter dan halaman di URL | `useListParams` | `lib/list-params` |
| Isian form dengan label dan pesan galat | `TextField`, `TextAreaField`, `SelectField`, `CheckboxGroup` (`scrollable` untuk pilihan panjang) | `molecules/FormField` |
| Isian polos tanpa label, misalnya di dalam komponen lain | `Input`, `Select` | `atoms/Input`, `atoms/Select` |
| Jendela form dan konfirmasi | `Dialog`, `DialogActions`, `ConfirmDialog` | `organisms/Dialog` |
| Sakelar yang langsung berlaku | `Switch` | `atoms/Switch` |
| Panel rincian dari kanan, lembar bawah di HP | `Dialog` dengan `placement="side"` | `organisms/Dialog` |
| Tombol | `Button` | `atoms/Button` |
| Chip status, avatar, kerangka memuat | `StatusBadge`, `Avatar`, `LoadingSkeleton` | `atoms/Badge`, `atoms/Avatar`, `atoms/Skeleton` |
| Kotak berjudul, keadaan kosong | `Panel`, `EmptyState` | `molecules/Panel`, `molecules/EmptyState` |
| Pesan berhasil dan pesan gagal | `useToast`, `ErrorNotice` | `molecules/Toast`, `molecules/ErrorNotice` |
| Kesalahan dari server di isian yang tepat | `applyServerErrors` | `lib/form-errors` |

Jangan memasang library UI lain, dan jangan menyalin kelas Tailwind sebuah komponen ke halaman. Bila variasinya belum ada, tambahkan prop di komponen itu.

### Komponen khusus fitur atau komponen bersama?

- Komponen yang hanya dipakai satu fitur tinggal di `features/<fitur>/` dan dibangun dari komponen bersama, misalnya `UserForm` dari `Dialog` dan `TextField`.
- Jadikan komponen bersama hanya bila sudah dipakai dua fitur. Komponen bersama tidak memanggil API, `useMe`, atau `useCan`: datanya datang lewat props.
- Susunan fitur, seperti `features/users` dan `features/master-data`:

```text
features/users/
├── UsersPage.tsx          # keadaan URL, dialog yang terbuka, dan mutasi
├── api.ts                 # hook TanStack Query
├── users.test.tsx         # alur halaman lewat openApp
└── components/
    ├── UserTable/         # UserTable.tsx, UserTable.test.tsx, index.ts
    └── UserForm/          # UserForm.tsx, index.ts
```

- Landing page (`features/landing`) memakai pola yang sama untuk bagian-bagiannya, dengan semua teks di `content.ts`. Landing tidak boleh mengimpor `app/`, `session/`, klien API, TanStack Query, atau router; test arsitektur memeriksanya. Link yang tampil seperti tombol memakai `ButtonLink`, bukan `<button>` yang memanggil `location`.
- Halaman mengimpor komponen fiturnya lewat `index.ts` (`./components/UserTable`). Buat folder komponen hanya untuk bagian yang memang punya tanggung jawab sendiri; dua atau tiga isian filter cukup ditulis langsung di halaman.
- Daftar memakai `useListParams` untuk cari, filter, halaman, dan ukuran halaman, lalu `DataTable` dengan `onPageChange` dan `onPageSizeChange`. Tombol tambah diletakkan di `actions` milik `PageHeader`; tindakan per baris memakai `Button` `variant="secondary" size="sm"` dengan `aria-label` yang menyebut nama barisnya.

### Menambah komponen bersama

1. Pilih level: **atom** tidak menyusun komponen lain; **molecule** menggabungkan atom menjadi satu kegunaan kecil; **organism** adalah bagian layar yang berdiri sendiri; **template** adalah kerangka halaman tanpa data.
2. Buat folder family, misalnya `components/molecules/StatCard/`, berisi `StatCard.tsx`, `StatCard.test.tsx`, dan `index.ts` dengan named export.
3. Bangun dari komponen dasar yang ada (`Button`, `Input`, `Select`), jangan membuat ulang. Gaya isian bersama ada di `styles/control.ts`.
4. Bagian yang hanya dipakai di dalam family tidak diekspor dari `index.ts`.
5. Jalankan `pnpm boundaries`. Impor yang melanggar arah level atau melewati `index.ts` ditolak.

## 5. Test minimal

- Aturan bisnis dan use case: berhasil dan ditolak.
- Repository: di D1 lokal, termasuk versi usang dan data ganda.
- API: berhasil, input salah, dan data milik orang lain. Tanpa login dan tanpa izin sudah diperiksa otomatis untuk semua route.
- Halaman: alur utama dan satu kegagalan. Pakai `openApp` dari `apps/web/test/render-app.tsx`.

## 6. Selesai bila

- [ ] Pemeriksaan menurut [kelas risikonya](GIT_WORKFLOW.md#7-pemeriksaan-menurut-risiko) lulus, dan CI hijau.
- [ ] Skenarionya masuk daftar Batch UAT milestone-nya.
- [ ] Sudah dicoba di `pnpm dev` dengan akun yang berhak dan yang tidak berhak.
- [ ] Rapi di lebar 375 px.
- [ ] Dokumen yang terpengaruh diperbarui: endpoint di [API_STANDARDS](API_STANDARDS.md) dan catatan di [PROGRESS](../06-planning/PROGRESS.md).
