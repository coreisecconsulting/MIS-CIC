# Desain Modul Konsultan (Phase 3)

**Status:** arah dan sebagian besar keputusan disetujui pemilik proyek 23 Desember 2026 (C2). Bagian yang masih menunggu keputusan ditandai **MENUNGGU**. Belum ada kode atau migration yang dibuat.

**Sumber:** REQUIREMENTS_ANALYSIS (FR-CON-01–06, BR-03, BR-04, BR-06, BR-15), DATA_DICTIONARY, DATABASE_DESIGN, MODULE_BOUNDARIES, AUTHORIZATION_MATRIX, PROTOTYPE_ANALYSIS (C-03–C-06, K-02), prototipe privat (`konsultan()`), OPEN_QUESTIONS, serta kode `identity`, `master-data`, dan data wilayah C1.

## 0. Kebutuhan yang belum bisa dikonfirmasi

File spesifikasi asli tidak ada di repository. Kebutuhan di bawah berasal dari REQUIREMENTS_ANALYSIS atau prototipe, **bukan** dari spesifikasi langsung. Masing-masing tetap terbuka sampai spesifikasi dibandingkan (PROGRESS, "Tertunda dari Phase 2A").

| Hal | Dipakai sementara | Asal |
|---|---|---|
| Profil boleh ada sebelum akun login aktif | Ya, lewat akun yang belum diaktifkan (bagian 3) | Keputusan pemilik; prototipe mengisi nama, email, dan WA di formulir konsultan |
| Kolom wajib profil | Sesuai DATA_DICTIONARY (panggilan, jenis kelamin, kota, asal kelas, angkatan, tanggal bergabung) | DATA_DICTIONARY, prototipe |
| Format kode `CIC-K-0001` | Ya | DATA_DICTIONARY |
| Kolom impor | Bagian 11 | Prototipe hanya 5 kolom (nama, WA, email, provinsi, angkatan) |
| Bidang usaha konsultan wajib atau tidak | Tidak wajib | Keputusan pemilik; spesifikasi belum diperiksa |
| Isi daftar asal kelas, angkatan, expertise, bidang usaha | Tidak dibuat oleh aplikasi; diisi Tim Pusat lewat Kategori & Pilihan | Q-13 |
| Siapa yang melihat kontak dan catatan internal | Bagian 10 | AUTHORIZATION_MATRIX bagian 5 (usulan) dan keputusan pemilik |

## 1. Modul dan kepemilikan

- Modul baru `apps/api/src/modules/consultants` memiliki `consultants`, `consultant_options`, dan `consultant_service_areas` (MODULE_BOUNDARIES). Arah dependency: `consultants -> master-data -> identity`.
- Hanya **membaca** lewat join: `users` (nama, email, WA), `cities` dan `provinces` (C1), `master_options`.
- Penulisan ke `users` dan `user_roles` hanya oleh modul `identity`, lewat fungsi di `identity/public.ts` yang mengembalikan pernyataan untuk `UnitOfWork` yang sama. Dengan begitu profil dan akunnya tersimpan dalam satu `db.batch()`. Perubahan di `identity` termasuk area login dan hak akses, jadi masuk T1 dengan tinjauan.
- Frontend: `apps/web/src/features/consultants`, memakai DataTable, FilterBar, Dialog, FormField, dan pola laci (drawer) yang sudah ada.
- Modul lain (proyek, jadwal, landing) membaca konsultan lewat `consultants/public.ts`, yang selalu menyaring profil terarsip untuk pekerjaan baru.

## 2. Migration `0005_consultants.sql` (nomor dipesan; X1 tanpa migration)

- `consultants`: kolom ERD **kecuali** `photo_file_id` (Phase 5) dan `custom_fields_json` (Post). Keduanya bisa ditambah nanti dengan `ALTER TABLE ADD COLUMN` (nullable dengan FK, atau NOT NULL dengan default), tanpa membangun ulang tabel.
  - `code` UNIQUE, `user_id` NOT NULL UNIQUE (FK users), `gender` CHECK (`male`, `female`), `city_code` FK cities, `class_origin_option_id` dan `cohort_option_id` FK master_options, `joined_on` TEXT `YYYY-MM-DD` dengan CHECK panjang, `is_available` dan `is_hidden_on_landing` CHECK (0, 1), `version`.
  - Index sebagian sesuai DATA_DICTIONARY (`archived_at IS NULL`): tersedia, angkatan, kota.
- `consultant_options` dan `consultant_service_areas` sesuai ERD, dengan `ix_consultant_options_option` dan `ix_service_areas_province`.
- Izin dan pembagiannya ke peran (`role_permissions`), bagian 9.
- Kelompok pilihan baru `class_origin` adalah perubahan kontrak master-data (`optionSetSchema`), bukan perubahan tabel. Isinya tidak dibuat oleh migration.

## 3. Hubungan profil dan akun

**Rekomendasi (MENUNGGU, Q-33):** `user_id` tetap wajib, tetapi akun boleh **belum diaktifkan**.

- Saat profil dibuat (formulir atau impor), modul `identity` membuat baris `users` (realm `internal`, peran Konsultan, `status = disabled`, `disabled_reason = 'belum-diaktifkan'`, `google_sub` kosong) bila email itu belum punya akun. Tidak perlu perubahan skema: status dan alasan nonaktif sudah ada, dan login yang nonaktif sudah ditolak dengan "akun-nonaktif".
- Bila email sudah dimiliki akun internal tanpa profil, profil ditautkan ke akun itu. Email milik akun member ditolak (BR-04). Email yang sudah punya profil ditolak.
- **Satu sumber kebenaran:** nama, email, dan WA hanya di `users`; profil hanya menyimpan data konsultan.
- **Aktivasi:** Super Admin menyalakan akun di Pengguna (izin `users.manage` yang sudah ada). Sebelum aktif, orangnya tidak bisa login, dan Tim Pusat tetap bisa mengelola profilnya. Sesudah aktif, ia memakai profil sendiri (scope `own`).
- **Tautan tidak bisa dilepas:** profil adalah orangnya. Ganti email lewat Pengguna. Penggabungan dua akun tidak didukung.
- **Duplikat dicegah:** `users.email_normalized` unik, `consultants.user_id` unik, dan WA diperiksa aplikasi (tidak ada index unik pada `phone_e164`, dan menambahnya mengubah tabel identity).

Pilihan yang ditolak: `user_id` boleh kosong dengan nama, email, dan WA disalin ke profil (dua sumber kebenaran); `user_id` boleh kosong tanpa kontak (impor kehilangan email dan WA).

## 4. Kode konsultan

`CIC-K-0001` dari `number_sequences` scope `consultant`, dinaikkan dalam batch yang sama dengan insert (DATABASE_DESIGN bagian 5). Batch yang gagal tidak memakai nomor. Tidak bisa diubah dan tidak dipakai ulang.

## 5. Daftar pilihan dan wilayah tugas

| Isian | Kelompok | Label di layar | Wajib |
|---|---|---|---|
| Expertise | `expertise` | "Expertise" (sama dengan Kategori & Pilihan) | Minimal satu |
| Bidang keahlian | `business_sector` | "Bidang keahlian", dengan keterangan "diambil dari daftar Bidang usaha" | Tidak |
| Asal kelas | `class_origin` (baru) | "Asal kelas" | Ya |
| Angkatan | `batch` | "Angkatan" | Ya |
| Wilayah tugas | `provinces` (C1) | "Wilayah tugas" | Minimal satu; formulir mengisi provinsi domisili lebih dulu |

Hanya pilihan aktif yang bisa dipilih; pilihan yang dinonaktifkan tetap terbaca di profil lama. Provinsi domisili selalu diturunkan dari kode kota, tidak disimpan terpisah. Isi daftar tidak dibuat aplikasi.

## 6. Status dan ketersediaan

- Dua status terpisah: aktif atau terarsip (`archived_at`), dan Bersedia atau Tidak bersedia (`is_available`).
- Yang boleh mengubah ketersediaan: Super Admin, Operasional (`consultants.manage` scope `all`), dan konsultan itu sendiri (scope `own`). Setiap perubahan mengisi `availability_confirmed_at` dan dicatat di `audit_logs`.
- Konfirmasi ulang tiap 3 bulan dan otomatis Tidak bersedia setelah 7 hari (FR-CON-03, Post) ditunda; kolomnya sudah ada.

## 7. Arsip

- Mengarsipkan mengisi `archived_at`, tanpa menonaktifkan akun login. Tidak ada penghapusan permanen; rujukan proyek lama dan riwayat audit tetap utuh.
- Profil terarsip: tidak tampil di daftar bawaan (tampil dengan filter "Terarsip"), tidak bisa dipilih untuk penugasan, delegasi, jadwal, atau tim proyek baru (`consultants/public.ts`), tidak ikut ekspor kecuali filter "Terarsip" dipilih.
- Selama terarsip, profil tidak bisa diubah, termasuk ketersediaan; yang bisa hanya **Pulihkan** (`consultants.manage` scope `all`).
- Konsultan yang profilnya terarsip tetap bisa login bila akunnya aktif, melihat profilnya sendiri tanpa bisa mengubahnya, dan tidak mendapat tindakan operasional baru. Pekerjaan berjalan tetap tampil (BR-06).

## 8. Cari, saring, urutkan, halaman (C-03)

- `q`: nama, panggilan, kode; **ditambah email dan WA hanya untuk yang boleh melihat kontak** (bagian 10), supaya pencarian tidak membocorkan kolom tersembunyi.
- Filter: `province` (lewat `cities.province_code`), `classOrigin`, `expertise` (`EXISTS` pada `consultant_options`), `availability` = `available` (bawaan, sesuai prototipe), `unavailable`, `all`; `status` = `active` (bawaan) atau `archived`.
- Urutan: nama A–Z dan Z–A, angkatan, provinsi, terbaru. Tidak ada urutan atau filter pada kontak atau catatan.
- Halaman 10, 25, atau 50 lewat `listQuerySchema`. Satu batch: data halaman (label expertise lewat subquery `group_concat`, tanpa N+1) dan jumlahnya. Selalu `LIMIT`, tanpa `SELECT *`.

## 9. Izin (disetujui 23 Desember 2026)

| Izin | Super Admin | Manajemen | Operasional | QA | Marketing | Konsultan | Member |
|---|---|---|---|---|---|---|---|
| `consultants.read` | all | all | all | all | all | own | – |
| `consultants.manage` | all | – | all | – | – | own | – |
| `consultants.export` | all | all | all | – | – | – | – |

Definisi peran tidak berubah. Kode memeriksa izin dan scope, tidak memeriksa nama peran. Setiap ekspor dicatat di `audit_logs` (filter yang dipakai dan jumlah baris, tanpa isi data).

## 10. Izin per kolom

L = lihat, U = ubah, – = tidak dikirim dan tidak di-`SELECT`.

| Kolom | Super Admin | Manajemen | Operasional | QA, Marketing | Konsultan (profil sendiri) |
|---|---|---|---|---|---|
| Kode, nama, panggilan, jenis kelamin, kota dan provinsi, asal kelas, angkatan, tanggal bergabung, expertise, bidang keahlian, wilayah tugas, aktivitas, Bersedia | L U | L | L U | L | L; U panggilan, kota, aktivitas, Bersedia |
| Email | L | L | L | – | L |
| WA | L U | L | L U | – | L U |
| Link rapat pribadi | L U | L | L U | – | L U |
| Catatan internal | L U | L | L U | – | – |
| Disembunyikan dari landing | L U | L | L U | – | – |

**Aturan di kode (MENUNGGU konfirmasi, Q-34):** kolom kontak dan catatan dikirim hanya bila aktor punya `consultants.manage` scope `all` atau `consultants.export` scope `all`. Hasilnya Super Admin, Manajemen, dan Operasional, tanpa izin baru. Konsultan melihat kontaknya sendiri lewat endpoint profil sendiri, yang tidak pernah memilih catatan internal. Nama, email, dan WA diubah lewat modul `identity` (bagian 1).

## 11. Impor dan ekspor CSV

Excel ditunda. CSV diolah di browser; Worker hanya memeriksa ulang dan menyimpan.

**Ekspor**
- `POST /api/v1/consultants/export` dengan filter dan `cursor` (kode terakhir). Satu halaman per permintaan, urut kode, ukuran awal 200 baris (konstanta). Browser memanggil berulang lalu menyusun CSV.
- Audit dicatat sekali di permintaan pertama (tanpa `cursor`). POST supaya ikut pemeriksaan CSRF.
- Kolom kontak hanya untuk pemegang `consultants.export` (bagian 10). Catatan internal tidak diekspor.
- Perlindungan formula: sel yang diawali `=`, `+`, `-`, `@`, tab, atau carriage return diberi awalan `'`.

**Impor**
- Kolom template: email, nama lengkap, WA, panggilan, jenis kelamin, kode kota, kode asal kelas, kode angkatan, tanggal bergabung, kode expertise, kode bidang keahlian, kode provinsi wilayah tugas, aktivitas. Daftar kode dipisah titik koma. Kolom ini lebih banyak dari prototipe (5 kolom) karena kolom wajib profil harus terisi (MENUNGGU, Q-35).
- Browser: parser RFC 4180 kecil tanpa library, schema zod yang sama dengan API, pratinjau dengan alasan per baris. Baris yang salah tidak dikirim.
- Server: `POST /api/v1/consultants/import` dengan `dryRun`. Setiap permintaan berisi satu potongan baris (ukuran awal 20, konstanta). Server memeriksa ulang semuanya: format, pilihan aktif dan kelompoknya, kode kota dan provinsi C1, email belum punya profil, email bukan akun member, WA belum dipakai, dan duplikat di dalam file.
- **Satu potongan = satu batch** (atomik): berhasil semua atau tidak ada yang tersimpan, dan nomor kode hanya terpakai bila berhasil.
- **Aman diulang:** baris yang emailnya sudah punya profil dilaporkan "sudah ada" dan dilewati, jadi mengirim ulang file yang sama tidak membuat duplikat.
- **Gagal sebagian:** hasil per baris adalah "masuk", "sudah ada", atau "gagal: alasan". Potongan yang gagal (misalnya bentrok email karena orang lain menyimpan bersamaan) tidak menyimpan apa pun dan bisa dikirim ulang setelah diperbaiki. Potongan lain tetap tersimpan.

**Batas yang belum terbukti (diukur di T6 dan T7)**

Ukuran potongan 20 baris dan halaman ekspor 200 baris adalah titik awal, bukan batas yang sudah terbukti aman.

| Batas Free Plan | Perkiraan per potongan impor 20 baris | Cara memastikan |
|---|---|---|
| 100 parameter per pernyataan | Insert banyak baris dipecah supaya parameter ≤ 100 (misalnya `consultant_options` 2 parameter per baris, paling banyak 50 baris per pernyataan) | Test unit pembangun pernyataan |
| 100 KB per pernyataan | Jauh di bawahnya | Sama |
| 50 query per permintaan | 1 batch untuk pemeriksaan, 1 batch untuk menyimpan | Test integrasi menghitung panggilan |
| Rows written 100.000 per hari | Sekitar 40 baris tertulis per profil termasuk index (users dan index unik email dan Google, user_roles, nomor urut, consultants dan 5 index-nya, sekitar 3 expertise dan 2 wilayah beserta index-nya, 2 catatan audit). Impor 500 orang sekitar 20.000 baris tertulis, kira-kira 20% kuota harian | `meta.rows_written` hasil D1 dicatat di test integrasi; angka sebenarnya ditulis ke dokumen ini |
| Rows read 5 juta per hari | Pemeriksaan per potongan: semua pilihan aktif tiga kelompok sekali, ditambah pencarian email dan WA lewat index | `meta.rows_read` |
| CPU 10 ms | Belum terukur; validasi zod dan pembangunan sekitar 200 pernyataan per potongan bisa mendekati batas | Ukur di lingkungan development setelah deploy (S-1); turunkan ukuran potongan bila perlu |
| Ukuran permintaan dan jawaban | Potongan 20 baris sekitar 10 KB; halaman ekspor 200 baris sekitar 80 KB | Test kontrak membatasi jumlah baris per permintaan |

Koreksi dari usulan sebelumnya: perkiraan "100 baris per 10% kuota tulis" salah. Dengan sekitar 40 baris tertulis per profil, 100 profil memakai sekitar 4.000 baris tertulis, atau 4% kuota harian.

## 12. Kontrak API (`packages/contracts/src/consultants.ts`)

| Endpoint | Izin | Isi |
|---|---|---|
| `GET /api/v1/consultants` | read all | Halaman daftar; tanpa kontak dan catatan |
| `GET /api/v1/consultants/:id` | read all | Rincian; kolom sesuai bagian 10; `version` |
| `POST /api/v1/consultants` | manage all | Buat profil (dan akun belum aktif bila Q-33 disetujui) |
| `PATCH /api/v1/consultants/:id` | manage all | Ubah, dengan `version`; profil terarsip ditolak |
| `POST /api/v1/consultants/:id/archive`, `/restore` | manage all | Dengan `version` |
| `GET`, `PATCH /api/v1/me/consultant-profile` | read own, manage own | Profil sendiri; kolom terbatas |
| `PUT /api/v1/me/consultant-profile/availability` | manage own | Sakelar Bersedia di header (K-02) |
| `POST /api/v1/consultants/export` | export | Bagian 11 |
| `POST /api/v1/consultants/import` | manage all | Bagian 11 |

Validasi: objek zod ketat (kolom lebih ditolak 400), kode wilayah dari skema C1, pilihan harus aktif dan dari kelompok yang benar, `joinedOn` tanggal `YYYY-MM-DD` yang valid, link rapat hanya `https`, batas panjang teks. Di luar scope dijawab 404, versi usang 409, isian salah 400 dengan pesan per kolom.

## 13. Pemetaan prototipe dan kriteria penerimaan

| Layar | Kriteria |
|---|---|
| C-03 Database Konsultan | Cari, empat filter, urutan, 10/25/50 per halaman, filter Bersedia aktif secara bawaan, baris bisa dibuka dengan klik dan Enter, rapi di 375 px. Tombol Template, Impor, Ekspor, + Konsultan hanya tampil dengan izinnya. Tombol Foto ditunda |
| C-04 Rincian (laci; lembar bawah di HP) | Kartu profil, tombol WA, salin email, data lengkap, ketersediaan; kolom sesuai bagian 10; tombol ubah dan arsip untuk pengelola |
| Formulir + Konsultan dan ubah | Isian prototipe; email, nama, dan WA disimpan lewat identity |
| C-05 Impor | Unggah atau tempel CSV, pratinjau dengan alasan, konfirmasi, ringkasan per baris |
| K-02 dan Profil saya | Sakelar Bersedia di header; profil sendiri dengan kolom yang boleh diubah |

Setiap endpoint diuji: berhasil, input salah, belum login, peran salah, data milik orang lain (404), versi usang (409), dan kebocoran kolom (QA dan Marketing tidak menerima kontak atau catatan dan tidak bisa menemukan konsultan lewat email atau WA; konsultan tidak menerima catatan internal).

## 14. Pembagian tugas implementasi

Codex memegang `modules/consultants` dan `features/consultants`. Berkas bersama hanya diubah di T1, ditambah satu baris menu di T3. Claude memadukan PROGRESS dan ROADMAP.

| Tugas | Isi | Bergantung pada | Tinjauan |
|---|---|---|---|
| T1 Fondasi | Migration `0005`, `consultants.schema.ts`, enum izin dan pembagiannya, `class_origin` di kontrak master-data, `contracts/consultants.ts`, fungsi akun di `identity/public.ts`, kerangka modul. Test: migration, constraint, izin per peran, test akses otomatis | Q-33 | Wajib independen (skema, izin, identity) |
| T2 Buat dan rincian | API dan formulir; nomor kode dalam batch; akun belum aktif atau tautan ke akun yang ada; audit. Test: nomor berurutan saat dua simpan cepat, email member ditolak, email sudah berprofil ditolak, pilihan dari kelompok salah ditolak, kolom per peran | T1 | Wajib independen (penulisan identity, kebocoran kolom) |
| T3 Daftar | API dan layar C-03, menu di `AppLayout`. Test: semua filter dan urutan, pencarian tanpa kolom tersembunyi, `EXPLAIN QUERY PLAN` memakai index | T1, T2 | Independen untuk query dan kolom; tampilan cukup CI dan tinjauan sendiri |
| T4 Ubah, arsip, pulihkan | Versi usang 409; profil terarsip tidak bisa diubah; filter Terarsip | T2 | Risiko sedang |
| T5 Profil sendiri dan sakelar Bersedia | Scope own; ID orang lain 404; kolom lebih 400; WA lewat identity | T2 | Wajib independen (scope own) |
| T6 Ekspor | Halaman bercursor, CSV di browser, audit, perlindungan formula; ukur `rows_read` | T3 | Risiko sedang |
| T7 Impor | Parser dan pratinjau di browser; dry run dan simpan per potongan; hasil per baris; ukur `rows_written` | T2 | Wajib independen (tulis massal) |

## 15. Ditunda

Foto dan penyimpanan file (Phase 5), Excel, kolom tambahan, konfirmasi ulang 3 bulan, profil di landing page (Q-04, Phase 9), integrasi luar, deploy.
