# Catatan untuk peninjau: ekspor konsultan (T6), putaran kedua

**Status:** sudah ditinjau, [GO](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849) untuk `ef00bf7`, dan diterima pemilik proyek 24 Desember 2026 untuk rilis development saja. Peninjaunya Claude dengan konteks baru, bukan pihak eksternal. Isi di bawah adalah catatan yang diberikan sebelum tinjauan.

| | Commit |
|---|---|
| Kode yang ditinjau dan ditolak | `8ce05565d8e9d5b7dd793f451231cad52a9d05ab` (PR #50) |
| Dasar perbaikan | `b74ed0e11c2a6562bc031d0afb5407e0fd1b86fe` (`development`) |
| Kode perbaikan | `4338245679ad9bda8f6e62e58133b071127c1846`; commit terakhir ada di Pull Request |

## Temuan, penyebab, dan perbaikan

| # | Tingkat | Penyebab | Perbaikan |
|---|---|---|---|
| 1 | Sedang | Hanya awal sel yang diperiksa, padahal Excel berpemisah titik koma memulai sel baru di tengah teks | `csv-guard.ts` memeriksa juga sesudah titik koma, tab, dan baris baru |
| 2 | Sedang | Sidik memakai huruf kecil JavaScript, SQL memakai `lower()` SQLite | Pencarian diikat persis seperti yang dikirim ke SQL |
| 3 | Sedang | Posisi halaman tidak ikut diikat | Setiap posisi ditandatangani server dengan rahasia yang tidak pernah keluar |
| 4 | Sedang | ID filter hanya diperiksa bentuknya | Nilainya harus ada di data acuan; selain itu 400 tanpa catatan |

## Yang harus selalu benar

1. Tidak ada sel yang dibaca sebagai rumus dengan pemisah koma, titik koma, atau tab.
2. Halaman lanjutan hanya dari posisi yang diterbitkan server, untuk pengguna, sesi, hak kontak, pencarian, filter, dan urutan yang sama, dalam 15 menit.
3. Izin diperiksa ulang di setiap halaman.
4. "Halaman terakhir terkirim" hanya tercatat setelah server melayani halaman-halamannya berurutan, paling banyak sekali. Bukan bukti kelengkapan (TD-04).
5. Audit tidak memuat isi pencarian, kontak, atau teks bebas; rahasia ekspor tidak pernah dikirim atau ditampilkan.

## Berkas utama

- `apps/api/src/modules/consultants/application/export-context.ts` dan `export-consultants.ts`
- `apps/api/src/modules/consultants/infrastructure/d1-consultant-export-reader.ts`
- `apps/web/src/features/consultants/csv-guard.ts`, dipakai `ConsultantExport/csv.ts` dan `import/consultant-import.ts`
- `packages/contracts/src/consultants.ts` (bentuk cursor)

## Bukti

- Test baru dijalankan pada kode lama: 35 gagal (17 API, 18 layar). Beberapa kegagalan API karena bentuk cursor berubah, bukan karena celahnya. Pada perbaikan: semuanya lulus.
- Test acak berbenih 5.000 teks menemukan satu celah tambahan (spasi lalu karakter kontrol di awal sel), yang juga diperbaiki.
- Chrome 1280 dan 375 px, 210 profil fiktif: pratinjau, salinan, dan unduhan sama; nol sel rumus dengan ketiga pemisah. Posisi palsu, pencarian lain, dan filter mirip nomor WA dijawab 400.
- D1 lokal, 500 profil: 3.203 sampai 4.512 baris dibaca per halaman, 5 ditulis di awal dan 5 di akhir. Tambahannya satu pencarian filter di batch halaman pertama dan satu atau dua HMAC per halaman.

## Sisa risiko

- Belum dicoba di Excel sungguhan (TD-07 di [TECHNICAL_DEBT](../06-planning/TECHNICAL_DEBT.md)).
- Ekspor beberapa halaman bukan satu keadaan database (TD-04).
- Pada saat rilis, ekspor yang sedang berjalan harus dimulai ulang karena bentuk cursor berubah.
