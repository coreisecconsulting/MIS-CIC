# Coding Standards

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Prinsip

Kode ditulis untuk orang berikutnya, termasuk non-developer yang dibantu Claude. Pilih yang paling mudah dibaca. Abstraction dibuat setelah ada kebutuhan kedua yang nyata.

| SOLID | Penerapan praktis |
|---|---|
| Single responsibility | Satu use case per file |
| Open/closed | Program dan tahap baru lewat data, bukan `if` baru |
| Liskov | Adapter palsu lulus test kontrak yang sama dengan adapter asli |
| Interface segregation | Port berisi hanya method yang dipakai use case |
| Dependency inversion | Use case menerima port lewat parameter |

Interface hanya dibuat di batas luar: database, layanan luar, waktu, dan ID. Jangan membuat interface untuk class yang hanya punya satu implementasi internal.

## 2. Penamaan

| Hal | Aturan | Contoh |
|---|---|---|
| File | kebab-case; komponen React PascalCase | `create-project.ts`, `ProjectCard.tsx` |
| Fungsi dan variabel | camelCase, Bahasa Inggris | `findActiveMembers` |
| Tipe dan class | PascalCase, tanpa awalan `I` | `ProjectRepository` |
| Konstanta | UPPER_SNAKE_CASE | `MAX_PAGE_SIZE` |
| Boolean | awalan `is`, `has`, `can` | `canViewFinance` |
| Tabel dan kolom | snake_case, tabel jamak | `project_members.joined_at` |
| Permission | `resource.action` | `clients.export` |
| Kode error | UPPER_SNAKE_CASE | `SLOT_ALREADY_BOOKED` |
| Teks antarmuka | Bahasa Indonesia, di file teks per fitur | - |

## 3. Tipe

- `strict` dan `noUncheckedIndexedAccess` aktif. `any` dilarang; pakai `unknown` lalu validasi.
- Data dari luar (request, Google, Zoom, kolom JSON) selalu divalidasi Zod.
- Tipe DTO berasal dari schema Zod. Tipe baris tabel berasal dari Drizzle. Keduanya tidak dicampur.
- ID boleh diberi tipe khusus bila sering tertukar, misalnya `UserId` dan `ProjectMemberId`.

## 4. Error handling

| Kelas | HTTP | Kapan |
|---|---|---|
| ValidationError | 400 | Bentuk input salah |
| UnauthenticatedError | 401 | Tidak ada sesi |
| ForbiddenError | 403 | Tidak punya permission |
| NotFoundError | 404 | Tidak ada, atau di luar scope |
| ConflictError | 409 | Versi lama, slot terisi, data ganda |
| ActorMismatchError | 409 | Penulisan dikirim atas nama pengguna lain daripada yang masuk. Kodenya `ACTOR_MISMATCH`, terpisah dari konflik biasa |
| PayloadTooLargeError | 413 | Isi permintaan melewati batas (`platform/http/body-limit.ts`) |
| BusinessRuleError | 422 | Aturan bisnis menolak |
| RateLimitedError | 429 | Terlalu sering |
| ExternalServiceError | 502 | Layanan luar gagal pada operasi yang harus langsung |

Tangkap error hanya bila bisa ditangani. Pesan ke pengguna memakai Bahasa Indonesia dan menyebut langkah berikutnya. Detail teknis hanya masuk log dengan `requestId`.

## 5. Query database

1. Tidak ada `SELECT *`.
2. Setiap daftar punya `LIMIT`.
3. Tidak ada query di dalam loop. Pakai `JOIN`, `IN` dengan paling banyak 90 nilai, atau `batch()`.
4. Query resource selalu menyertakan batas aktor.
5. Perubahan lebih dari satu baris terkait memakai `UnitOfWork`.
6. Query baru untuk daftar menyertakan hasil `EXPLAIN QUERY PLAN` di PR.
7. Nama kolom untuk sort hanya dari daftar izin.

## 6. Migration

Mengikuti [MIGRATION_STRATEGY](../02-database/MIGRATION_STRATEGY.md): SQL ditinjau, tidak mengubah migration lama, dan kompatibel dengan kode versi sebelumnya.

## 7. Logging

- JSON satu baris: `level`, `event`, `requestId`, `userId`, `durationMs`, `rowsRead`, `rowsWritten`.
- Dilarang: token, cookie, isi body, email, nomor WA, nama klien, nominal.
- `error` hanya untuk hal yang butuh tindakan. Penolakan akses dicatat sebagai `warn`.

## 8. Frontend

- Komponen tidak memanggil `fetch`; semua lewat hook di `api.ts` fitur.
- Setiap halaman menangani empat keadaan: memuat, kosong, gagal, dan berisi.
- Sembunyikan aksi yang tidak diizinkan memakai izin dari `/me`, tetapi anggap server tetap menolak.
- `dangerouslySetInnerHTML` dan penyimpanan token di `localStorage` dilarang.
- Periksa lebar 375 px untuk setiap halaman baru.

## 9. Komentar dan dokumentasi

Komentar menjelaskan alasan, bukan isi kode. Keputusan arsitektur ditulis sebagai ADR. Perubahan API memperbarui tabel endpoint, dan perubahan skema memperbarui data dictionary, dalam PR yang sama.

## 10. Checklist code review

- [ ] Batas modul dan arah dependency dipatuhi
- [ ] Izin diperiksa di use case, dan ada test untuk aktor yang tidak berhak
- [ ] Input divalidasi; response hanya berisi field yang diizinkan
- [ ] Penulisan terkait ada dalam satu batch, dan aman bila diulang
- [ ] Query memakai index dan `LIMIT`
- [ ] Tidak ada secret atau data pribadi di kode, log, atau test
- [ ] Pesan error jelas
- [ ] Dokumen terkait diperbarui

## 11. Definition of Done

**Satu tugas selesai (Integrated)** bila: acceptance criteria terpenuhi; test unit, integrasi, dan otorisasi yang dibutuhkan ada; CI hijau; tinjauan independen GO bila risikonya tinggi, atau penundaannya dicatat di dokumen sprint; tampilan diperiksa di 375 px dan desktop; audit dan notifikasi yang diminta berjalan; skenarionya masuk Batch UAT; serta dokumentasi dan `PROGRESS.md` diperbarui.

**Satu sprint atau fase selesai** bila semua tugasnya **Verified** di lingkungan development dan disetujui pemilik proyek. Arti status: [GIT_WORKFLOW bagian 8](GIT_WORKFLOW.md#8-status-pekerjaan).
