# Desain Modul Konsultan (Phase 3)

**Status:** disetujui pemilik proyek 23 Desember 2026 (C2), termasuk Q-33, Q-34, dan Q-35. Izin kolom `consultants.private.read` disetujui pada hari yang sama (bagian 10). T1 (fondasi), T2 (buat, tautkan, rincian), T3 (daftar), T4 (ubah, arsip, pulihkan), dan T5 (profil sendiri dan sakelar Bersedia) sudah dibuat; T6 dan T7 belum.

**Sumber:** REQUIREMENTS_ANALYSIS (FR-CON-01–06, BR-03, BR-04, BR-06, BR-15), DATA_DICTIONARY, DATABASE_DESIGN, MODULE_BOUNDARIES, AUTHORIZATION_MATRIX, PROTOTYPE_ANALYSIS (C-03–C-06, K-02), prototipe privat (`konsultan()`), OPEN_QUESTIONS, serta kode `identity`, `master-data`, dan data wilayah C1.

## 0. Kebutuhan yang belum bisa dikonfirmasi

File spesifikasi asli tidak ada di repository. Kebutuhan di bawah berasal dari REQUIREMENTS_ANALYSIS atau prototipe, **bukan** dari spesifikasi langsung. Masing-masing tetap terbuka sampai spesifikasi dibandingkan (PROGRESS, "Tertunda dari Phase 2A").

| Hal | Dipakai sementara | Asal |
|---|---|---|
| Profil boleh ada sebelum akun login aktif | Ya, lewat akun nonaktif (bagian 3) | Keputusan pemilik (Q-33); prototipe mengisi nama, email, dan WA di formulir konsultan |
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

## 2. Migration `0006_consultants.sql` (nomor `0005` dipakai Riwayat Aktivitas)

- `consultants`: kolom ERD **kecuali** `photo_file_id` (Phase 5) dan `custom_fields_json` (Post). Keduanya bisa ditambah nanti dengan `ALTER TABLE ADD COLUMN` (nullable dengan FK, atau NOT NULL dengan default), tanpa membangun ulang tabel.
  - `code` UNIQUE, `user_id` NOT NULL UNIQUE (FK users), `gender` CHECK (`male`, `female`), `city_code` FK cities, `class_origin_option_id` dan `cohort_option_id` FK master_options, `joined_on` TEXT `YYYY-MM-DD` dengan CHECK panjang, `is_available` dan `is_hidden_on_landing` CHECK (0, 1), `version`.
  - Index sebagian sesuai DATA_DICTIONARY (`archived_at IS NULL`): tersedia, angkatan, kota.
- `consultant_options` dan `consultant_service_areas` sesuai ERD, dengan `ix_consultant_options_option` dan `ix_service_areas_province`.
- Izin dan pembagiannya ke peran (`role_permissions`), bagian 9, termasuk `consultants.private.read`.
- Kelompok pilihan baru `class_origin` adalah perubahan kontrak master-data (`optionSetSchema`), bukan perubahan tabel. Isinya tidak dibuat oleh migration.

## 3. Hubungan profil dan akun

**Keputusan (Q-33, disetujui 23 Desember 2026):** `user_id` tetap wajib dan unik; profil boleh membuat akun yang **nonaktif**.

- Saat profil dibuat (formulir atau impor), modul `identity` membuat baris `users` (realm `internal`, peran Konsultan, `status = disabled`, `disabled_reason = 'belum-diaktifkan'`, `google_sub` kosong) bila email itu belum punya akun. Tidak perlu perubahan skema: status dan alasan nonaktif sudah ada, dan login yang nonaktif sudah ditolak dengan "akun-nonaktif".
- Pembuatan akun, profil, pemberian peran Konsultan, nomor kode, dan catatan audit berada dalam **satu batch** (atomik).
- **Email yang sudah dipakai akun mana pun tidak pernah memicu pengambilalihan:** akun itu tidak diubah, tidak diberi peran, dan tidak ditautkan otomatis. Formulir menolaknya dengan pesan yang mengarahkan ke **Tautkan akun yang ada**, dan baris impor dengan email itu gagal dengan alasannya.
- **Tautkan akun yang ada** adalah tindakan terpisah dan eksplisit (`consultants.manage` scope all): Tim Pusat memilih akun dari daftar akun internal yang belum punya profil. Server memeriksa ulang realm, keberadaan profil, dan versi akun. Akun member tidak bisa ditautkan (BR-04). Peran Konsultan diberikan lewat identity bila belum ada, dalam batch yang sama, dan dicatat di audit.
- **Satu sumber kebenaran:** nama, email, dan WA hanya di `users`; profil hanya menyimpan data konsultan.
- **Aktivasi:** hanya lewat Pengguna dengan izin `users.manage`, yang saat ini hanya dimiliki Super Admin. Sebelum aktif, orangnya tidak bisa login, dan Tim Pusat tetap bisa mengelola profilnya. Sesudah aktif, ia memakai profil sendiri (scope `own`).
- **Akun nonaktif ditolak di semua jalur:** login Google ("akun-nonaktif"), login lokal (hanya daftar akun aktif), dan sesi yang sudah ada (pencarian sesi mensyaratkan `users.status = active`). Arsitektur sesi (token acak, cookie `HttpOnly`) tidak berubah.
- **Tautan tidak bisa dilepas:** profil adalah orangnya. Ganti email lewat Pengguna. Penggabungan dua akun tidak didukung.
- **Duplikat dicegah oleh database:** `users.email_normalized` unik (semua akun, termasuk member), `ux_users_internal_phone` unik untuk WA akun internal (sudah ada sejak migration 0002), dan `consultants.user_id` unik. Bentrokan dijawab per isian ("Email ini sudah dipakai akun lain.", "Nomor WA ini sudah dipakai akun lain.") tanpa menyebut akun pemiliknya, dan seluruh batch batal.
- **Format WA (disetujui 23 Desember 2026):** E.164 internasional dengan tanda +, misalnya `+6281234567890`. Satu aturan di `packages/contracts/src/phone.ts` (`phoneE164Schema`) dipakai semua isian: spasi, tanda hubung, titik, dan kurung dibuang; kode negara apa pun diterima; nomor lokal seperti `0812…` ditolak, bukan ditebak negaranya. Tidak ada data WA lama, jadi tidak perlu migration perubahan format.

Pilihan yang ditolak saat diputuskan: `user_id` boleh kosong dengan nama, email, dan WA disalin ke profil (dua sumber kebenaran); `user_id` boleh kosong tanpa kontak (impor kehilangan email dan WA).

## 4. Kode konsultan

`CIC-K-0001` dari `number_sequences` scope `consultant`, dinaikkan dalam batch yang sama dengan insert (DATABASE_DESIGN bagian 5). Batch yang gagal tidak memakai nomor. Tidak bisa diubah dan tidak dipakai ulang.

**Constraint kode belum lengkap (temuan LOW, 23 Desember 2026).** `CHECK (code GLOB 'CIC-K-[0-9][0-9][0-9][0-9]*')` di migration `0006` hanya memeriksa empat angka pertama. Di SQLite, `*` cocok dengan teks apa pun, jadi `CIC-K-0001abc`, `CIC-K-0000`, dan `CIC-K-00001` lolos.

- **Risiko rendah:** kode hanya ditulis oleh satu pernyataan di `D1ConsultantRepository.create`, dari `number_sequences`, dan tidak pernah berasal dari input. Kode tetap UNIQUE. Kontrak menolak bentuk yang salah saat dibaca layar.
- **Migration `0006` tidak diubah.** Usulan bila pemilik proyek menghendaki, sebagai migration baru yang tidak membangun ulang tabel dan tidak menyentuh data lama: trigger `BEFORE INSERT` dan `BEFORE UPDATE OF code` yang memanggil `RAISE(ABORT, 'invalid consultant code')` bila salah satu benar:
  - `substr(NEW.code, 7) GLOB '*[^0-9]*'` (ada selain angka);
  - `length(NEW.code) > 10 AND substr(NEW.code, 7, 1) = '0'` (nol di depan pada lima angka atau lebih);
  - `NEW.code = 'CIC-K-0000'`.
- Sebelum diterapkan, periksa data lama dengan syarat yang sama dan pastikan hasilnya kosong.

## 5. Daftar pilihan dan wilayah tugas

| Isian | Kelompok | Label di layar | Wajib |
|---|---|---|---|
| Expertise | `expertise` | "Expertise" (sama dengan Kategori & Pilihan) | Minimal satu |
| Bidang keahlian | `business_sector` | "Bidang keahlian", dengan keterangan "diambil dari daftar Bidang usaha" | Tidak |
| Asal kelas | `class_origin` (baru) | "Asal kelas" | Ya |
| Angkatan | `batch` | "Angkatan" | Ya |
| Wilayah tugas | `provinces` (C1) | "Wilayah tugas" | Minimal satu; formulir mengisi provinsi domisili lebih dulu |

Hanya pilihan aktif yang bisa dipilih; pilihan yang dinonaktifkan tetap terbaca di profil lama. Aturan ini diperiksa dua kali: sebelum menyimpan, untuk pesan per isian, dan di dalam batch penyimpanan, supaya pilihan yang dinonaktifkan di antaranya membatalkan seluruh batch. Provinsi domisili selalu diturunkan dari kode kota, tidak disimpan terpisah. Isi daftar tidak dibuat aplikasi.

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

- `q`: nama, panggilan, kode; **ditambah email dan WA hanya untuk pemegang `consultants.private.read`** (bagian 10), supaya pencarian tidak membocorkan kolom tersembunyi.
- Filter: `province` (lewat `cities.province_code`), `classOrigin`, `expertise` (`EXISTS` pada `consultant_options`), `availability` = `available` (bawaan, sesuai prototipe), `unavailable`, `all`; `status` = `active` (bawaan) atau `archived`.
- Urutan: nama A–Z dan Z–A, angkatan, provinsi, terbaru. Tidak ada urutan atau filter pada kontak atau catatan; isi `q` tidak pernah dicocokkan ke kolom yang tidak boleh dilihat peminta.
- Terukur di D1 lokal dengan 500 profil: sekitar 2.200 baris dibaca per tampilan bawaan, paling banyak sekitar 4.200 dengan filter expertise dan provinsi. Urutan selalu diakhiri ID supaya baris tidak berulang antarhalaman.
- Halaman 10, 25, atau 50 lewat `listQuerySchema`. Satu batch: data halaman (label expertise lewat subquery `group_concat`, tanpa N+1) dan jumlahnya. Selalu `LIMIT`, tanpa `SELECT *`.

## 9. Izin (disetujui 23 Desember 2026)

| Izin | Super Admin | Manajemen | Operasional | QA | Marketing | Konsultan | Member |
|---|---|---|---|---|---|---|---|
| `consultants.read` | all | all | all | all | all | own | – |
| `consultants.manage` | all | – | all | – | – | own | – |
| `consultants.export` | all | all | all | – | – | – | – |
| `consultants.private.read` | all | all | all | – | – | – | – |

Definisi peran tidak berubah. Kode memeriksa izin dan scope, tidak memeriksa nama peran. Setiap ekspor dicatat di `audit_logs` (filter yang dipakai dan jumlah profil yang cocok, tanpa isi data; bagian 11).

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

**Keputusan (Q-34, disetujui 23 Desember 2026):** email, WA, dan catatan internal lintas profil hanya untuk Super Admin, Manajemen, dan Operasional. QA dan Marketing tidak menerima dan tidak bisa mencari kolom itu. Ditegakkan di server.

**Keputusan izin kolom (disetujui 23 Desember 2026):** izin khusus `consultants.private.read` (scope all) untuk Super Admin, Manajemen, dan Operasional.

- Email, WA, dan catatan internal profil lain hanya dikirim bila aktor punya `consultants.read` scope all **dan** `consultants.private.read` scope all. Izin dasar dan scope tetap diperiksa lebih dulu.
- Akses kolom **tidak pernah** diturunkan dari `consultants.manage` atau `consultants.export`. Memberi ekspor atau hak kelola ke peran lain tidak membuka kolom pribadi.
- Berlaku di server untuk rincian, daftar, pencarian, filter, dan ekspor. Kolom tanpa izin tidak di-`SELECT`.
- Hak ubah kontak dan catatan: `consultants.manage` scope all **dan** `consultants.private.read` (tidak bisa mengubah yang tidak bisa dilihat). Aturan ini juga berlaku di server saat membuat profil dengan akun baru, karena isinya memuat kontak (disetujui pemilik proyek 23 Desember 2026). Semua peran yang punya `consultants.manage` scope all saat ini juga punya `consultants.private.read`.
- Konsultan melihat dan mengubah kontaknya sendiri lewat endpoint profil sendiri (scope own) tanpa `consultants.private.read`, dan tidak pernah menerima catatan internal.
- Nama, email, dan WA disimpan lewat modul `identity` (bagian 1).
- **`is_hidden_on_landing` bukan persetujuan publikasi (syarat pemilik proyek, 23 Desember 2026).** Bawaan `false` hanya diterima selama publikasi profil konsultan nonaktif. Nilai `false` berarti "Tim Pusat tidak menyembunyikan", tidak pernah berarti konsultan setuju data pribadinya dipublikasikan. Tidak ada endpoint atau halaman publik yang boleh memakai kolom ini sebagai dasar tampil sebelum Q-04 diputuskan.
- Test wajib di implementasi: setiap peran pada rincian, daftar, pencarian, dan ekspor; peran dengan ekspor tanpa `consultants.private.read` tidak menerima kolom pribadi; konsultan tidak menerima catatan.

## 11. Impor dan ekspor CSV

Excel ditunda. CSV diolah di browser; Worker hanya memeriksa ulang dan menyimpan.

**Ekspor**
- `POST /api/v1/consultants/export` mengulang pencarian, filter, dan urutan daftar, 200 baris per permintaan. Tanpa urutan, dipakai kode. Browser meminta halaman berurutan dan CSV baru tersedia bila semua halaman berhasil.
- Setiap halaman memeriksa ulang `consultants.export` dan `consultants.read` cakupan `all`, `consultants.private.read` untuk kontak, serta `X-Expected-Actor`. POST ikut pemeriksaan CSRF.
- **Satu catatan audit hanya membuka satu ekspor.** Permintaan pertama membuat ID ekspor dan rahasia acak 256 bit. Rahasianya hanya disimpan di catatan auditnya, tidak pernah dikirim ke browser atau ditampilkan di Riwayat Aktivitas. Setiap posisi halaman yang diterbitkan ditandatangani (HMAC-SHA-256) bersama ID ekspor, pengguna, sesi, hak kontak, pencarian, filter, dan urutan. Halaman lanjutan harus membawa tanda tangan itu, dari pengguna yang sama, paling lama 15 menit sejak dimulai. Selain itu ditolak 400.
- **Posisi tidak bisa dikarang atau dilompati:** posisi halaman berikutnya baru ada setelah halaman sebelumnya dikirim. Karena itu catatan halaman terakhir berarti server melayani halaman-halamannya berurutan sampai habis. Itu **bukan** jaminan semua profil yang cocok ikut terkirim: bila nilai urutan profil di batas halaman berubah di tengah ekspor, profil lain bisa terlewat (TD-04). Urutan kode tidak terpengaruh.
- Pencarian ditandatangani persis seperti yang dikirim ke SQL, tanpa disamakan huruf besar atau bentuk Unicode-nya. Aturan huruf besar JavaScript dan SQLite berbeda untuk huruf beraksen.
- Nilai filter provinsi, asal kelas, dan expertise harus ada di data acuan. Yang tidak dikenal ditolak 400 sebelum ada data atau catatan, jadi teks bebas tidak masuk ke audit.
- **Pilihan lain yang dipertimbangkan:** mencatat setiap halaman (tambahan 5 baris tulis per 200 profil), atau kolom dan secret baru (butuh migration atau perubahan infrastruktur). Rahasia di catatan audit dipilih karena tanpa keduanya. Orang yang bisa membaca database langsung bisa membacanya, tetapi ia sudah bisa membaca semua datanya, dan rahasia itu tidak berguna tanpa sesi yang sah.
- Mengulang halaman yang sama diizinkan dan tidak menambah catatan.
- **Arti catatan audit:**

| Kejadian | Kapan | Isi |
|---|---|---|
| `consultant.exported` ("Ekspor konsultan dimulai") | Sebelum data halaman pertama dikirim | Apakah email dan WA ikut, filter, urutan, apakah pencarian dipakai (tanpa isinya), `matchedRows`, `singlePage` |
| `consultant.export-finished` ("Halaman terakhir ekspor konsultan terkirim") | Saat halaman terakhir dari ekspor beberapa halaman dikirim, paling banyak sekali | Tanpa rincian; dihubungkan lewat ID ekspor |

  `matchedRows` adalah jumlah profil yang cocok **saat ekspor dimulai**, bukan jumlah yang terunduh. Server tidak bisa mengetahui apakah berkasnya diunduh atau disalin, jadi hal itu tidak pernah dinyatakan. Isi pencarian tidak dicatat, karena bisa berupa email atau nomor WA.
- Header CSV dalam urutan: `kode_konsultan`, `email` (opsional), `nama_lengkap`, `wa` (opsional), `panggilan`, `jenis_kelamin`, `kode_kota`, `kode_asal_kelas`, `kode_angkatan`, `tanggal_bergabung`, `kode_expertise`, `kode_bidang_keahlian`, `kode_provinsi_wilayah_tugas`, `aktivitas`. Nilai jamak dipisah titik koma. File memakai UTF-8 BOM, koma, dan CRLF. Link rapat pribadi dan catatan internal tidak ikut.
- Terukur di D1 lokal dengan 500 profil, urut nama, dengan kontak: 2.803 sampai 3.708 baris dibaca per halaman. Ekspor tiga halaman membaca sekitar 9.900 baris dan menulis 10 baris (dua catatan beserta indexnya); ekspor satu halaman menulis 5. Dua atau tiga panggilan D1 per permintaan di luar autentikasi, ditambah satu SHA-256 atas teks pendek. Catatan audit sekitar 0,2 KB. CPU Worker belum diukur di Cloudflare.
- Ekspor memakai data saat halaman dibaca. Perubahan profil, filter, atau nilai urutan di server selama proses dapat mengubah hasil halaman berikutnya. Untuk hasil yang konsisten, ulangi saat perubahan berhenti. Browser menyimpan potongan CSV sampai unduhan selesai.
- Email dan WA hanya ikut bila pengekspor juga punya `consultants.private.read` (bagian 10). Catatan internal tidak pernah ada di ekspor CSV standar.
- **Perlindungan formula** (`csv-guard.ts`): awalan `'` dipasang di awal sel, dan sesudah titik koma, tab, atau baris baru **di dalam** sel, bila yang mengikutinya bisa dibaca sebagai rumus. Yang dianggap rumus: `=`, `+`, `-`, `@`, bentuk lebar penuhnya, dan minus U+2212, juga sesudah spasi, kutip, atau karakter kontrol. Pratinjau, salinan, dan unduhan memakai teks yang sama.
- **Format yang didukung:** UTF-8 dengan BOM, pemisah koma, semua sel dikutip. Dibuka dengan pemisah titik koma atau tab, kolomnya bisa bergeser, tetapi tidak ada sel yang menjadi rumus. Untuk hasil rapi di Excel berbahasa Indonesia, pakai Data lalu Dari Teks/CSV dan pilih pemisah koma.
- **Akibatnya pada data:** teks seperti daftar `- Pajak` di baris baru mendapat `'` di berkasnya. Impor melepasnya lagi, jadi ekspor lalu impor kembali ke isi semula. Dibuktikan dengan tiruan pembaca CSV, **belum dengan Excel sungguhan**.

**Impor**
- Kolom template: email, nama lengkap, WA, panggilan, jenis kelamin, kode kota, kode asal kelas, kode angkatan, tanggal bergabung, kode expertise, kode bidang keahlian, kode provinsi wilayah tugas, aktivitas. Daftar kode dipisah titik koma. Kolom ini lebih banyak dari prototipe (5 kolom) karena kolom wajib profil harus terisi (Q-35, disetujui).
- **Pembacaan dan pemeriksaan di browser** di `features/consultants/import/`, dengan bentuk baris di `packages/contracts/src/consultant-import.ts`. Layarnya `components/ConsultantImport`. Judul kolomnya: `email`, `nama_lengkap`, `wa`, `panggilan`, `jenis_kelamin`, `kode_kota`, `kode_asal_kelas`, `kode_angkatan`, `tanggal_bergabung`, `kode_expertise`, `kode_bidang_keahlian`, `kode_provinsi_wilayah_tugas`, `aktivitas`. Kolom `kode_konsultan` dari berkas ekspor diabaikan dan disebutkan; kolom lain ditolak.
  - Pemisah koma, titik koma (Excel Indonesia), atau tab dikenali dari baris judul. Berkas yang bukan UTF-8, terlalu besar, atau berkutip rusak ditolak seluruhnya.
  - Rumus dan galat spreadsheet ditolak per sel; awalan `'` dari ekspor dilepas. Tanggal hanya `TAHUN-BULAN-HARI`, karena `01/02/2026` bisa berarti dua tanggal.
  - Batas 1.000 baris dan 2 juta karakter per berkas adalah batas teknis sementara, bukan keputusan bisnis.
- Browser: parser RFC 4180 kecil tanpa library, schema zod yang sama dengan API, pratinjau dengan alasan per baris. Baris yang salah tidak dikirim.
- Server: `POST /api/v1/consultants/import` dengan `dryRun`. Setiap permintaan berisi satu potongan baris (10, konstanta; semula 20) dan paling besar 192 KB, dihitung saat isinya dibaca dan ditolak 413. Server memeriksa ulang semuanya: format, pilihan aktif dan kelompoknya, kode kota dan provinsi C1, email belum dipakai akun mana pun (impor tidak pernah menautkan akun yang ada), WA belum dipakai, dan duplikat di dalam file. Setiap baris yang masuk membuat akun nonaktif beserta profilnya.
- **Satu potongan = satu batch** (atomik): berhasil semua atau tidak ada yang tersimpan, dan nomor kode hanya terpakai bila berhasil.
- **Aman diulang:** baris yang emailnya sudah menjadi profil konsultan dengan data yang sama dilaporkan "sudah ada" dan dilewati, jadi mengirim ulang file yang sama tidak membuat duplikat. Email yang dipakai akun lain tanpa profil gagal dengan alasan "email sudah dipakai akun lain; tautkan lewat formulir". Profil terarsip dilaporkan "terarsip" dan tidak pernah dipulihkan oleh impor.
- **Gagal sebagian:** hasil per baris adalah "masuk", "sudah ada", atau "gagal: alasan". Potongan yang gagal (misalnya bentrok email karena orang lain menyimpan bersamaan) tidak menyimpan apa pun dan bisa dikirim ulang setelah diperbaiki. Potongan lain tetap tersimpan.
- **Alur di layar:** pilih berkas, browser memeriksa bentuknya, server memeriksa semua potongan dengan `dryRun`, lalu pengguna menekan "Impor N konsultan". Hanya baris yang lolos yang dikirim. "Hentikan" menunggu potongan yang sedang berjalan. Bila satu baris gagal saat menyimpan, baris lain di potongan itu tetap "siap diimpor" dan bisa dikirim lagi.
- **Terikat pada satu pemilihan berkas:** memilih berkas baru langsung membuang data lama, dan bacaan atau jawaban milik berkas lama diabaikan. Tombol Impor hanya ada untuk berkas yang selesai diperiksa, dengan nama berkasnya. Selama menyimpan, berkas tidak bisa diganti.
- **Hak akses:** `consultants.manage`, `consultants.read`, dan `consultants.private.read`, semuanya cakupan `all`, serta `X-Expected-Actor`. Berlaku juga untuk `dryRun`, karena jawabannya menyebut email dan WA yang sudah dipakai.
- **Audit:** setiap profil mencatat `user.created` dan `consultant.created` seperti formulir, ditambah satu `consultant.imported` per potongan dengan jumlah profil. Permintaan yang hanya memeriksa, atau yang ditolak, mencatat satu `consultant.import-checked` berisi jumlah baris dan jumlah kontak yang sudah dipakai, tanpa email atau WA. Jawabannya baru dikirim setelah catatan itu tersimpan.
- **Terukur di D1 lokal**, 10 profil dengan 4 pilihan dan 2 wilayah: memeriksa 280 baris dibaca dan 5 ditulis; menyimpan 510 dibaca dan 455 ditulis; mengirim ulang 390 dibaca dan 5 ditulis. Dua atau tiga panggilan D1. 500 orang memakai sekitar 23.000 baris tulis, 23% kuota harian. Satu `db.batch()` [dihitung satu query](https://developers.cloudflare.com/d1/platform/limits/).
- **CPU, diukur di Node pada komputer pengembang, bukan CPU Worker:** sekitar 80% waktunya dipakai Drizzle merakit insert pilihan dan wilayah, jadi keduanya diganti SQL langsung dengan satu parameter JSON. Untuk 20 baris: berkas biasa 3,2 menjadi 1,6 ms, pilihan terbanyak 11,5 menjadi 2,5 ms. Panggilan pertama sekitar 15,7 ms untuk 20 baris dan 11,9 ms untuk 10 baris; sisanya biaya awal yang tetap. Karena itu potongannya dikecilkan menjadi 10. **Batas 10 ms belum terbukti**; ukur di Cloudflare development sebelum impor sungguhan.

**Batas yang belum terbukti (diukur di T6 dan T7)**

Ukuran potongan 10 baris dan halaman ekspor 200 baris adalah titik awal, bukan batas yang sudah terbukti aman.

| Batas Free Plan | Perkiraan per potongan impor (perkiraan awal, untuk 20 baris) | Cara memastikan |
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
| `POST /api/v1/consultants` | manage all | Buat profil beserta akun nonaktif baru |
| `POST /api/v1/consultants/link` | manage all | Buat profil untuk akun internal yang sudah ada, dipilih eksplisit |
| `GET /api/v1/consultants/linkable-users?q=` | manage all | Daftar akun internal tanpa profil untuk tindakan tautkan |
| `GET /api/v1/consultants/filter-options` | read all | Hanya asal kelas dan expertise aktif. Ditambahkan di T3, karena QA dan Marketing membaca daftar tetapi tidak punya akses ke `form-options`. Disetujui pemilik proyek 23 Desember 2026 |
| `GET /api/v1/consultants/form-options` | manage all | Hanya pilihan aktif dari `expertise`, `business_sector`, `batch`, dan `class_origin`, dengan `id`, `set`, dan `label`. Kelompok master data lain tidak dikirim. Disetujui pemilik proyek 23 Desember 2026: `/admin/options` butuh `master-data.manage` yang hanya dimiliki Super Admin, sedangkan Operasional juga membuat profil |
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
| T1 Fondasi | Migration `0006`, `consultants.schema.ts`, enum izin dan pembagiannya (termasuk `consultants.private.read`), `class_origin` di kontrak master-data, `contracts/consultants.ts`, fungsi akun di `identity/public.ts`, kerangka modul. Test: migration, constraint, izin per peran, test akses otomatis | – | Wajib independen (skema, izin, identity) |
| T2 Buat, tautkan, dan rincian | API dan formulir; akun nonaktif, peran, profil, nomor kode, dan audit dalam satu batch; tautkan akun yang ada secara eksplisit. Test: nomor berurutan saat dua simpan cepat, email yang sudah dipakai ditolak tanpa mengubah akun itu, akun member tidak bisa ditautkan, akun baru nonaktif dan ditolak saat login, pilihan dari kelompok salah ditolak, kolom per peran | T1 | Wajib independen (penulisan identity, kebocoran kolom) |
| T3 Daftar | API dan layar C-03, menu di `AppLayout`. Test: semua filter dan urutan, pencarian tanpa kolom tersembunyi, `EXPLAIN QUERY PLAN` memakai index | T1, T2 | Independen untuk query dan kolom; tampilan cukup CI dan tinjauan sendiri |
| T4 Ubah, arsip, pulihkan | Versi usang 409; profil terarsip tidak bisa diubah; filter Terarsip | T2 | Risiko sedang |
| T5 Profil sendiri dan sakelar Bersedia | Scope own; ID orang lain 404; kolom lebih 400; WA lewat identity | T2 | Wajib independen (scope own) |
| T6 Ekspor | Halaman bercursor, CSV di browser, audit, perlindungan formula; ukur `rows_read` | T3 | Risiko sedang |
| T7 Impor | Parser dan pratinjau di browser; dry run dan simpan per potongan; hasil per baris; ukur `rows_written` | T2 | Wajib independen (tulis massal) |

## 15. Ditunda

Foto dan penyimpanan file (Phase 5), Excel, kolom tambahan, konfirmasi ulang 3 bulan, profil di landing page (Q-04, Phase 9), integrasi luar, deploy.
