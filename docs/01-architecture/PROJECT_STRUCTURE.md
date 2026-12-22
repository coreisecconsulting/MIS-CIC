# Project Structure

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal:** 22 Desember 2026

## 1. Struktur monorepo

```text
core-isec-dashboard/
├── apps/
│   ├── api/                          # Cloudflare Worker
│   │   ├── src/
│   │   │   ├── index.ts              # entry: fetch dan scheduled
│   │   │   ├── app.ts                # memasang middleware dan route modul
│   │   │   ├── composition-root.ts   # merakit use case dengan implementasinya
│   │   │   ├── config/               # membaca dan memvalidasi env
│   │   │   ├── kernel/               # AppError, Money, Clock, IdGenerator, Actor
│   │   │   ├── platform/             # semua yang khusus Cloudflare dan layanan luar
│   │   │   │   ├── database/         # klien Drizzle, UnitOfWork, pagination
│   │   │   │   ├── http/             # middleware, error handler, response helper
│   │   │   │   ├── outbox/           # penyimpanan dan pelaksana integration_jobs
│   │   │   │   ├── google/           # auth, drive, calendar, gmail
│   │   │   │   ├── zoom/
│   │   │   │   └── logging/
│   │   │   ├── modules/              # modul bisnis, lihat bagian 3
│   │   │   └── jobs/                 # pekerjaan cron, hanya memanggil use case
│   │   ├── test/                     # test integrasi API dan helper
│   │   └── wrangler.jsonc
│   └── web/                          # React SPA
│       ├── index.html                # landing page
│       ├── app.html                  # dashboard dan portal
│       ├── public/                   # peta SVG, ikon, _headers
│       └── src/
│           ├── entries/              # landing.tsx dan app.tsx
│           ├── app/                  # router, layout, provider
│           ├── features/             # satu folder per fitur
│           ├── components/           # komponen dipakai banyak fitur
│           ├── lib/                  # api client, format tanggal dan rupiah
│           └── styles/               # design tokens
├── packages/
│   └── contracts/                    # schema Zod, tipe DTO, kode error, enum publik
├── database/
│   ├── migrations/                   # SQL bernomor, satu-satunya sumber perubahan skema
│   ├── seeds/                        # data referensi dan data contoh lokal
│   └── README.md
├── e2e/                              # Playwright
├── docs/
├── scripts/                          # skrip bantu pengembangan
├── .github/workflows/
├── CLAUDE.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── biome.json
```

## 2. Perbedaan dari contoh di prompt

| Bagian | Keputusan | Alasan |
|---|---|---|
| `packages/` | Hanya `contracts` | Mencegah shared package menjadi penampungan. Paket baru hanya dibuat bila dipakai minimal dua aplikasi |
| `packages/ui` | Tidak dibuat | Hanya ada satu frontend |
| `database/` | Dipertahankan di root | Migration adalah milik sistem, bukan satu modul |
| `platform/` | Dipisah dari `modules/` | Binding Cloudflare tidak menyebar ke aturan bisnis |
| Turborepo | Tidak dipakai | Script pnpm cukup untuk dua aplikasi |

**Monorepo atau dua repository?** Monorepo dipilih karena perubahan API dan tampilannya bisa masuk satu PR, kontrak tipe selalu cocok, dan Claude melihat keduanya sekaligus. Kekurangannya, CI harus tahu bagian mana yang berubah; ini diatasi dengan filter path.

## 3. Struktur modul Consultants

Contoh modul dengan aturan sedang.

```text
modules/consultants/
├── public.ts                         # satu-satunya file yang boleh diimpor modul lain
├── domain/
│   ├── consultant.ts                 # entity: ubah ketersediaan, arsipkan
│   ├── consultant.test.ts
│   └── availability-policy.ts        # kapan perlu konfirmasi ulang
├── application/
│   ├── ports.ts                      # ConsultantRepository, ConsultantListQuery
│   ├── create-consultant.ts          # membuat user, consultant, dan kode dalam satu batch
│   ├── update-consultant.ts
│   ├── list-consultants.ts
│   ├── get-consultant.ts
│   ├── archive-consultant.ts
│   ├── set-availability.ts
│   ├── import-consultant-chunk.ts
│   ├── expire-stale-availability.ts  # dipanggil cron
│   └── *.test.ts
├── infrastructure/
│   ├── consultants.schema.ts         # tabel Drizzle milik modul ini
│   ├── drizzle-consultant-repository.ts
│   ├── consultant-list-query.ts      # query baca dengan filter dan pagination
│   └── *.integration.test.ts         # memakai D1 lokal
└── presentation/
    ├── consultants.routes.ts
    └── consultant.presenter.ts       # memilih field sesuai izin
```

Di frontend:

```text
features/consultants/
├── routes.tsx                        # lazy loaded
├── api.ts                            # hook TanStack Query
├── pages/ConsultantListPage.tsx
├── components/ConsultantTable.tsx, ConsultantDrawer.tsx, ConsultantForm.tsx
└── import/ImportWizard.tsx, parse-consultant-file.ts
```

## 4. Struktur modul Projects

Contoh modul dengan aturan berat.

```text
modules/projects/
├── public.ts                         # getProjectAccess, getActiveMembers, ProjectClosed
├── domain/
│   ├── project.ts                    # transisi status dan syarat penutupan
│   ├── project-team.ts               # tepat satu ketua, tidak ada anggota ganda
│   ├── project-code.ts               # format CIC-PRJ-2026-0001
│   ├── project-access-policy.ts      # peran proyek menjadi izin
│   ├── task.ts
│   └── *.test.ts
├── application/
│   ├── ports.ts
│   ├── create-project.ts
│   ├── close-project.ts              # menutup akses, delegasi, dan izin Drive
│   ├── add-project-member.ts
│   ├── remove-project-member.ts
│   ├── change-project-lead.ts
│   ├── list-projects.ts
│   ├── get-project-overview.ts
│   ├── tasks/
│   │   ├── create-task.ts
│   │   ├── move-task.ts
│   │   └── comment-on-task.ts
│   └── *.test.ts
├── infrastructure/
│   ├── projects.schema.ts
│   ├── drizzle-project-repository.ts
│   ├── drizzle-task-repository.ts
│   ├── project-number-allocator.ts   # SQL atomik nomor urut
│   └── *.integration.test.ts
└── presentation/
    ├── projects.routes.ts
    ├── project-tasks.routes.ts
    └── project.presenter.ts
```

Keuangan, penugasan, dan rapat **bukan** bagian modul Projects walaupun tampil sebagai tab. Halaman Ruang Proyek merangkai data dari beberapa modul di frontend.

## 5. Aturan file

- Satu use case per file. File di atas 300 baris perlu alasan; di atas 500 baris harus dipecah.
- Test berada di samping kode yang diuji. Test API lintas modul ada di `apps/api/test`.
- Tidak ada folder `utils` atau `helpers` umum. Beri nama sesuai isinya, misalnya `format-rupiah.ts`.
- Modul ringan boleh hanya berisi `routes.ts`, `service.ts`, `repository.ts`, dan `public.ts`.
