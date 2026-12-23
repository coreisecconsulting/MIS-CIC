# Catatan untuk peninjau: impor konsultan (T7)

**Status:** sudah ditinjau, [GO](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848) untuk `a13b579`, dan diterima pemilik proyek 24 Desember 2026 untuk rilis development saja. Peninjaunya Claude dengan konteks baru, bukan pihak eksternal. Isi di bawah adalah catatan yang diberikan sebelum tinjauan.

| | Commit |
|---|---|
| Kode yang ditinjau dan ditolak | `cce4a0cd10fcc28eb8bdf74af3b6e316ee0ed7b0` (PR #51) |
| Dasar perbaikan | `b74ed0e11c2a6562bc031d0afb5407e0fd1b86fe` (`development`) |
| Kode perbaikan | `96d5df6015b78d7e7725e664be4372809e36428a`; commit terakhir ada di Pull Request |

## Temuan, penyebab, dan perbaikan

| # | Tingkat | Penyebab | Perbaikan |
|---|---|---|---|
| 1 | Tinggi | Hasil baca berkas tidak terikat pada pemilihannya, jadi berkas lama yang selesai belakangan menggantikan yang baru | Setiap pemilihan punya penanda; bacaan, pemeriksaan, tombol Impor, dan penyimpanan harus cocok dengan penanda itu |
| 2 | Sedang | JSON dibaca penuh sebelum jumlah baris diperiksa | `bodyLimit` menghitung byte yang datang dan berhenti di 192 KB, dengan jawaban 413 |
| 3 | Sedang | Drizzle merakit insert pilihan untuk setiap baris | SQL langsung dengan satu parameter JSON; potongan 20 menjadi 10 |
| 4 | Rendah | Profil terarsip dianggap sama dengan aktif | Hasil `archived` tersendiri, tanpa pemulihan |
| 5 | Rendah | `dryRun` tidak meninggalkan jejak | Satu catatan per permintaan berisi jumlah, disimpan sebelum menjawab |

## Yang harus selalu benar

1. Yang tersimpan hanya berkas yang sedang dipilih, sudah diperiksa, dan namanya tampil.
2. Satu potongan tersimpan semua atau tidak sama sekali; mengirim ulang tidak membuat duplikat.
3. Akun baru selalu nonaktif. Akun atau profil yang ada tidak ditautkan, ditimpa, dipulihkan, atau diaktifkan.
4. Login, izin, dan pengguna di layar diperiksa sebelum isi permintaan dibaca.
5. Tidak ada email atau WA di catatan audit.

## Berkas utama

- `apps/web/src/features/consultants/components/ConsultantImport/ConsultantImport.tsx`
- `apps/api/src/platform/http/body-limit.ts`, `apps/api/src/modules/consultants/presentation/import.routes.ts`
- `apps/api/src/modules/consultants/application/import-check.ts` dan `import-consultants.ts`
- `apps/api/src/modules/consultants/infrastructure/d1-consultant-import-store.ts` dan `d1-consultant-repository.ts` (dipakai juga formulir tambah dan tautkan)
- Guarded: `kernel/app-error.ts` dan `platform/http/error-handler.ts` mendapat satu jenis error baru

## Bukti

- Test baru dijalankan pada kode lama: 17 gagal (10 API, 7 layar). Pada perbaikan: semuanya lulus. Ada di `consultant-import.integration.test.ts` dan `consultant-import.test.tsx`.
- Chrome 1280 dan 375 px: berkas pertama dibuat lambat 1,5 detik, lalu berkas kedua dipilih. Hanya berkas kedua yang terkirim, potongan 10 dan 2. Permintaan 1 MB dijawab 413.

## Sisa risiko

- CPU Worker belum diukur; angka yang ada dari Node di komputer pengembang.
- TD-05 dan TD-06 di [TECHNICAL_DEBT](../06-planning/TECHNICAL_DEBT.md).
- Isi berkas dibaca seluruhnya di browser, paling besar 8 MB.
