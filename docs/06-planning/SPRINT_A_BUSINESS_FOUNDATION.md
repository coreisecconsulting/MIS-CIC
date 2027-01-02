# Sprint A — Business Foundation

**Status:** arah disetujui pemilik proyek pada 2 Januari 2027. PR #254 (T1) sudah digabung. A1a dan A1b dikerjakan bersama di PR #264. Analisis asalnya ada di PR #258 (`FEEDBACK_IMPACT_2027_01_02.md`).

**Keputusan yang dipegang:** Member menjadi satu-satunya daftar di layar. Tabel `clients`, data, dan relasinya tetap. Satu Member boleh mengikuti beberapa layanan, masing-masing dengan pipeline sendiri. T3 dan turunannya menunggu sprint ini. Tidak ada izin baru.

## 1. Urutan

| Tugas | Hasil bagi pengguna | Migration | Ukuran | Level | Bergantung pada |
|---|---|---|---|---|---|
| **A1a** Master layanan | Super Admin mengatur layanan di satu layar; formulir dan daftar pengajuan membacanya | `0018` | M | 3 | #254 |
| **A1b** Landing membaca master | Layanan di halaman depan berasal dari daftar yang sama | – | S | 3 | A1a |
| **A2** Mesin pipeline | Belum terlihat; semua klien dan member punya kasus | `0019` | L | 3 | A1a |
| **A3** Antrean Follow-up | Member baru tampil di antrean dan tahapnya bisa dipindah | – | M | 3 | A2 |
| **A4** Daftar Member tunggal | Satu menu Member; alamat lama `/app/klien` tetap terbuka | – | L | 3 | A2 |
| **A5** Papan per layanan | CRM memilih pipeline; Super Admin mengatur tahapnya | – | M | 3 | A2; isi tahap menunggu Q-81 |

- S, M, dan L memakai ukuran di analisis PR #258, di luar CI dan tinjauan.
- A1b menggantikan A6 di analisis itu dan digabung ke PR yang sama dengan A1a, supaya sumbernya tidak sempat ganda.
- A3 dan A4 bisa paralel, selama tugas yang kedua menyesuaikan navigasi.
- Di `development` dan semua branch, migration terakhir adalah `0017`. T3 mengambil nomor sesudah `0019`.

## 2. A1 — Master layanan

Keadaan sekarang: nama layanan ada di tiga tempat, yaitu tabel `programs` (3 layanan), `content.ts` landing (8 layanan), dan `programLabels` di layar pengajuan. Kuncinya juga dikunci di kontrak. Sesudah A1, hanya `programs` yang tersisa.

### Migration `0018_service_master.sql`

| Perubahan pada `programs` | Ketentuan |
|---|---|
| `summary` | Boleh kosong, paling banyak 300 huruf. Deskripsi resmi belum ada |
| `icon_key` | Dari daftar ikon tetap di kontrak, bawaan `briefcase` |
| `is_public` | Tampil di landing, bawaan 0 |
| `created_at`, `updated_at`, `version` | Bawaan 0, 0, dan 1 |
| Trigger | `id` dan `key` tidak berubah; baris tidak bisa dihapus atau ditimpa. Layanan yang tidak dipakai dinonaktifkan |
| Isi | 8 layanan landing ditambahkan dengan nama dan urutan sekarang: `is_public` 1, `is_requestable` 0. Tiga layanan lama tidak diubah |

Hasilnya: **yang tampil hari ini tidak berubah**. Landing tetap 8 dan formulir tetap 3. Penyatuannya (Q-82) cukup lewat layar, tanpa migration. "Pre-Assessment" dan "Pre-Assessment Business Syariah" tetap dua baris, karena belum dipastikan sama.

### API

| Alamat | Izin | Keterangan |
|---|---|---|
| `GET /api/v1/programs` | `master-data.manage` | Semua layanan, termasuk yang nonaktif |
| `POST /api/v1/programs` | `master-data.manage` | Kunci dibuat server dari nama |
| `POST /api/v1/programs/:id/move` | `master-data.manage` | Menukar urutan dengan tetangganya |
| `PATCH /api/v1/programs/:id` | `master-data.manage` | Nama, keterangan, ikon, dan tiga sakelar. Memakai `version`; basi dijawab 409 `STALE_VERSION` |
| `GET /api/v1/consultation-requests/programs` | `consultation-requests.read` | Kunci dan nama untuk saringan, termasuk yang nonaktif supaya pengajuan lama tetap bisa dicari |
| `GET /api/v1/public/landing/services` | Tanpa login | Hanya kunci, nama, keterangan, dan ikon dari layanan aktif yang `is_public` |

- `requestProgramKeySchema` berubah dari tiga pilihan tetap menjadi pola teks. Server tetap memeriksa layanannya ada, aktif, dan bisa diajukan.
- Setiap perubahan dicatat di audit: `program.created`, `program.updated`, dan `program.reordered`.
- Endpoint publik memakai pembatas laju direktori konsultan dengan kunci terpisah. Tanpa simpanan: isinya belasan baris, sama murahnya dengan memeriksa versi simpanan. Tidak ada binding baru.
- Bila endpoint publik gagal, bagian Layanan menampilkan "Daftar layanan belum bisa dimuat", **bukan daftar bawaan**. Daftar bawaan akan menjadi sumber kedua dan bisa memunculkan layanan yang sudah dimatikan. Ini mengubah usulan di analisis.

### Selesai bila

- Nama yang diubah Super Admin langsung terbaca di formulir member, pengajuan miliknya, daftar pengajuan, saringan, dan landing.
- Layanan yang dimatikan hilang dari formulir dan landing, sedangkan pengajuan lamanya tetap menampilkan namanya.
- Peran lain ditolak, dua perubahan bersamaan tidak saling menimpa, dan pengajuan ke layanan yang tidak bisa diajukan ditolak.
- Test kenaikan migration membuktikan 3 layanan dan semua pengajuan lama tidak berubah.

## 3. A2 — Mesin pipeline

### Migration `0019_service_cases.sql`

| Tabel | Isi pokok |
|---|---|
| `pipelines` | `kind`: `general`, `follow_up`, atau `service`. `program_id` wajib hanya untuk `service`, satu pipeline per layanan |
| `pipeline_stages` | Nama, urutan, dan `kind`: `open`, `agreement`, `running`, `completed`, `lost`. Aturan memakai `kind`, bukan nama |
| `service_cases` | Pipeline, tahap, PIC, `closed_at`, `version`, dan **tepat satu** pemilik: `client_id` atau `member_id` |
| `service_case_history` | Perpindahan tahap; hanya ditambah |
| `consultation_requests.case_id` | Kolom baru, boleh kosong |

- **Tepat satu pemilik**, bukan "sedikitnya satu" seperti di analisis. Member pemilik klien sudah tercatat di `clients.member_id`; menyimpannya lagi membuka peluang berbeda.
- Satu kasus aktif per pemilik per pipeline. Beberapa layanan boleh berjalan bersamaan.
- Layanan sebuah kasus dibaca dari pipeline-nya, tidak disimpan dua kali.

### Pengisian dan sinkronisasi

| Pipeline | Isi awal | Sesudahnya |
|---|---|---|
| **Umum** | Satu kasus per klien, dengan salinan seluruh riwayat 11 tahapnya | Trigger pada `client_stage_history` menyalin setiap perpindahan. Tidak bisa dipindah langsung |
| **Follow-up** | Satu kasus per member yang belum punya klien | Trigger pada `members` membuat kasusnya: daftar sendiri, tambah manual, maupun impor. Ditutup saat member itu mendapat data klien |
| **Layanan** | Kosong | Dipakai sesudah tahapnya diisi (Q-81) |

Trigger dipilih daripada tulisan ganda di aplikasi, karena data klien ditulis dari tiga tempat dan data member dari tiga tempat. Selain itu, **Worker lama tetap menjaga isinya** bila rilis harus dimundurkan. Nama tahap Umum ikut berubah saat tahap CRM diganti nama.

Tahap Follow-up sementara: Member baru, Sedang dihubungi, Masuk layanan (`completed`), Tidak lanjut (`lost`). Namanya bisa diubah; menunggu Q-81 dan Q-87.

Pemilik di Follow-up selalu member, dan di pipeline lain selalu klien. Member yang mengikuti layanan pasti sudah punya data klien, karena pengajuan pertamanya membuatnya.

### API

A2 belum punya layar. API-nya membaca pipeline, mencari kasus satu klien atau member, membuka kasus layanan, dan memindahkan tahapnya. Izinnya izin CRM yang sudah ada; kasus Follow-up memakai `members.read`.

### Selesai bila

- Jumlah kasus Umum sama dengan jumlah klien, riwayatnya sama dengan `client_stage_history`, dan tahap setiap klien sama di kedua tempat.
- Jumlah klien, member, riwayat, proyek, delegasi, dan pengajuan sama sebelum dan sesudah migration. `foreign_key_check` bersih.
- Database berisi kasus bisa dicadangkan dan dipulihkan tanpa trigger menggandakan kasus (`rehearse-backup`).
- Semua cabang perpindahan tahap diuji, termasuk akad sebelum pendampingan dan dibuka kembali dari gagal.

## 4. A3 sampai A5

| Tugas | Cakupan | Batas |
|---|---|---|
| **A3** | Antrean Follow-up di CRM, penanda "Belum ada PIC", pindah tahap | Pindah tahap: `clients.crm.manage`. Nama member: `members.read`. Jadwal follow up tetap milik klien |
| **A4** | Satu daftar dari member dan klien, penanda punya akun atau belum, saringan, serta halaman rincian bersama | Setiap kolom dijaga izin asalnya: Marketing tanpa kontak member, QA tanpa member yang belum menjadi klien (Q-83). Yang tampak ganda hanya ditandai |
| **A5** | Pilihan pipeline di papan, kasus baru dari pengajuan, pengaturan tahap dengan `crm-stages.manage` | Pipeline layanan tertutup sampai tahapnya diisi |

**Batas yang perlu diketahui:** delegasi data klien, langkah di portal, dan syarat proyek tetap membaca tahap Umum selama Sprint A. Akad di pipeline sebuah layanan **belum** membuka akses konsultan. Pemindahannya tugas tersendiri, sesudah Q-81 dan Q-55 dijawab.

## 5. Kerja bersama T2

| Hal | Cara |
|---|---|
| Migration | T2 tidak punya migration, jadi tidak bentrok dengan `0018` |
| Berkas bersama | `app.ts`, `composition-root.ts`, `routes.tsx`, `navigation.ts`, `layout.test.tsx`, label audit, `audit.ts`, dan `index.ts` kontrak. Semuanya hanya ditambah |
| Aturan | A1a dimulai dari `development` dengan berkas baru lebih dulu. Berkas bersama diubah di commit terakhir. Yang digabung kedua menyesuaikan diri |

## 6. Yang masih ditanyakan

| ID | Menahan | Sementara ini |
|---|---|---|
| Q-81 Tahap per layanan | Isi A5 | Umum dan Follow-up saja |
| Q-82 Daftar resmi layanan | Tidak menahan A1 | 8 tampil di landing, 3 bisa diajukan |
| Q-83 Marketing dan QA | Akses dua peran di A4 | Izin asal tiap kolom |
| Q-87 PIC dan batas waktu | Tidak ada | Masuk tanpa PIC |
