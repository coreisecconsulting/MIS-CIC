# Tech Stack Analysis

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal verifikasi:** 22 Desember 2026

## 1. Rekomendasi akhir

| Lapisan | Pilihan | Versi stabil saat verifikasi |
|---|---|---|
| Bahasa | TypeScript, mode strict | 6.0.3 (lihat catatan 5.1) |
| Backend | Hono di Cloudflare Workers | 5.0.4 (lihat catatan 5.2) |
| Frontend | React + Vite, SPA | React 19.3.1, Vite 8.4.5 |
| Database access | Drizzle ORM, dengan SQL tertulis untuk operasi atomik | 0.45.4 (lihat catatan 5.3) |
| Validasi | Zod | 4.6.7 |
| Runtime tooling | Node.js 24 LTS, pnpm, Wrangler | 24.24.0, 12.30.1, 4.176.2 |

**Alasan singkat.** Aplikasi ini berisi banyak formulir, tabel, dan aturan hak akses yang akan dikembangkan bertahap, sebagian oleh non-developer dengan bantuan Claude. TypeScript menangkap kesalahan sebelum rilis. Hono memberi routing dan middleware yang teruji tanpa beban CPU berarti. React SPA disajikan sebagai file statis, sehingga tampilan tidak memakan kuota Worker. Drizzle menjaga tipe tetap sama dengan skema, tetapi SQL-nya tetap terlihat.

## 2. Cara penilaian

Skor 1–5, dengan 5 paling baik. Bobot berjumlah 100 dan mencerminkan prioritas prompt: Free Plan, kemudahan perawatan, dan keamanan. Fakta kompatibilitas dan batas platform diverifikasi dari dokumentasi resmi. **Skor adalah penilaian teknis kami, bukan hasil benchmark.** CPU nyata akan diukur di Phase 1.

Selisih di bawah 0,2 kami anggap seri. Itu terjadi pada React dan Vue, serta Drizzle dan Kysely. Untuk keduanya, penentunya disebut di bagian masing-masing.

## 3. Backend

| Kriteria | Bobot | JS native | TS native | TS + Hono | TS + NestJS |
|---|---|---|---|---|---|
| Kompatibilitas Workers | 10 | 5 | 5 | 5 | 2 |
| Kompatibilitas D1 | 7 | 5 | 5 | 5 | 3 |
| Performa | 6 | 5 | 5 | 5 | 2 |
| CPU dan memori | 8 | 5 | 5 | 5 | 1 |
| Ukuran bundle | 4 | 5 | 5 | 5 | 1 |
| Developer experience | 7 | 2 | 3 | 5 | 3 |
| Learning curve | 5 | 4 | 3 | 4 | 2 |
| Type safety | 8 | 1 | 5 | 5 | 5 |
| Maintainability | 9 | 2 | 3 | 5 | 4 |
| Testability | 7 | 3 | 3 | 5 | 4 |
| Security | 7 | 3 | 3 | 4 | 4 |
| Kesederhanaan deployment | 4 | 5 | 5 | 5 | 2 |
| Stabilitas dependency | 5 | 5 | 5 | 4 | 4 |
| Kemudahan dengan Claude AI | 5 | 3 | 4 | 5 | 4 |
| Kesesuaian Free Plan | 5 | 5 | 5 | 5 | 1 |
| Skalabilitas jangka panjang | 3 | 2 | 3 | 4 | 4 |
| **Skor tertimbang (maks. 5)** | 100 | **3.68** | **4.19** | **4.80** | **2.93** |

| Opsi | Kelebihan | Kekurangan | Alasan skor utama |
|---|---|---|---|
| JavaScript native | Tanpa build dan tanpa dependency | Kesalahan bentuk data baru terlihat saat berjalan; router ditulis sendiri | Type safety 1; maintainability 2 karena ada puluhan endpoint |
| TypeScript native | Aman secara tipe, tanpa framework | Router, middleware, dan penanganan error harus dibuat dan dites sendiri | Security 3: middleware buatan sendiri lebih rawan celah |
| TypeScript + Hono | Dibuat di atas Web Standards, nol dependency, middleware dan test helper tersedia | Versi 5 baru rilis Desember 2026 | Stabilitas 4 karena alasan itu |
| TypeScript + NestJS | Struktur kuat dan dikenal luas | Dirancang untuk Node.js, banyak refleksi dan dependency | CPU 1 dan Free Plan 1 karena batas 10 ms; kompatibilitas penuh dengan Workers unverified |

**Dipilih: TypeScript + Hono.** Hono hanya dipakai di presentation layer. Domain dan use case tidak mengimpornya, sehingga framework bisa diganti tanpa menyentuh aturan bisnis.

## 4. Frontend

| Kriteria | Bobot | Vanilla JS | React + TS + Vite | Vue + TS + Vite | Next.js (OpenNext) |
|---|---|---|---|---|---|
| Kompatibilitas Workers | 10 | 5 | 5 | 5 | 4 |
| Kompatibilitas D1 | 7 | 5 | 5 | 5 | 4 |
| Performa | 6 | 5 | 4 | 4 | 3 |
| CPU dan memori | 8 | 5 | 5 | 5 | 2 |
| Ukuran bundle | 4 | 5 | 4 | 4 | 2 |
| Developer experience | 7 | 2 | 5 | 5 | 4 |
| Learning curve | 5 | 4 | 3 | 4 | 2 |
| Type safety | 8 | 1 | 5 | 4 | 5 |
| Maintainability | 9 | 2 | 5 | 5 | 4 |
| Testability | 7 | 2 | 5 | 5 | 4 |
| Security | 7 | 2 | 4 | 4 | 4 |
| Kesederhanaan deployment | 4 | 5 | 5 | 5 | 2 |
| Stabilitas dependency | 5 | 5 | 4 | 4 | 3 |
| Kemudahan dengan Claude AI | 5 | 3 | 5 | 4 | 5 |
| Kesesuaian Free Plan | 5 | 5 | 5 | 5 | 2 |
| Skalabilitas jangka panjang | 3 | 2 | 5 | 4 | 4 |
| **Skor tertimbang (maks. 5)** | 100 | **3.54** | **4.68** | **4.57** | **3.50** |

Untuk frontend, "Kompatibilitas D1" dinilai dari kecocokan pola: frontend tidak mengakses D1, jadi SPA mendapat nilai penuh.

| Opsi | Kelebihan | Kekurangan | Alasan skor utama |
|---|---|---|---|
| Vanilla JS | Paling ringan, sesuai spesifikasi awal | Kanban, wizard impor, form dinamis, dan panel detail harus dibuat dari nol; escape HTML manual | Security 2 karena risiko XSS; maintainability 2 |
| React + TS + Vite | Ekosistem terbesar untuk tabel, form, dan aksesibilitas; hasil build statis | Bundle lebih besar; perlu disiplin code splitting | Learning curve 3 |
| Vue + TS + Vite | Template mudah dibaca, sama ringannya | Komponen siap pakai yang aksesibel lebih sedikit | Selisih tipis; pilihan yang juga layak |
| Next.js | SSR dan routing lengkap | Butuh adapter OpenNext; setiap halaman SSR memakai kuota Worker dan CPU | CPU 2 dan Free Plan 2 karena SSR lazimnya 10–20 ms menurut dokumentasi Cloudflare, sedangkan batasnya 10 ms |

**Dipilih: React + TypeScript + Vite.** Penentunya terhadap Vue adalah pilihan komponen aksesibel siap pakai untuk tabel, dialog, dan form. Kebutuhan SEO hanya ada di landing page, dan bisa dipenuhi dengan HTML statis terpisah dalam proyek Vite yang sama.

**Perubahan dari spesifikasi:** routing memakai path biasa (`/app/consultants`), bukan hash (`#/consultants`). Static Assets mendukung mode `single-page-application`, dan path biasa membuat link di email lebih rapi.

## 5. Database access

| Kriteria | Bobot | D1 native | Drizzle | Prisma + adapter D1 | Kysely |
|---|---|---|---|---|---|
| Kompatibilitas Workers | 10 | 5 | 5 | 4 | 5 |
| Kompatibilitas D1 | 7 | 5 | 5 | 3 | 4 |
| Performa | 6 | 5 | 4 | 3 | 5 |
| CPU dan memori | 8 | 5 | 4 | 3 | 5 |
| Ukuran bundle | 4 | 5 | 4 | 2 | 5 |
| Developer experience | 7 | 2 | 5 | 4 | 4 |
| Learning curve | 5 | 3 | 3 | 4 | 3 |
| Type safety | 8 | 2 | 5 | 5 | 4 |
| Maintainability | 9 | 2 | 5 | 4 | 4 |
| Testability | 7 | 4 | 5 | 4 | 5 |
| Security | 7 | 3 | 5 | 5 | 5 |
| Kesederhanaan deployment | 4 | 5 | 4 | 2 | 4 |
| Stabilitas dependency | 5 | 5 | 3 | 3 | 4 |
| Kemudahan dengan Claude AI | 5 | 4 | 4 | 5 | 4 |
| Kesesuaian Free Plan | 5 | 5 | 5 | 3 | 5 |
| Skalabilitas jangka panjang | 3 | 3 | 4 | 4 | 4 |
| **Skor tertimbang (maks. 5)** | 100 | **3.86** | **4.50** | **3.73** | **4.42** |

| Opsi | Kelebihan | Kekurangan | Alasan skor utama |
|---|---|---|---|
| D1 native | Tercepat, SQL penuh | Tipe hasil ditulis manual; filter dinamis rawan salah susun | Type safety 2 |
| Drizzle | Skema menjadi tipe, mendukung D1 dan `batch`, migration berupa SQL | Masih 0.x; dokumentasi resmi kini mengarah ke release candidate 1.0 | Stabilitas 3 |
| Prisma + adapter D1 | Skema mudah dibaca, dokumentasi lengkap | Migration tidak diterapkan langsung: SQL dibuat lalu dijalankan dengan Wrangler; paket jauh lebih besar | Bundle 2; deployment 2 |
| Kysely | Query builder ringan dan stabil | Dialect D1 dari pihak ketiga; tipe skema dibuat terpisah | Kompatibilitas D1 4 (unverified) |

**Dipilih: Drizzle** untuk skema, query daftar, dan filter. Penentunya terhadap Kysely adalah skema, tipe, dan migration berasal dari satu sumber. Operasi yang harus atomik memakai SQL tertulis melalui `sql` dan `db.batch`: nomor urut, slot jadwal, dan klaim job. Bila Drizzle bermasalah, hanya folder `infrastructure` setiap modul yang berubah.

### Catatan versi

1. **TypeScript 6.0.3, bukan 7.1.2.** Versi 7 sudah stabil, tetapi `typescript-eslint` 8.77 masih membatasi `<6.1.0`, tanda bahwa alat yang memakai API compiler belum semuanya siap. Kami memakai versi yang didukung semua alat. Naik ke 7 lewat PR tersendiri.
2. **Hono 5.** Rilis stabil pertama terjadi pada Desember 2026. Karena belum ada kode, memulai di versi 5 menghindari migrasi. `@hono/zod-validator` 0.9.2 menerima versi `>=4.11.2`. Cadangan: 4.13.27 yang masih dirilis pada bulan yang sama.
3. **Drizzle 0.45.4.** Kami memakai rilis stabil, bukan `rc` yang dianjurkan halaman D1 saat ini. Ditinjau ulang saat 1.0 stabil.
4. **`@cloudflare/vitest-pool-workers` sudah deprecated** dan diganti `@cloudflare/vitest-plugin` 1.13.2. Banyak contoh di internet masih memakai nama lama.
5. **`arctic` dan `oslo` (library OAuth) sudah deprecated.** Kami memakai alur OAuth standar dengan `jose` 6.3.1.
6. **`xlsx` di npm terakhir terbit 2022 dan `exceljs` 2023.** Kami memakai `read-excel-file` dan `write-excel-file`.

## 6. Sumber

| Fakta | Sumber resmi |
|---|---|
| Batas Workers | https://developers.cloudflare.com/workers/platform/limits/ |
| Batas D1 | https://developers.cloudflare.com/d1/platform/limits/ |
| Batch D1 berjalan dalam satu transaksi | https://developers.cloudflare.com/d1/worker-api/d1-database/ |
| Routing SPA dan Worker | https://developers.cloudflare.com/workers/static-assets/routing/worker-script/ |
| Vitest di Workers | https://developers.cloudflare.com/workers/testing/vitest-integration/ |
| Drizzle dan D1 | https://orm.drizzle.team/docs/sqlite/connect-cloudflare-d1 |
| Prisma dan D1 | https://www.prisma.io/docs/guides/deployment/cloudflare-d1 |
| Next.js di Workers | https://opennext.js.org/cloudflare |
| Perubahan Hono 5 | https://github.com/honojs/hono/blob/main/docs/MIGRATION.md |
| Versi, lisensi, peer dependency, status deprecated | https://registry.npmjs.org (dibaca 22 Desember 2026) |
| Rilis Node.js | https://nodejs.org/dist/index.json |

Dokumentasi Cloudflare dibaca dari repository resminya, `cloudflare/cloudflare-docs` cabang `production`.
