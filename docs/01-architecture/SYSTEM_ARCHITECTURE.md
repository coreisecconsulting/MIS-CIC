# System Architecture

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal:** 22 Desember 2026

## 1. Rekomendasi

**Modular monolith dengan Clean Architecture yang pragmatis di setiap modul**, dalam satu monorepo. Aplikasi di-deploy sebagai satu Worker yang juga menyajikan frontend statis. Frontend dan backend tetap menjadi dua aplikasi terpisah dengan build masing-masing, sehingga bisa dipisah kapan saja tanpa menulis ulang.

## 2. Perbandingan pola

| Pola | Kelebihan | Kekurangan untuk proyek ini | Putusan |
|---|---|---|---|
| Traditional layered | Mudah dipahami | Folder per lapisan menjadi gudang besar; batas antarmodul kabur setelah belasan fitur | Tidak |
| Clean Architecture murni | Domain paling terlindungi | Terlalu banyak interface dan mapper untuk CRUD sederhana | Tidak secara penuh |
| Feature-based | Kode satu fitur berdekatan | Tidak mengatur arah dependency | Sebagian; dipakai di frontend |
| Modular monolith | Batas bisnis jelas, satu deployment | Tanpa aturan lapisan, SQL bisa bercampur dengan aturan bisnis | Sebagian |
| **Modular monolith + Clean Architecture** | Batas modul jelas dan aturan bisnis bisa diuji tanpa Cloudflare | Perlu disiplin, dibantu pemeriksaan otomatis | **Dipilih** |

**Dua tingkat kedalaman**, supaya tidak overengineering:

- **Modul penuh** (assignments, projects, scheduling, finance, client-access, identity): punya domain, use case, port, dan repository.
- **Modul ringan** (master-data, landing, notifications, audit): route memanggil service tipis yang langsung memakai repository, tanpa folder domain. Modul naik tingkat saat aturan bisnisnya bertambah.

## 3. High-level architecture

```mermaid
flowchart TB
  subgraph Browser
    WEB["React SPA: landing, dashboard, portal"]
  end
  subgraph CF["Cloudflare (satu Worker)"]
    ASSETS["Static Assets"]
    API["Hono API /api/* dan /auth/*"]
    CRON["Cron tiap 10 menit"]
    MOD["Modul bisnis"]
    OUT["Outbox runner"]
  end
  D1[("D1: source of truth")]
  CACHE["Cache API: data publik saja"]
  subgraph EXT["Layanan luar"]
    GAUTH["Google OAuth"]
    GWS["Drive, Calendar, Gmail"]
    ZOOM["Zoom"]
    TS["Turnstile"]
  end
  WEB -->|file statis| ASSETS
  WEB -->|HTTPS dan cookie sesi| API
  API --> MOD
  CRON --> OUT
  MOD --> D1
  MOD -->|simpan job dalam batch yang sama| OUT
  API --> CACHE
  API --> GAUTH
  API --> TS
  OUT --> GWS
  OUT --> ZOOM
  OUT --> D1
```

## 4. Arah dependency

```mermaid
flowchart LR
  P["presentation: routes, middleware"] --> A["application: use cases, ports"]
  I["infrastructure: repositories, adapters"] --> A
  A --> D["domain: entities, value objects, policies"]
  I --> D
  C["composition root"] --> P
  C --> I
  C --> A
```

Panah berarti "boleh mengimpor". Domain tidak mengimpor apa pun di luar dirinya. Presentation dan infrastructure tidak saling mengenal; keduanya dipertemukan di composition root.

### Aturan antarlayer

| Dari | Boleh mengimpor | Dilarang |
|---|---|---|
| domain | domain modul yang sama, `kernel` | Hono, Drizzle, Zod, tipe Cloudflare, modul lain |
| application | domain, port sendiri, `public.ts` modul lain | Hono, Drizzle, `env`, `fetch` |
| infrastructure | application (port), domain, Drizzle, `platform` | presentation, isi modul lain |
| presentation | application, `contracts`, Hono | infrastructure, SQL |
| composition root | semuanya | berisi aturan bisnis |

Aturan ini diperiksa otomatis oleh `dependency-cruiser` di CI, termasuk larangan circular dependency.

## 5. Tanggung jawab komponen

| Komponen | Tanggung jawab | Bukan tanggung jawabnya |
|---|---|---|
| Entity | Objek dengan identitas dan aturan perubahan, misalnya `Assignment.moveTo()` | Menyimpan dirinya sendiri |
| Value object | Nilai dengan aturan, misalnya `Money`, `PhoneNumber`, `TimeSlot`. Dibuat hanya bila ada aturannya | Membungkus string biasa |
| Use case | Satu tindakan pengguna: periksa izin, muat data, jalankan aturan, simpan | Tahu soal HTTP atau SQL |
| Repository interface (port) | Kebutuhan data dari sudut pandang use case | Method generik seperti `findAll` |
| Repository implementation | SQL dan pemetaan baris ke entity | Aturan bisnis |
| Controller (route handler) | Baca input tervalidasi, panggil satu use case, bentuk response | Aturan bisnis |
| Middleware | Request ID, sesi, CSRF, rate limit, error handler | Izin per data; itu tugas use case |
| Validation schema | Bentuk input, di `packages/contracts`, dipakai frontend dan backend | Aturan yang butuh database |
| DTO | Bentuk response publik; field dipilih eksplisit | Entity mentah |
| Integration adapter | Satu pintu per layanan luar, dengan retry dan pemetaan error | Memutuskan kapan email dikirim |
| Configuration | Membaca dan memvalidasi `env` sekali saat start | Tersebar di modul |
| Error handling | `AppError` berkode dipetakan ke HTTP di satu tempat | `try/catch` di setiap handler |

**Dependency injection** dilakukan lewat parameter fungsi di `composition-root.ts`, tanpa library container. Composition root membuat objek per request karena `env` dan `ctx` datang per request.

## 6. Alur request

Contoh: konsultan membuka profil klien, `GET /api/v1/clients/{id}`.

```mermaid
sequenceDiagram
  participant B as Browser
  participant M as Middleware
  participant R as Route
  participant U as GetClientDetail
  participant P as client-access
  participant Q as ClientRepository
  participant D as D1
  B->>M: GET /api/v1/clients/123 dengan cookie
  M->>D: sesi, pengguna, peran, izin (satu batch)
  M->>R: actor
  R->>U: execute(actor, clientId)
  U->>P: resolveClientAccess(actor, clientId)
  P->>D: delegasi aktif, proyek aktif, keanggotaan aktif
  P-->>U: kelompok data yang boleh dilihat
  alt tidak ada akses
    U-->>B: 404 NOT_FOUND
  else ada akses
    U->>Q: findById(clientId, allowedGroups)
    Q->>D: SELECT hanya kolom kelompok yang diizinkan
    U->>D: audit client.viewed
    U-->>B: 200 dengan DTO sesuai kelompok
  end
```

Kolom yang tidak diizinkan tidak pernah dibaca dari database, bukan disaring setelah dibaca.

## 7. Transaksi dan konsistensi

D1 tidak mendukung `BEGIN` dan `COMMIT` dari aplikasi. Beberapa statement bisa disimpan bersama lewat `db.batch()`, yang berjalan sebagai satu transaksi. Aturannya:

1. Use case mengumpulkan perintah tulis dalam `UnitOfWork`, lalu `commit()` mengirim satu batch. Modul lain bisa menitipkan perintah lewat antarmuka publiknya.
2. ID dibuat aplikasi (UUIDv7), sehingga baris induk dan anak bisa disimpan dalam satu batch.
3. Riwayat, notifikasi, audit, dan job integrasi masuk batch yang sama dengan perubahan utamanya.
4. `UPDATE` yang tidak menemukan baris **bukan error**, sehingga batch tetap berjalan. Setiap perubahan dengan optimistic lock diikuti statement penjaga yang memicu error bila `changes()` bukan 1. Pola ini terbukti di D1 lokal dan perlu diulang di D1 development; cadangannya ada di [DATABASE_DESIGN](../02-database/DATABASE_DESIGN.md).

## 8. Integrasi luar

Data bisnis disimpan dahulu; layanan luar menyusul lewat outbox `integration_jobs`. Setelah response dikirim, job langsung dicoba memakai `ctx.waitUntil()`. Bila gagal, cron mengulanginya. Rincian ada di [INTEGRATION_STRATEGY](../04-infrastructure/INTEGRATION_STRATEGY.md).

## 9. Strategi deployment

| Aspek | A. Satu Worker + Static Assets | B. Dua Worker, satu domain | C. Dua domain |
|---|---|---|---|
| Biaya request | File statis gratis dan tidak terbatas; hanya `/api/*` dihitung | Sama | Sama, ditambah request preflight CORS |
| CORS | Tidak perlu | Tidak perlu | Perlu |
| Cookie | `__Host-`, SameSite=Lax | Sama | Cookie lintas subdomain, lebih longgar |
| Domain | Satu | Satu, dibagi berdasarkan path | Dua |
| Rilis terpisah | Frontend dan API rilis bersama | Bisa terpisah | Bisa terpisah |
| Risiko versi tidak cocok | Paling kecil | Perlu API yang kompatibel mundur | Sama dengan B |
| Perawatan | Satu konfigurasi | Dua konfigurasi | Dua konfigurasi dan aturan CORS |

**Rekomendasi: mulai dari A, siap pindah ke B.** Perpindahan ke B hanya mengubah konfigurasi: `apps/web` mendapat Worker khusus aset, dan `apps/api` memakai route `/api/*` serta `/auth/*` di domain yang sama. Opsi C tidak memberi manfaat untuk satu organisasi.

Penyesuaian ini memenuhi permintaan prompt agar frontend dan backend bisa dikembangkan, diuji, dan bila perlu di-deploy secara terpisah.
