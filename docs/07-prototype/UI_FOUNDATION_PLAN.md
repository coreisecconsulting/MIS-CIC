# UI Foundation Plan

**Status:** Phase 2A ditutup dan rencana Phase 2B (2B.1–2B.5) disetujui pemilik proyek pada 22 Desember 2026 · Implementasi 2B dimulai setelah Pull Request Phase 2A digabung

Rencana menerapkan prototipe HTML ke aplikasi secara bertahap tanpa mengubah arsitektur, stack, atau roadmap yang sudah disetujui. Keputusan tetap pemilik proyek (K-01 sampai K-10) tercatat di [PROTOTYPE_GAP_ANALYSIS](PROTOTYPE_GAP_ANALYSIS.md). Phase 2A dan 2B tercatat di [IMPLEMENTATION_ROADMAP](../06-planning/IMPLEMENTATION_ROADMAP.md). Persetujuan ini tidak melewati approval gate yang ada.

## 1. Prinsip

1. Prototipe adalah acuan tampilan, tata letak, navigasi, dan interaksi. Aturan bisnis tetap dari spesifikasi, ADR, ERD, dan matriks hak akses.
2. Prototipe **tidak disalin** ke kode. Setiap layar ditulis ulang dengan React, Tailwind, dan komponen bersama.
3. Data contoh di prototipe diganti data dari API dan D1. Tidak ada daftar pilihan yang ditanam di kode (lihat [PROTOTYPE_ANALYSIS](PROTOTYPE_ANALYSIS.md) bagian 8).
4. Satu layar selesai bila tampilannya, datanya, dan hak aksesnya benar. Tidak ada layar tiruan yang menunggu backend.
5. Hemat Free Plan: satu layar membuat sesedikit mungkin request; daftar selalu bertahap; tidak ada polling cepat.

## 2. Arsitektur frontend (dipertahankan)

Struktur `apps/web/src` yang ada sudah memisahkan tanggung jawab dengan baik dan tidak diubah di 2A sampai 2B.3. Di 2B.3A, isi `components/` disusun ulang menjadi family Atomic Design (lihat bagian 2B.3A); lapisan lain tetap:

| Lapisan | Folder yang ada | Isi |
|---|---|---|
| Route dan halaman | `app/routes.tsx`, `features/<fitur>/<Nama>Page.tsx` | Halaman dimuat malas (`lazy`), dijaga `RequirePermission` |
| Tata letak | `components/templates/DashboardLayout`, `app/AppLayout.tsx`, `features/landing` | Kerangka tanpa data di template; `AppLayout` mengisinya. Dashboard dan landing terpisah (dua entry Vite) |
| Komponen | `components/atoms`, `molecules`, `organisms`, `templates` | Komponen bersama ([COMPONENT_INVENTORY](COMPONENT_INVENTORY.md) bagian 7) |
| Fitur | `features/<fitur>/` | Halaman, form, dan `api.ts` |
| Layanan API | `lib/api-client.ts`, `features/<fitur>/api.ts` | `fetch` dengan cookie sesi, validasi Zod |
| State server | TanStack Query (`app/query-client.ts`) | Cache, muat ulang, mutasi |
| State URL | `lib/list-params.ts` | Cari, filter, urutan, halaman di URL |
| Validasi dan tipe | `packages/contracts` | Skema Zod dipakai bersama API |
| Izin | `session/session.ts` (`useCan`), `session/RequirePermission.tsx` | Menyembunyikan menu dan halaman |
| Token desain | `styles/global.css` (`@theme`) | [UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md) |

Tambahan yang diusulkan, tanpa dependency baru:

- `components/charts/` untuk grafik SVG kecil (Phase 11).
- `public/fonts/` untuk Inter dan Montserrat (V-09).
- Tidak ada state global baru. Bila butuh state lintas halaman (misalnya panel notifikasi), pakai context kecil seperti `molecules/Toast`.

## 3. Phase 2A — Prototype Analysis & UI Mapping (ditutup)

| Aspek | Isi |
|---|---|
| Scope | Daftar layar, traceability, design system, inventaris komponen, pemetaan API dan database, pemetaan otorisasi, analisis celah, tinjauan privasi |
| Dependencies | Phase 1; prototipe tersedia |
| Tasks | Enam dokumen di `docs/07-prototype/`; tambahan di REQUIREMENTS_TRACEABILITY dan OPEN_QUESTIONS |
| Acceptance criteria | Setiap layar prototipe punya fase dan status; setiap perbedaan dengan dokumen tercatat; tidak ada data prototipe di repository |
| Testing | Tidak ada; hanya dokumen |
| Risks | Prototipe berubah setelah analisis; tafsiran salah tanpa spesifikasi asli (D-01) |
| Definition of Done | Daftar penutupan di bawah terpenuhi |
| Keadaan | Ditutup 22 Desember 2026 di branch `feature/prototype-analysis`, diajukan lewat Pull Request ke `development` |

**Daftar penutupan Phase 2A**

| No | Syarat | Keadaan |
|---|---|---|
| 1 | Enam dokumen `docs/07-prototype/` dan tambahan REQUIREMENTS_TRACEABILITY serta OPEN_QUESTIONS | Selesai |
| 2 | Tabel V-01 sampai V-10 lengkap | Selesai; disetujui (K-11) |
| 3 | Rincian Q-28 sampai Q-32 dan daftar blocker 2B | Selesai; pertanyaan tetap terbuka |
| 4 | Koreksi rujukan ADR-0008 di CLAUDE.md | Selesai (K-13) |
| 5 | Rencana salinan prototipe yang dibersihkan dan evaluasi perlindungan Git | Selesai; `.gitignore` dipasang, lapis lain ditunda |
| 6 | Pemeriksaan terarah terhadap spesifikasi asli | **Tertunda**: file belum tersedia. Keterbatasan dicatat di PROTOTYPE_GAP_ANALYSIS D-01 dan bagian 8 |
| 7 | Dokumen 2A di-commit dan diajukan lewat Pull Request ke `development` | Selesai; menunggu tinjauan dan merge oleh pemilik proyek |
| 8 | Phase 2A dan 2B dicatat di IMPLEMENTATION_ROADMAP | Selesai (K-14) |

## 4. Phase 2B — UI Foundation (rencana implementasi, disetujui)

| Aspek | Isi |
|---|---|
| Tujuan | Aplikasi yang ada tampil dengan identitas visual prototipe, dan menyediakan dasar tampilan untuk semua fitur berikutnya |
| Scope | Token desain, komponen bersama, tata letak aplikasi, penyelarasan halaman Pengguna serta Kategori & Pilihan |
| Di luar scope | Layar fitur baru, landing page penuh, mode gelap (K-06), grafik, peta, skema database dan endpoint baru (K-07), perubahan peran atau izin (K-02) |
| Dependencies | Pull Request Phase 2A digabung ke `development`. Keputusan visual, logo, dan rencana sudah diambil (K-11, K-12, K-15) |
| Dependency npm baru | Tidak ada dependency production. Satu devDependency, `@playwright/test`, di 2B.5. Font berupa file aset (V-09) |
| Branch dan Pull Request | Satu branch dan satu Pull Request per sub-fase, masing-masing dibuat dari `development` terbaru setelah sub-fase sebelumnya digabung: `feature/ui-tokens` (2B.1), `feature/ui-components` (2B.2), `feature/ui-layout` (2B.3), `feature/ui-page-alignment` (2B.4), `feature/ui-e2e` (2B.5) |
| Syarat setiap sub-fase | Scope jelas; fungsi yang ada tetap berjalan; acceptance criteria tertulis; pemeriksaan yang relevan dijalankan; PROGRESS.md diperbarui; approval gate yang ada tetap berlaku |
| Larangan | Tidak mengubah peran, permission, kontrak API, atau skema database (K-02, K-07) |
| Risiko | Halaman yang ada berubah tampilan; ukuran CSS bertambah; test yang mencari teks atau kelas tertentu perlu diperbarui |

Aturan yang berlaku di semua sub-fase: [UI_DESIGN_SYSTEM](UI_DESIGN_SYSTEM.md) bagian 9 (standar Tailwind).

### 2B.1 — Design tokens

**Tasks**

1. Ganti nilai token warna di blok `@theme` `apps/web/src/styles/global.css` sesuai UI_DESIGN_SYSTEM bagian 3.3 (palet terang saja). Nama token yang ada tetap: `brand`, `brand-strong`, `brand-soft`, `ink`, `ink-soft`, `line`, `surface`, `canvas`, `success`, `danger`.
2. Tambah token semantik: `brand-bright`, `on-brand`, `line-strong`, `accent`, `accent-ink`, `accent-soft`, `danger-strong`, `chart-1` sampai `chart-7`.
3. Tipografi: `--font-sans` (Inter), `--font-display` (Montserrat), `--text-body`, `--text-small`; `@font-face` untuk file `woff2` di `apps/web/public/fonts` (V-09).
4. Sudut dan bayangan: `--radius-control`, `--radius-card`, `--radius-panel`, `--radius-sheet`, `--shadow-panel`, `--shadow-hover`, `--shadow-float`, `--shadow-bar`.
5. Breakpoint: `desktop` tetap 861 px; tambah `wide` 961 px. Lebar isi `--container-page: 80rem`.
6. Utility: `heading-page`, `figure-value`, `grid-cards`, `grid-figures`, `pb-safe`; animasi `--animate-live`, `--animate-slide-in`.
7. Jarak memakai skala bawaan `--spacing`; nilai seperti `4.5` dicek dulu di dokumentasi resmi Tailwind 4 sebelum dipakai.

**Aksesibilitas:** setiap pasangan warna teks yang dipakai dicatat bersama rasio kontrasnya di UI_DESIGN_SYSTEM bagian 3.2, dan rasio itu menjadi syarat review.

**Acceptance criteria:** `pnpm build` lulus; tidak ada warna `#…` di file `.tsx`; tidak ada pemanggilan `fonts.googleapis.com`; semua teks minimal 4,5:1 dan batas kontrol minimal 3:1.

### 2B.2 — Shared UI components

Mengikuti [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md). Prinsip: lengkapi yang ada, jangan buat komponen kembar, dan buat komponen baru hanya yang dipakai di 2B.

| Komponen | Perubahan | Kompatibilitas |
|---|---|---|
| `Button` | Tambah variant `ghost` dan ukuran `sm`; ukuran mengikuti V-08; pakai token `on-brand` dan `radius-control` | Prop yang ada tidak berubah |
| `fields.tsx` | Batas `line-strong`; tambah `TextAreaField` | Prop yang ada tidak berubah |
| `StatusBadge` | Tambah prop `tone` dan `children`; prop `active` tetap didukung | Pemakai lama tidak perlu diubah |
| `PageHeader` | Tambah prop `actions`; judul memakai `heading-page` | Prop yang ada tidak berubah |
| `DataTable` | Tambah `onRowClick` (opsional), pemilih ukuran halaman 10/25/50, nomor halaman | Memakai `pageSize` yang **sudah** didukung `listQuerySchema` (bawaan 25). Kontrak API tidak berubah; bawaan 25 dipertahankan walaupun prototipe 10 |
| `Dialog`, `ConfirmDialog` | Sudut `radius-panel`, bayangan `shadow-panel` | Tidak berubah |
| `Toolbar`, `SearchInput`, `FilterSelect` | Gaya isian mengikuti fields | Tidak berubah |
| `toast` | Gaya prototipe; durasi tetap 5 detik | Tidak berubah |
| `ErrorNotice` | Warna dari token | Tidak berubah |
| `Avatar` (baru) | Inisial atau foto; dipakai di menu akun | - |
| `Panel` (baru) | Kotak bergaris dengan judul opsional | - |
| `EmptyState` (baru) | Dipakai `DataTable` saat kosong | - |
| `LoadingSkeleton` (baru) | Dipakai `DataTable` saat memuat | - |

Keadaan yang distandarkan untuk setiap komponen interaktif: normal, hover, fokus, aktif, nonaktif, sibuk (`busy`), dan galat.

Tidak dibuat di 2B: `DetailDrawer`, `Switch`, `Tabs`, `KanbanBoard`, `StatCard`, dan komponen lain yang baru dibutuhkan fitur (dibuat di fasenya).

**Acceptance criteria wajib 2B.2** (ditetapkan pemilik proyek saat meninjau 2B.1, 22 Desember 2026):

1. V-05 diterapkan: `border-line-strong` pada isian form, pilihan, kotak centang, dan tombol sekunder.
2. V-08 diterapkan untuk ukuran kontrol.
3. Kontras diverifikasi pada keadaan komponen yang sebenarnya: normal, hover, fokus, aktif, nonaktif, dan galat.
4. Fokus papan ketik diverifikasi pada setiap komponen yang diubah.
5. Oranye `accent` (2,87:1) bukan satu-satunya penanda status atau keadaan aktif.
6. Semua komponen yang diubah memenuhi syarat aksesibilitas yang berlaku (WCAG 2.2 AA, NFR-08).
7. Evaluasi token semantik peringatan dan informasi yang memakai keluarga warna yang sudah disetujui (oranye dan biru). Tidak ada palet baru tanpa persetujuan.

Sampai kriteria 1–6 terpenuhi, verifikasi aksesibilitas Phase 2B **tidak** boleh disebut lulus seluruhnya.

**Keadaan 2B.2 (22 Desember 2026, branch `feature/ui-components`, menunggu tinjauan):**

| Kriteria | Keadaan | Bukti |
|---|---|---|
| 1. V-05 | Diterapkan pada isian, pilihan, pencarian, filter, dan tombol sekunder. Kotak centang tetap bawaan browser (lihat UI_DESIGN_SYSTEM 10.5) | Test kelas; browser: batas `rgb(125, 135, 155)`; 3,61:1 dan 3,37:1 |
| 2. V-08 | Diterapkan | Browser: tombol 40 px dan isian 42 px di 1280 px; 44 px di 768 dan 375 px |
| 3. Kontras keadaan | 34 pasangan lulus | UI_DESIGN_SYSTEM 10.5 |
| 4. Fokus papan ketik | Diperiksa pada skenario yang diuji: urutan Tab logis, cincin fokus terlihat, dialog dibuka dengan Enter dan ditutup dengan Esc atau Batal, fokus kembali ke tombol pembuka atau ke `main` bila tombol hilang (diperbaiki di 2B.2), Tab tidak mencapai halaman di belakang dialog | Browser dan 2 test |
| 5. Oranye bukan penanda tunggal | Terpenuhi untuk komponen 2B.2 | UI_DESIGN_SYSTEM 10.5 |
| 6. Syarat aksesibilitas komponen | Terpenuhi sejauh yang bisa diperiksa dengan test dan browser lokal; batas kotak centang bawaan browser belum diukur, axe di Phase R | - |
| 7. Token peringatan dan informasi | Dievaluasi; tidak ada token baru | UI_DESIGN_SYSTEM 10.4 |

Ditunda dari rencana 2B.2 (disetujui): `onRowClick` (Phase 3), `TextAreaField` (form pertama yang membutuhkannya), dan pemilih ukuran halaman di halaman (2B.4). Rinciannya di COMPONENT_INVENTORY bagian 5. Untuk 2B.5 dicatat: verifikasi batas kotak centang bawaan browser dan pengujian aksesibilitas yang lebih luas.

**Perubahan batas tunggu test (disetujui bersyarat, diverifikasi 22 Desember 2026)**

- **Perubahan:** `apps/web/test/setup.ts` menambah `configure({ asyncUtilTimeout: 3000 })` dari Testing Library. Hanya batas tunggu `findBy*` dan `waitFor` yang naik dari 1 menjadi 3 detik. Tidak ada assertion yang diubah, tidak ada test yang dilewati, dan tidak ada jeda buatan.
- **Test yang terdampak:** "Pengguna › mengubah peran beserta versinya, tanpa mengirim email" dan "Kategori & Pilihan › menyimpan filter dan halaman di URL", masing-masing test pertama di filenya.
- **Bukti kegagalan:** sesudah dua file test komponen ditambahkan, kedua test gagal satu kali di dalam `pnpm check`, lalu 1 dari 3 dan 1 dari 4 run `vitest` web. Saat gagal, halaman masih menampilkan "Memuat data…" ketika batas 1 detik habis.
- **Verifikasi**, durasi kedua test dalam ms:

| Kondisi | Batas | Run | Gagal | Durasi kedua test |
|---|---|---|---|---|
| Paralel (konfigurasi bawaan) | 1 detik | 8 | 0 | 614–786 |
| Serial (`--no-file-parallelism`) | 1 detik | 8 | 0 | 536–717 |
| Paralel, bersamaan dengan test API (seperti `pnpm -r test` di `pnpm check`) | 1 detik | 6 | 0 | 1.103–1.541 |
| Bersamaan dengan test API | 3 detik | 6 | 0 | - |
| Paralel | 3 detik | 10 | 0 | 744–1.266 |
| Serial | 3 detik | 4 | 0 | 600–824 |
| Serial, komponen lama dari `development` | 3 detik | 5 | 0 | 591–720 |
| Serial, komponen 2B.2 | 3 detik | 5 | 0 | 615–755 |

- **Isolasi dan kebocoran:** setiap test memakai QueryClient, router, dan `fetch` palsu sendiri; `cleanup()` dan `vi.unstubAllGlobals()` berjalan sesudah setiap test. Tidak ada galat yang tak tertangani, peringatan `act()`, atau proses yang menggantung di log mana pun.
- **Tidak ada regresi tersembunyi:** dengan berkas test yang sama, durasi dengan komponen lama dan komponen 2B.2 hampir sama.
- **Alasan 3 detik:** di bawah beban seperti `pnpm check`, durasi kedua test hampir dua kali lipat, sehingga waktu tunggu di dalamnya mendekati batas 1 detik. 3 detik memberi ruang sekitar dua kali durasi tertinggi yang terukur, tanpa membuat test yang benar-benar gagal menunggu lama.
- **Ketidakpastian:** kegagalan tidak dapat direproduksi lagi dalam 22 run dengan batas 1 detik (8 paralel, 8 serial, 6 bersamaan dengan test API). Beban CPU, dari file test paralel dan test API yang berjalan bersamaan, adalah **dugaan terkuat yang didukung data durasi, tetapi belum terbukti** sebagai akar masalah.

### 2B.3 — Application layout

| Bagian | Perubahan dari `AppLayout` sekarang |
|---|---|
| Menu samping | Lebar 240 px; merek **berbentuk teks**: "CORe ISEC" biru tua dan "CONSULTING" oranye, tanpa logo (K-15); item 42 px dengan ikon 18 px; item aktif berlatar `brand-soft` dan teks `brand` |
| Header atas (baru) | Menu akun dengan avatar dan nama (dari `/me`); isi menu: Keluar. Prototipe juga menampilkan nama peran, tetapi `/me` sekarang hanya mengirim `id`, `name`, dan `permissions`. Menambah peran ke `/me` berarti mengubah kontrak API, jadi ditunda dan butuh izin. "Profil saya" ditambahkan saat halaman profil ada; lonceng di Phase 5; sakelar Bersedia di Phase 3 |
| Isi halaman | Padding mengikuti prototipe; lebar maksimum 1280 px (V-10). Latar halaman (putih seperti prototipe atau `canvas` abu muda seperti sekarang) diputuskan di 2B.3 berdasarkan perbandingan visual dengan prototipe |
| Favicon | Diganti dari hijau sementara ke warna merek, tanpa logo (K-15) |
| Navigasi HP (860 px ke bawah) | Bilah bawah tetap; empat item pertama ditambah tombol **Lainnya** yang membuka daftar menu dalam bottom sheet bila item lebih dari empat; merek teks singkat di header |
| Menu per izin | Tetap dari `navigation.ts` dan `useCan`; tidak ada perubahan izin |
| Aksesibilitas | Tautan "Langsung ke isi" tetap; menu akun bisa dibuka dengan papan ketik dan ditutup dengan Esc; `aria-current` pada item aktif |

Batas berkas 500 baris: bila `AppLayout.tsx` membesar, `AccountMenu` dan navigasi HP dipisah ke file sendiri di `app/`.

**Keadaan 2B.3 (22 Desember 2026, branch `feature/ui-layout`, menunggu tinjauan):**

| Bagian | Keadaan | Bukti |
|---|---|---|
| Menu samping | Selesai: 240 px, merek teks, item 42 px, ikon 18 px, aktif `brand-soft` dengan huruf tebal dan `aria-current`, bergulir sendiri bila layar pendek, label panjang dibungkus | Browser 1280 px dan layar setinggi 420 px; test |
| Header dan menu akun | Selesai: avatar dan nama dari `/me`; isi Keluar; Enter, Esc, klik di luar, dan Tab ke luar diuji. Peran tidak ditampilkan (`/me` belum mengirimnya) | Browser dan 3 test |
| Isi dan V-10 | Selesai: `max-w-page` 1280 px. Isi tepat 1280 px di 1600 dan 1920 px; 1200 px di 1440 px | Browser |
| Latar halaman | **Diputuskan: pilihan B**, kanvas abu muda `canvas` dengan permukaan putih (disetujui pemilik proyek; UI_DESIGN_SYSTEM 11.3) | Tangkapan layar lokal |
| Favicon | Diganti: kotak `brand`, huruf C putih, dan titik `accent`. Tanpa logo, metadata, atau permintaan luar. `theme-color` tetap `#0b3f9a` | Berkas `public/favicon.svg` |
| Navigasi HP | Selesai: bilah bawah 56 px, menu akun 44 × 44 px, isi tidak tertutup bilah, dialog tidak tertutup bilah. Lainnya hanya diuji dengan test (lihat COMPONENT_INVENTORY bagian 6) | Browser 375, 768, dan 860 px; 4 test |
| Menu per izin | Tidak berubah: `navigation.ts` dan `useCan`, kini lewat `useNavigation()`. Konsultan mendapat "Tidak punya akses" di alamat langsung, dan API menjawab 403 | Browser dan test |

**Verifikasi wajib di 2B.5** (ditetapkan pemilik proyek):

1. Menu Lainnya di browser, memakai fixture navigasi sintetis dengan lebih dari empat menu yang diizinkan. Tidak dengan menambah peran atau izin.
2. Navigasi papan ketik dan pengembalian fokus pada menu Lainnya.
3. Urutan Tab navigasi HP.
4. Fokus cadangan `Dialog` bila tombol pembuka baru hilang setelah daftar dimuat ulang secara asinkron.
5. Kontras kotak centang bawaan browser.
6. Pengujian aksesibilitas yang lebih luas. Kepatuhan WCAG penuh belum diklaim.

**Verifikasi jaringan build produksi lokal (22 Desember 2026).** Build `vite build` disajikan Worker lokal (`wrangler dev`, D1 lokal, data contoh). Skenarionya: masuk, muat ulang `/app`, pindah menu Pengguna → Kategori → Status → Beranda → Pengguna, buka dan tutup menu akun, diam 65 detik, lalu Keluar.

| Mode | `GET /api/v1/me` saat masuk dan muat ulang | Setiap daftar dan status | Mutasi (`POST /auth/local`, `POST /auth/logout`) | Selama diam 65 detik |
|---|---|---|---|---|
| Pengembangan (Vite), sesudah 2B.3 | 2 dan 2 | 2 | 1 dan 1 | Tidak ada |
| Build produksi lokal, sebelum 2B.3 | 1 dan 1 | 1 | 1 dan 1 | Tidak ada |
| Build produksi lokal, sesudah 2B.3 | 1 dan 1 | 1 | 1 dan 1 | Tidak ada |

- **Permintaan ganda hanya di mode pengembangan**, dan hanya untuk `GET`. Pemicunya pada kedua salinan sama, yaitu langganan TanStack Query dari jalur render React khusus pengembangan (`runWithFiberInDEV`). Ini cocok dengan perilaku `StrictMode` di mode pengembangan, tetapi **belum dibuktikan** sebagai satu-satunya penyebab. `StrictMode` tidak diubah.
- **Tidak ada permintaan tambahan dari menu:** kembali ke Pengguna memakai data tersimpan (`staleTime` 30 detik), membuka menu akun tidak meminta apa pun, dan tidak ada polling (`refetchInterval` tidak dipakai).
- Mutasi tidak pernah ganda di mode mana pun.
- Build sebelum 2B.3 mengirim satu `GET /api/v1/me` tambahan setelah Keluar; build sesudahnya tidak. Ini permintaan baca yang bergantung pada waktu, bukan mutasi, dan tidak ditambahkan oleh 2B.3.

### 2B.3A — Susunan komponen Atomic Design

Disetujui pemilik proyek pada 22 Desember 2026, sesudah 2B.3 digabung; hasilnya disetujui 23 Desember 2026. Branch `feature/ui-component-structure`.

- **Isi:** komponen bersama dipindah ke family `atoms`, `molecules`, `organisms`, dan `templates`; alias `@/`; aturan arah impor di dependency-cruiser beserta test pembuktiannya; test dipindah ke samping komponennya. Rincian di [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md) bagian 7 dan [ADR-0013](../01-architecture/adr/ADR-0013-frontend-atomic-design-families.md).
- **Tidak berubah:** tampilan, token, breakpoint, kelas Tailwind (CSS hasil build sama persis byte demi byte), prop, perilaku keyboard dan fokus, izin, API, dan dependency.
- **Bukti:** 33 skenario sidik tampilan di 1280, 861, 860, 768, dan 375 px sama sebelum dan sesudah, kecuali jam "Login terakhir" di halaman Pengguna, yang memang berubah setiap kali masuk. Urutan permintaan jaringan di build produksi lokal sama persis (9 permintaan, masing-masing sekali).
- **Belum termasuk:** penataan folder `features/` (2B.4A).

### 2B.4 — Penyelarasan halaman yang ada

Halaman acuan: **Pengguna** (`features/users`) dan **Kategori & Pilihan** (`features/master-data`). Beranda dan Status hanya mengikuti token dan tata letak.

| Yang berubah | Yang tidak boleh berubah |
|---|---|
| Kelas Tailwind dan komponen bersama yang dipakai | Logika bisnis dan aturan validasi |
| Susunan judul, toolbar, tabel, dan dialog mengikuti pola prototipe | Kontrak API dan skema `packages/contracts` |
| Chip status memakai `tone` | Login, sesi, dan cookie |
| Tabel menumpuk di HP sesuai V-06 | Izin, peran, `RequirePermission`, dan isi menu per peran |
| | Database, migration, dan seed |
| | Fungsi yang ada: cari, filter, halaman, tambah, ubah, nonaktifkan |

Bukti: tangkapan layar sebelum dan sesudah di 375 px dan 1280 px, untuk akun Super Admin (berhak) dan Konsultan (tidak berhak), dilampirkan di Pull Request.

**Keadaan 2B.4A (disetujui 23 Desember 2026, branch `feature/ui-existing-pages`):**

| Bagian | Sesudah 2B.4A |
|---|---|
| Judul | Tombol Tambah pindah ke kanan judul (`PageHeader` `actions`) dengan ikon plus, seperti prototipe |
| Cari dan filter | Kotak cari di depan, lalu pilihan filter, seperti baris `.bar` prototipe |
| Tabel Pengguna | Avatar, nama, dan email dalam satu kolom; peran sebagai chip netral; "Belum ada peran" bila kosong |
| Tindakan per baris | Tombol kecil bergaris (`Button` `secondary` `sm`, seperti `.mini` prototipe); 44 px di HP sesuai V-08 |
| Halaman | Pilihan 10, 25, atau 50 baris di kedua halaman, disimpan di URL; halaman di luar jangkauan pindah ke halaman terakhir |
| Form | Form pilihan menyebut kelompoknya ("Kelompok: Expertise.") |
| Memuat, kosong, gagal, berhasil | Tetap dari `DataTable`, `ErrorNotice`, dan toast; tidak berubah |

Rincian komponen di [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md) bagian 8.

### 2B.4B — Landing page publik (23 Desember 2026, branch `feature/ui-public-landing`, menunggu tinjauan)

- **Acuan visual:** landing page yang diekstrak dari prototipe HTML (privat, di luar repository). Ukuran, jarak, warna, breakpoint landing (820 px dan 860 px), dan susunan mengikuti hasil pengukuran di browser.
- **Isi halaman biasa:** bilah atas dengan logo, hero dengan logo di lingkaran, Profil, Kontak, dan footer. Kartu angka, Dampak, Konsultan, daftar kontak, dan Gabung member hanya tampil di mode pratinjau dengan data contoh, sampai data sungguhan dan fiturnya ada (Phase 9, Q-04) dan isinya disetujui.
- **Tetap statis:** entri `index.html` dan `entries/landing.tsx` yang ada, tanpa API, sesi, atau router; CSP tidak diubah.
- Pemetaan, komponen, logo, persetujuan, perbedaan yang disengaja, ukuran, dan hasil perbandingan piksel ada di [COMPONENT_INVENTORY](COMPONENT_INVENTORY.md) bagian 9.

**Menjalankan demo lokal (halaman biasa):**

1. `pnpm install`, lalu `pnpm dev` dari akar repository (web di port 5173, API di 8787). Database lokal dan akun contoh dibuat otomatis bila belum ada; data yang sudah ada tidak dihapus.
2. Landing page: `http://localhost:5173/`. Halaman masuk: `http://localhost:5173/app/masuk`, lalu pilih akun contoh (Alya (Super Admin), atau Farhan (Konsultan) untuk hak terbatas).
3. Hentikan dengan Ctrl+C. `pnpm dev` juga membangun versi produksi web saat mulai, dan Worker melayaninya di `http://localhost:8787/`.

**Menjalankan mode pratinjau lokal (semua bagian prototipe, data contoh):**

1. Terminal pertama, dari akar repository: `pnpm --filter @cic/api dev` (API di 8787; hanya perlu untuk membuka dashboard dari halaman itu).
2. Terminal kedua: `pnpm --filter @cic/web exec vite --mode demo`, lalu buka `http://localhost:5173/`. Halaman diberi penanda "Pratinjau demo".
3. Peta Konsultan memakai berkas berlisensi di `src/features/landing/assets/` (lihat di bawah).

**Pratinjau statis terpisah untuk demo publik (tunnel seperti Ngrok), hanya lokal:** dev server (`pnpm dev`, port 5173) tidak dipakai untuk tunnel karena melayani dashboard, proxy `/api` dan `/auth`, serta berkas sumber. Sebagai gantinya:

1. Salin contoh [vite.config.example.mjs](landing-preview/vite.config.example.mjs) ke `apps/web/.landing-preview/vite.config.mjs`, isi folder keluaran (di luar repository) dan nama host tunnel, lalu buat `apps/web/.landing-preview/.gitignore` berisi `*`. Config lokal (folder diabaikan Git, berisi nama host tunnel; **tidak di-commit**) membangun hanya entri landing dalam mode `demo` ke folder di luar repository, tanpa source map, tanpa proxy, dan hanya menyalin font, logo, dan favicon. Peta berlisensi ikut sebagai aset hasil build.
2. Bangun: `pnpm --filter @cic/web exec vite build --config .landing-preview/vite.config.mjs --mode demo`.
3. Layani: `pnpm --filter @cic/web exec vite preview --config .landing-preview/vite.config.mjs --mode demo` (port 4173, hanya `localhost` dan satu nama host tunnel; header keamanan sama dengan produksi ditambah `noindex` dan `no-store`). Alamat lain dijawab 404.
4. Tunnel dijalankan pemilik proyek sendiri ke port 4173. Hentikan dengan Ctrl+C.

**Peta Indonesia:** pemilik proyek memilih geoBoundaries IDN ADM1. Rilis yang tersedia berlisensi ODbL 1.0 (OpenStreetMap; komersial dan redistribusi boleh, wajib atribusi dan share-alike untuk berkas petanya) dan berisi 34 provinsi batas 2017. Berkas SVG yang dihasilkan dipakai di kedua mode pratinjau dan tidak ikut build produksi. Rincian: [INDONESIA_MAP](indonesia-map/INDONESIA_MAP.md).

### 2B.5 — Verifikasi kualitas

2B.5 punya dua bagian. **Pertama**, pemeriksaan di tabel berikut dijalankan di **setiap** Pull Request 2B.1 sampai 2B.4. **Kedua**, Pull Request tersendiri (`feature/ui-e2e`) yang memasang Playwright dan membuat uji tampilan otomatis untuk hasil 2B.4 (bagian 7).

| Pemeriksaan | Cara | Kapan |
|---|---|---|
| Test otomatis yang ada | `pnpm test` (API dan web) tetap lulus tanpa dilemahkan; test komponen yang berubah diperbarui, test komponen baru ditambah | Setiap Pull Request |
| Tipe | `pnpm typecheck` | Setiap Pull Request |
| Lint dan format | `pnpm lint` (Biome), `pnpm boundaries` | Setiap Pull Request |
| Build produksi | `pnpm build`; ukuran CSS dan JS dicatat sebelum dan sesudah | Setiap Pull Request |
| Regresi fungsi | Daftar periksa manual: masuk dengan akun contoh, cari, filter, pindah halaman, tambah, ubah, nonaktifkan, keluar; Konsultan melihat "Tidak punya akses" | 2B.3 dan 2B.4 |
| Responsif | Diperiksa di 375, 768, 1024, dan 1280 px: tanpa gulir mendatar, menu bawah di HP, bottom sheet Lainnya | 2B.3 dan 2B.4 |
| Aksesibilitas | Papan ketik saja; fokus terlihat; pembaca layar membaca label dan status; kontras sesuai UI_DESIGN_SYSTEM bagian 3.2; `prefers-reduced-motion` | Setiap Pull Request |
| Konsistensi visual | Tangkapan layar berdampingan dengan prototipe asli (diperiksa privat, tidak diunggah) atau salinan bersih bila sudah disetujui | 2B.4 |
| Uji tampilan otomatis | Playwright (bagian 7) | Pull Request 2B.5 |
| Tabel di HP | Semua kolom dan tindakan baris tetap ada saat tabel menumpuk | 2B.2 dan 2B.4 |

Seluruhnya dirangkum dengan `pnpm check`, yang wajib lulus sebelum push.

**2B.5 dibagi empat (keputusan pemilik proyek, 23 Desember 2026):**

| Sub-fase | Isi | Status |
|---|---|---|
| 2B.5A | Logo resmi di dashboard dan halaman masuk; verifikasi menu Lainnya, fokus dialog, kotak centang, aksesibilitas, dan responsif; perbaikan cacat yang ditemukan | Selesai di branch `feature/ui-quality-branding`, menunggu tinjauan |
| 2B.5B | Dasar uji E2E Playwright (bagian 7) | Ditunda (keputusan pemilik proyek 23 Desember 2026) |
| 2B.5C | Uji tampilan otomatis yang deterministik: jam tetap, data sintetis stabil, fixture izin sintetis untuk Lainnya | Ditunda |
| 2B.5D | Pemeriksaan minimal kesiapan rilis | Disederhanakan; belum dimulai |

Sesudah 2B.5A, prioritasnya persiapan Cloudflare Workers, Static Assets, D1, Google OAuth, dan deploy development pertama; lalu sisa Phase 2 dan Phase 3. Test otomatis ditambah bertahap bersama fitur. Semua test, batas arsitektur, pemeriksaan keamanan, Git hooks, dan gerbang CI yang ada tetap berlaku.

**Hasil 2B.5A:**

- **Merek:** `Brand` (atom yang sama dengan landing) punya varian `full` (logo 38 px dengan nama, prototipe `.brand`) dan `mark` (logo 32 px saja, prototipe `.mbrand`); `collapse` menyembunyikan nama di 860 px ke bawah untuk landing. `full` dipakai menu samping dashboard dan halaman masuk, `mark` di header dashboard HP. Merek teks lama (`md`, `compact`) dihapus karena tidak dipakai lagi. Logo memakai berkas WebP 128 px yang sama dengan landing, persegi, tidak diregangkan.
- **Cacat yang diperbaiki:**
  1. `Dialog`: bila tombol pembuka masih ada tetapi dinonaktifkan atau tersembunyi, fokus jatuh ke `body`. Sekarang hasil `focus()` diperiksa, lalu fokus pindah ke isi utama.
  2. `Dialog` sebagai lembar bawah di HP tidak menyisakan area aman bawah (garis beranda iPhone); baris terakhir menu Lainnya berada di area itu. Jarak bawah sekarang 20 px ditambah area aman.
  3. Tombol Lainnya menandai menu aktif di dalamnya hanya secara visual. Sekarang tombol itu punya keterangan "Halaman saat ini: …" (`aria-describedby`, teks tersembunyi di luar tombol) hanya bila halaman aktif ada di dalam Lainnya. Nama tombol tetap "Lainnya"; `aria-current` tetap hanya pada link aktif di dalam lembar.
  4. `CheckboxGroup`: pesan galat ("Pilih minimal satu peran.") tidak terhubung ke kotak centang, jadi pembaca layar tidak membacakannya saat fokus pindah ke kotak pertama. Sekarang setiap kotak memakai `aria-describedby` dan `aria-invalid`.
- **Diverifikasi tanpa perubahan:** fokus kembali ke pembuka sesudah Esc, Batal, dan simpan yang berhasil; tombol yang berganti label sesudah Nonaktifkan tetap menerima fokus; baris yang hilang dari daftar terfilter membuat fokus pindah ke isi utama; menu akun; menu Lainnya (tiga, empat, lima, enam, dan delapan menu sintetis; menu aktif di dalam Lainnya; Enter, Tab, Esc; label panjang); tanpa gulir mendatar dan tanpa target kecil di 9 lebar layar.
- **Kotak centang (Chrome, latar putih):** tepi kosong #767676 4,54:1; isi tercentang #0B3F9A 9,58:1 dengan centang putih; cincin fokus #0A78E8 2 px 4,32:1; target sentuh baris 44 px; Spasi mencentang. Kotak nonaktif 1,53:1 (dikecualikan WCAG 1.4.11; belum ada di aplikasi).
- **Halaman uji lokal:** menu Lainnya diuji di browser lewat halaman uji dengan menu sintetis di `.local-ui-harness/` di akar worktree. Folder itu diabaikan Git dan berada di luar `apps/` dan `packages/`, jadi tidak ikut build, test, Biome, atau depcruise, dan tidak memakai peran atau izin. Jumlah modul depcruise lokal dapat lebih satu dari CI bila config lokal pratinjau landing (`apps/web/.landing-preview/`, 2B.4B) ada; aturannya sama.
- **Batas verifikasi:** diperiksa di Chrome headless lokal dengan papan ketik tersimulasi, pohon aksesibilitas Chrome, dan pengukuran piksel. Belum mencakup kepatuhan WCAG penuh, pembaca layar sungguhan (NVDA, VoiceOver, TalkBack), perangkat HP sungguhan, Safari, Firefox, atau zoom browser 200–400%. Area aman diuji dengan emulasi Chrome. Ini bukan klaim kepatuhan WCAG penuh.
- **Keterbatasan yang diketahui:** di 320 px dengan lima kolom bilah bawah, label menu panjang dipotong dengan elipsis (sesuai rancangan 2B.3; menu sekarang pendek); nama yang dibacakan tetap utuh karena teksnya lengkap di DOM. Bilah bawah tidak dirancang ulang di fase ini. Tab dari link terakhir lembar Lainnya berpindah ke kontrol browser sebelum kembali ke awal (perilaku `<dialog>` bawaan).

**Batasan awal Playwright (disetujui sebagai devDependency, pemasangannya ditunda):** Chromium lebih dulu, WebKit sesudah Chromium stabil, Firefox ditunda; viewport 1280 px dan 375 px; browser dan artefak sementara di drive D; satu worker untuk eksekusi lokal; database uji terpisah; fixture sintetis yang deterministik; tanpa kredensial atau database production; integrasi CI dievaluasi terpisah; baseline uji tampilan menjadi cakupan 2B.5C.

**Syarat uji tampilan otomatis (dari 2B.3A):** pakai waktu yang tetap dan data sintetis yang stabil. Di 2B.3A, perbandingan sidik tampilan halaman Pengguna berbeda hanya karena jam "Login terakhir" berubah setiap kali masuk. Uji tampilan harus membekukan jam (atau memakai data dengan waktu tetap) dan memakai fixture yang sama setiap kali dijalankan, supaya perbedaan yang muncul selalu berarti perubahan tampilan.

## 5. Phase 3 — Consultant Management sebagai irisan pertama

Phase 3 tetap sesuai roadmap; bagian ini hanya menambahkan acuan tampilan. **Phase 3 belum dimulai** dan menunggu persetujuan tertulis serta jawaban Q-13.

| Layar prototipe | Komponen | API (usulan di REQUIREMENTS_TRACEABILITY bagian 2) | Catatan |
|---|---|---|---|
| C-03 Database Konsultan | `PageHeader`, `Toolbar`, `DataTable` | `GET /consultants` | Filter dan urutan di server dengan index; 10/25/50 per halaman |
| C-04 Detail konsultan | `DetailDrawer`, `Avatar`, `DescriptionList` | `GET /consultants/{id}` | WA dan email hanya untuk yang berhak |
| Konsultan baru dan ubah | `Dialog`, fields | `POST /consultants`, `PATCH /consultants/{id}` | Membuat akun dan profil dalam satu `db.batch()` |
| C-05 Impor | `ImportWizard` | `POST /consultants/imports` | Excel dibaca di browser; library perlu persetujuan |
| Ekspor | Tombol di `PageHeader` | `GET /consultants/export` | CSV sesuai filter; tercatat di audit |
| K-02 Sakelar Bersedia | `Switch` di header | `PUT /me/consultant-profile/availability` | Hanya konsultan |
| K-07 Profil Saya, foto | `Avatar`, unggah | `PUT /me/photo` | Penyimpanan foto menunggu Phase 5; sementara memakai adapter uji sesuai roadmap |
| C-06 Galeri foto | - | - | Post (Phase 11) |

## 6. Kriteria terima per layar

### 6.1 Kriteria umum (setiap layar)

| Aspek | Kriteria |
|---|---|
| Kesesuaian visual | Susunan, warna, huruf, jarak, dan sudut sesuai prototipe di 375 px dan 1280 px. Perbedaan hanya yang tercatat di V-01–V-10 |
| Fungsi | Semua tombol dan form di prototipe untuk layar itu berjalan, kecuali yang berstatus PROTOTYPE_ONLY atau BLOCKED |
| Data | Semua angka dan daftar berasal dari API; tidak ada data tertanam |
| Database | Penulisan terkait dalam satu `db.batch()`; `UPDATE` memakai penjaga versi |
| Otorisasi | Menu dan tombol mengikuti izin; server menolak akses langsung (403 atau 404); tes peran salah dan data orang lain |
| Responsif | Tidak ada gulir mendatar di 375 px kecuali kanban dan grid jadwal; menu bawah di 860 px ke bawah |
| Aksesibilitas | Bisa dipakai dengan papan ketik; fokus terlihat; label lengkap; kontras sesuai; tanpa animasi bila `prefers-reduced-motion` |
| Galat | Pesan berbahasa Indonesia dengan tombol Coba lagi; galat isian di samping isian |
| Memuat dan kosong | Skeleton atau "Memuat…"; pesan kosong dengan ajakan tindakan |
| Kinerja | Satu sampai tiga request saat halaman dibuka; daftar dengan `LIMIT`; CPU Worker di bawah target NFR-02 |

### 6.2 Kriteria khusus

| Layar | Kriteria tambahan |
|---|---|
| C-01 Beranda Pusat | Angka dari ringkasan yang dihitung di server; di bawah 2.000 rows read per pembukaan (Phase 11) |
| C-03 Database Konsultan | Filter gabungan benar; urutan stabil; konsultan tidak bisa membuka daftar |
| C-07 Progres Verifikasi | Kolom dari `workflow_stages`; pemeriksa bukan pengirim; ketua menyetujui sebelum QA (G-05) |
| C-11 Ruang Proyek | Bukan anggota mendapat 404; tab Penghasilan hanya menampilkan bagian sendiri untuk anggota |
| C-13 Detail klien | Kelompok data yang tidak didelegasikan tidak dikirim server, bukan sekadar disembunyikan |
| C-15 CRM | Papan dan portal menunjukkan tahap yang sama (ADR-0008) |
| C-17 Jadwal | Dua pemesanan bersamaan untuk slot sama menghasilkan satu sesi |
| C-23 Rapat | Link tidak ada di response untuk yang bukan peserta |
| M-03 Hasil | Hanya hasil dengan `published_at` terisi dan `withdrawn_at` kosong |
| P-01 Landing | Tanpa WA dan email konsultan; response publik bisa di-cache tanpa data pribadi |

## 7. Playwright (disetujui sebagai devDependency untuk Phase 2B, belum dipasang)

Syarat dari pemilik proyek sebelum pemasangan di 2B.5:

1. Verifikasi versi resmi yang tersedia di npm dan catatan rilis resminya.
2. Verifikasi kompatibilitas dengan Node 24, pnpm 12, Vitest 5, dan CI yang ada.
3. Pakai versi stabil yang kompatibel, ditulis tetap (tanpa `^`).
4. Chromium saja pada tahap awal, dengan viewport desktop dan HP.
5. Hanya data uji sintetis dari seed lokal; tanpa data pribadi atau kredensial production.
6. Snapshot diperiksa agar tidak memuat data sensitif sebelum di-commit.
7. Dipasang di branch 2B.5, bukan di branch dokumentasi Phase 2A.


| Aspek | Penjelasan |
|---|---|
| Paket dan versi | `@playwright/test` 1.66.0, sesuai [TOOLS_AND_DEPENDENCIES](../05-development/TOOLS_AND_DEPENDENCIES.md) (diverifikasi 22 Desember 2026). Versi diperiksa ulang di npm saat pemasangan. Dipasang sebagai **devDependency** `apps/web` dengan versi tetap; tidak ada dependency production |
| Kesesuaian dengan alat yang ada | Berjalan terpisah dari Vitest. Vitest hanya membaca `src/**/*.test.{ts,tsx}` (`apps/web/vitest.config.ts`), jadi test Playwright di `apps/web/e2e/*.spec.ts` tidak bentrok. Biome dan TypeScript ikut memeriksa folder `e2e`. `@axe-core/playwright` tetap dijadwalkan Phase R, kecuali disetujui lebih awal |
| Pengembangan lokal | Satu kali: `pnpm --filter @cic/web exec playwright install chromium`. Test menjalankan aplikasi lewat `webServer` di `playwright.config.ts` memakai `pnpm dev` yang sudah ada (web, API, dan D1 lokal dengan seed), lalu masuk dengan akun contoh lokal. Skrip baru yang diusulkan: `pnpm test:e2e` dan `pnpm test:e2e:update` |
| Integrasi CI | **Butuh persetujuan terpisah**, karena `.github/` termasuk area yang ditunda (K-17). Usulannya: job baru "E2E dan tampilan" di `.github/workflows/ci.yml`: `pnpm install --frozen-lockfile`, `playwright install --with-deps chromium`, lalu `pnpm test:e2e`. Laporan HTML diunggah sebagai artifact bila gagal. Awalnya tidak wajib untuk merge; diwajibkan setelah stabil dua pekan |
| Kebutuhan browser | Hanya Chromium pada tahap awal. Browser diunduh terpisah dari npm, tidak masuk repository. Di CI, unduhan disimpan di cache Actions agar tidak diunduh setiap kali. Ukuran unduhan perlu dicatat saat pemasangan |
| Penyimpanan snapshot | PNG di `apps/web/e2e/__screenshots__/`, di-commit ke repository. Playwright memberi akhiran per platform (misalnya `-chromium-linux`), dan font berbeda antarsistem operasi, jadi gambar acuan dibuat di Linux, sama dengan CI. Pembaruan acuan hanya lewat Pull Request yang menjelaskan perubahan tampilannya. Snapshot hanya berisi data seed fiktif |
| Biaya | GitHub Actions dengan runner standar gratis untuk repository publik. Perkiraan tambahan waktu CI beberapa menit per Pull Request untuk 12 snapshot; angka pastinya diukur setelah dipasang. Ukuran repository bertambah sekitar puluhan sampai ratusan KB per set snapshot |
| Cakupan awal | Lihat tabel di bawah |

**Cakupan awal** (Chromium; viewport HP 375 × 812 dan desktop 1280 × 800):

| No | Skenario | Jenis |
|---|---|---|
| 1 | Halaman masuk dengan akun contoh | Fungsi dan tampilan |
| 2 | Super Admin membuka Pengguna: daftar, cari, pindah halaman | Fungsi dan tampilan |
| 3 | Super Admin membuka dialog Tambah pengguna, lalu menutupnya dengan Esc | Fungsi dan tampilan |
| 4 | Super Admin membuka Kategori & Pilihan dan memfilter | Fungsi dan tampilan |
| 5 | Konsultan membuka alamat Pengguna langsung dan melihat "Tidak punya akses" | Fungsi |
| 6 | Navigasi HP: bilah bawah dan bottom sheet Lainnya | Tampilan HP |

Stabilitas snapshot: tanggal dan waktu di halaman dikunci, animasi dimatikan, dan data hanya dari seed lokal.

## 8. Keputusan

| No | Keputusan | Keadaan |
|---|---|---|
| 1 | V-01 sampai V-10, V-04 pilihan b | Disetujui (K-11) |
| 2 | Logo di repository publik | Belum diizinkan; merek teks (K-15) |
| 3 | Rencana 2B.1 sampai 2B.5 | Disetujui (K-12) |
| 4 | Koreksi CLAUDE.md | Disetujui dan diterapkan (K-13) |
| 5 | Salinan prototipe bersih | Boleh dibuat lokal; commit menunggu tinjauan (K-16) |
| 6 | Perlindungan Git | `.gitignore` dipasang; lapis lain ditunda (K-17) |
| 7 | Commit dan Pull Request dokumen 2A | Diizinkan |
| 8 | Phase 2A dan 2B di roadmap | Disetujui dan dicatat (K-14) |
| 9 | Playwright | Disetujui sebagai devDependency, dipasang di 2B.5 (K-10) |
| 10 | Q-28 sampai Q-32 | Tetap terbuka; rekomendasi proposed (K-18) |
| 11 | File spesifikasi asli | **Belum tersedia**; pemeriksaan terarah tertunda |
| 12 | Job e2e di CI | Butuh persetujuan terpisah (area `.github/`) |
| 13 | Mulai Phase 3 | Setelah 2B selesai dan disetujui |
