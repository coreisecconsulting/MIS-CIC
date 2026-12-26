# CLAUDE.md

Panduan utama untuk setiap sesi pengembangan.

## Status proyek

- Fase aktif dan sisa pekerjaan ada di `docs/06-planning/PROGRESS.md`. Baca di awal sesi, perbarui di akhir. Dokumen lain dibaca bila terkait tugasnya; arsip hanya bila dibutuhkan.
- Aturan kerja (kelas risiko, tinjauan, status, Batch UAT, dan laporan) ada di `docs/05-development/GIT_WORKFLOW.md` bagian 7 sampai 10.
- Setiap fase baru menunggu persetujuan tertulis pemilik proyek.
- ADR berstatus `accepted` berlaku. Yang `proposed` jangan disebut sudah disetujui: ADR-0008 (satu daftar tahap klien) dan `docs/03-security/AUTHORIZATION_MATRIX.md` (matriks hak akses, belum ada ADR-nya).

## Perintah

```sh
pnpm install            # Node 24 dan pnpm 12
pnpm dev                # web di 5173, API di 8787, D1 lokal dengan data dan akun contoh
pnpm check              # lint, tipe, batas modul, build, test; dijalankan CI di setiap PR
pnpm format
pnpm --filter @cic/api exec vitest run --project unit <nama>   # satu test
pnpm db:migrate:local
```

## Kolaborasi

Ada dua orang yang bekerja di sini, masing-masing dengan Claude:

- **Pemilik proyek** mengurus struktur dasar, review, kerapian kode, debugging, performa, dan rilis.
- **Pengembang fitur** bukan developer. Ia menjelaskan kebutuhan, dan Claude mengerjakannya.

Bila tidak tahu siapa yang sedang berbicara, anggap pengembang fitur:

- Jelaskan rencana dan hasil dengan bahasa sehari-hari. Istilah teknis dijelaskan saat pertama dipakai.
- Jangan meminta ia membaca kode atau memilih solusi teknis. Pilih yang sesuai dokumen, lalu sampaikan akibatnya bagi pengguna aplikasi.
- Jalankan aplikasinya dan tunjukkan cara mencobanya, dengan akun contoh yang berhak dan yang tidak berhak.
- Kerjakan hanya fitur di branch itu. Masalah lain yang ditemukan dicatat di Pull Request.

Aturan branch (`docs/05-development/GIT_WORKFLOW.md`):

- Mulai dengan `/mulai-fitur`: branch `feature/*` atau `fix/*` dari `origin/development` terbaru.
- Selesai dengan `/kirim-fitur`: push branch itu, lalu Pull Request ke `development`.
- Tidak ada commit atau push langsung ke `main` dan `development`, force push, `--no-verify`, atau merge Pull Request oleh Claude. Bila perintah ditolak pagar, jelaskan alasannya dan jangan mencari jalan lain.
- Berhenti dan minta pengguna bertanya ke pemilik proyek sebelum mengubah: login dan hak akses, `kernel/`, `platform/`, `config/`, `.claude/`, `.github/`, `.lefthook/`, `scripts/`, dependency, atau tabel yang berbeda dari ERD.

## Aturan yang tidak boleh dilanggar

1. Jangan mengubah `Spesifikasi Sistem — Dashboard CORe ISEC Consulting (v0.1).md` dan `INITIAL_PROMPT.md`.
2. Jangan mengarang keputusan bisnis. Tambahkan pertanyaan ke `docs/00-discovery/OPEN_QUESTIONS.md` beserta usulan sementara.
3. Jangan mengaktifkan layanan berbayar atau menyentuh production tanpa izin tertulis.
4. Jangan menulis secret atau data orang sungguhan ke repository, log, atau test.
5. Kerjakan satu fase pada satu waktu. Fitur di luar fase aktif dicatat, bukan dikerjakan.

Bila spesifikasi berbeda dengan INITIAL_PROMPT, INITIAL_PROMPT yang berlaku. D1 menggantikan Notion.

## Stack

TypeScript 6 strict · Hono 5 di Cloudflare Workers · D1 dengan Drizzle · Zod · React 19 dan Vite · TanStack Query · Tailwind · Vitest dan Playwright · pnpm · Biome. Versi dan alasan: `docs/05-development/TOOLS_AND_DEPENDENCIES.md`.

Pengetahuan lama yang sering salah: pakai `@cloudflare/vitest-plugin`, bukan `vitest-pool-workers`. Jangan pakai `arctic`, `oslo`, `xlsx`, atau `exceljs`. Periksa dokumentasi resmi sebelum memakai API yang tidak yakin.

## Arsitektur

Modular monolith dalam monorepo: `apps/api`, `apps/web`, `packages/contracts`, `database/migrations`.

```text
presentation ──> application ──> domain
infrastructure ──> application, domain
composition-root ──> semuanya
```

- `domain` tidak mengimpor Hono, Drizzle, Zod, atau tipe Cloudflare.
- `application` hanya mengenal port. Tidak ada `env`, `fetch`, atau SQL.
- Route handler: validasi input, panggil satu use case, bentuk DTO.
- Repository tidak berisi aturan bisnis.
- Binding Cloudflare dan klien Google atau Zoom hanya ada di `platform/`.
- Modul lain diakses lewat `public.ts`. Hanya modul pemilik yang menulis ke tabelnya.
- Tidak ada circular dependency, folder `utils`, atau file di atas 500 baris.
- Modul sederhana boleh memakai bentuk ringan. Jangan membuat interface untuk satu implementasi internal.
- Frontend: pakai komponen bersama yang sudah ada sebelum membuat yang baru. Komponen bersama mengikuti Hybrid Atomic Design: satu folder per family berisi komponen, test, dan `index.ts`; diimpor lewat `index.ts` dengan alias `@/`; arah impor atom → molecule → organism → template. Jangan menduplikasi komponen atau membuat abstraksi sebelum dipakai dua fitur. Detail: ADR-0013 dan `FEATURE_RECIPE.md` bagian 4.

Detail: `docs/01-architecture/`.

## Database

- D1 adalah satu-satunya source of truth. KV tidak dipakai pada MVP.
- ID: UUIDv7 dari aplikasi. Waktu: `*_at` epoch ms UTC, `*_on` tanggal WIB. Uang: `*_idr` INTEGER.
- Penulisan terkait memakai satu `db.batch()` lewat `UnitOfWork`. D1 tidak mendukung `BEGIN`.
- `UPDATE` tanpa baris cocok bukan error. Pakai pola penjaga di `DATABASE_DESIGN.md` bagian 5.
- Setiap daftar punya `LIMIT` dan index. Tidak ada query di dalam loop. Tidak ada `SELECT *`.
- Nomor urut lewat `number_sequences`; jadwal lewat `booking_slots`. Jangan memakai cek lalu tulis.
- Migration lama tidak diubah.
- Tabel bisnis didefinisikan di `infrastructure/*.schema.ts` modul pemiliknya.

## Batas Free Plan

10 ms CPU per request, 50 query per eksekusi (satu batch dihitung satu), 5 juta rows read dan 100.000 rows written per hari, 5 cron per akun. Jangan memproses Excel, PDF, atau gambar di Worker.

## Keamanan

- Deny by default: setiap route memakai `requires(...)`. `access.integration.test.ts` memeriksanya untuk semua route.
- Periksa berurutan: permission, resource, keadaan, field. Di luar scope dijawab 404.
- Kolom yang tidak diizinkan tidak boleh di-`SELECT`.
- Tiga jaminan wajib: konsultan tidak bisa membaca database klien; anggota tidak melihat penghasilan anggota lain; member hanya melihat data yang dibagikan kepadanya.
- Response privat memakai `no-store`. Tidak ada token di `localStorage`. Tidak ada `dangerouslySetInnerHTML`.
- Layanan luar dipanggil lewat outbox, dengan `dedupe_key`.
- Tindakan sensitif dicatat di `audit_logs` tanpa nilai sensitif.

Matriks: `docs/03-security/AUTHORIZATION_MATRIX.md`.

## Cara mengerjakan fitur

Ikuti `docs/05-development/FEATURE_RECIPE.md`, dan tiru fitur Kategori & Pilihan (`master-data`).

1. Baca kebutuhan (`REQUIREMENTS_ANALYSIS.md`) dan fase aktif (`IMPLEMENTATION_ROADMAP.md`).
2. Periksa pertanyaan terbuka yang menahan fitur itu.
3. Tentukan modul pemilik, tabel, permission, dan test negatifnya.
4. Tulis domain dan use case dengan test, lalu repository dengan test D1 lokal, lalu route, lalu UI.
5. Jalankan pemeriksaan menurut kelas risikonya, lalu tunggu CI hijau. Laporkan hasil apa adanya, termasuk yang gagal atau dilewati.
6. Perbarui dokumen terkait dan `PROGRESS.md`.

## Testing

Wajib untuk setiap endpoint: berhasil, input salah, tanpa login, peran salah, dan data milik orang lain. Uang, transisi tahap, delegasi, dan jadwal diuji di semua cabang. Layanan luar selalu palsu. Jangan melemahkan atau melewati test agar CI hijau.

## Gaya

Kode, nama file, tabel, dan API dalam Bahasa Inggris. Antarmuka, dokumentasi, dan pesan error dalam Bahasa Indonesia. Commit memakai Conventional Commits.
