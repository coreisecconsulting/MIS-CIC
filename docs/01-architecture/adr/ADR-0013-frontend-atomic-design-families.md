# ADR-0013: Komponen frontend bersama disusun dengan Atomic Design per family

**Status:** accepted · **Tanggal:** 22 Desember 2026 · Disetujui pemilik proyek pada 23 Desember 2026 (Phase 2B.3A)

## Konteks

Sesudah 2B.2 dan 2B.3, `apps/web/src/components/` berisi sebelas berkas datar. Beberapa berkas memegang lebih dari satu tanggung jawab (`fields.tsx`, `Toolbar.tsx`, `Dialog.tsx`), dan aturan impor hanya membedakan komponen bersama dari fitur. Phase 3 dan seterusnya akan menambah banyak komponen, jadi letak dan arah impornya perlu ditetapkan sebelum itu.

## Keputusan

- **Hybrid Atomic Design.** Komponen bersama berada di `components/atoms`, `molecules`, `organisms`, dan `templates`. Halaman tetap di `features/<fitur>/`; routing, menu, dan merek tetap di `app/`.
- **Satu folder per family.** Komponen, bagian internalnya, dan test-nya berada di satu folder, misalnya `organisms/Dialog/` berisi `Dialog`, `ConfirmDialog`, `DialogActions`, dan `Dialog.test.tsx`. Bagian yang hanya dipakai di dalam family, seperti `Pagination` di `DataTable`, tidak diekspor.
- **Ekspor publik lewat `index.ts` per family**, dengan named export. Tidak ada barrel global. Dari luar family, termasuk dari family lain, impor hanya boleh ke folder family (`@/components/atoms/Button`), bukan ke berkas di dalamnya (`@/components/atoms/Button/Button`). Berkas dan test di dalam family yang sama boleh saling mengimpor langsung.
- **Alias `@/`** menunjuk ke `apps/web/src/`, untuk impor antarfolder. Berkas dalam satu family saling mengimpor secara relatif.
- **Arah impor diperiksa dependency-cruiser** (`pnpm boundaries`): atom tidak mengimpor level di atasnya; molecule tidak mengimpor organism atau template; organism tidak mengimpor template. Komponen bersama tidak mengimpor `app`, `features`, `entries`, atau `session`. Aturan ekspor publik juga diperiksa di sana. Semua aturan berlaku sama untuk impor relatif, alias, dan `import type`, dan `apps/web/src/architecture.test.ts` membuktikan pelanggaran benar-benar tertangkap, impor yang sah tidak ditolak, dan semua berkas sumber ikut diperiksa.
- **Komponen bersama hanya tampilan.** Sesi, izin, dan permintaan API diurus pemakainya. Contohnya `AccountMenu` menerima `name`, `onLogout`, dan `pending`, sedangkan `app/AppLayout.tsx` memanggil `useLogout`.
- **Gaya isian bersama** (`controlClass`) ada di `styles/control.ts` dan dipakai `Input` serta `Select`, supaya satu atom tidak bergantung pada implementasi atom lain.

## Konsekuensi

- Letak komponen baru bisa ditebak, dan impor yang salah arah gagal di `pnpm check`.
- Impor di fitur sedikit lebih panjang (`@/components/molecules/FormField`).
- Penggolongan atom, molecule, dan organism kadang perlu dipertimbangkan. Patokannya: atom tidak menyusun komponen lain; molecule menyusun atom menjadi satu kegunaan kecil; organism adalah bagian layar yang berdiri sendiri.
- Penataan folder fitur ditunda ke Phase 2B.4A.

## Alternatif yang dipertimbangkan

- Struktur datar seperti sebelumnya: sederhana, tetapi tidak ada aturan arah impor dan berkas cenderung membesar.
- Folder per jenis berkas (`components/`, `hooks/`, `types/`): memisahkan bagian yang selalu berubah bersama.
- Barrel global `components/index.ts`: impor lebih pendek, tetapi menyembunyikan level komponen dari dependency-cruiser dan rawan circular dependency.
