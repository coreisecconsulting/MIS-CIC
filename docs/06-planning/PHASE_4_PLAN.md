# Rencana Phase 4 — Member, Klien, dan CRM

**Status:** proposed, menunggu persetujuan pemilik proyek · **Tanggal:** 24 Desember 2026

Merinci Phase 4 di [IMPLEMENTATION_ROADMAP](IMPLEMENTATION_ROADMAP.md) menjadi tugas kecil yang bisa ditinjau sendiri-sendiri. Cakupan, tabel, dan hak akses mengikuti dokumen yang sudah ada; yang baru di sini hanya pemecahan, urutan, dan keputusan yang diminta. **Belum ada kode yang ditulis.**

## 1. Tujuan dan cakupan

Calon klien masuk, dikualifikasi, dan ditindaklanjuti sampai akad, dengan satu sumber data.

| Termasuk | Tidak termasuk (fasenya) |
|---|---|
| Data Klien dengan empat kelompok data (FR-CLI-01) | Delegasi klien ke konsultan (6) |
| Tahap, papan CRM, follow up, penanda terlambat (FR-CRM-01) | Pengingat otomatis dan email (5) |
| Pendaftaran member dan Database Member (FR-MEM-01, 02) | Logo usaha dan folder Drive (5) |
| Pengajuan konsultasi dari portal | Jadwal dan shift (8), hasil dan progres portal (9) |
| Kartu angka dasar di Beranda | Peta dan tren (11), formulir per sumber (FR-CLI-04, 11), Pendampingan Lanjutan rutin (FR-CRM-02, 11) |

**Acceptance criteria roadmap:** pengajuan pertama membuat satu klien; papan dan portal menunjukkan tahap yang sama; konsultan tidak bisa membuka daftar klien.

## 2. Keputusan pemilik proyek

Jawaban singkat cukup, misalnya "setuju semua" atau "setuju, kecuali Q-22".

| # | Pertanyaan | Usulan | Menahan |
|---|---|---|---|
| Q-05, Q-28, ADR-0008 | Daftar tahap klien dan kolom papan | Satu daftar 11 tahap seperti tabel Q-05. "Selesai" keluar dari papan; "Pendampingan lanjutan" tahap tersendiri | P4-03 |
| Q-06 | Kota klien masuk kelompok data mana | Profil Usaha | P4-03 |
| Q-03 | QA dan Marketing melihat apa | QA tanpa kontak pemilik; Marketing tanpa omzet dan modal. Bila tidak dijawab, berlaku spesifikasi: keduanya melihat semua | P4-03 |
| Hak akses | Sel bertanda `*` untuk CRM, Member, dan Pengajuan di [matriks](../03-security/AUTHORIZATION_MATRIX.md) bagian 2 | Setujui seperti tertulis; nama izinnya di Bagian 3 | P4-03 |
| Q-14 | Isi 9 daftar pilihan profil klien: kepemilikan, bentuk usaha, masa usaha, skema imbalan, kejelasan tugas, pengelola harian, fase usaha, rentang omzet, sumber modal | Tim Pusat mengisi lewat menu Kategori. Semua isian itu opsional, jadi daftar kosong tidak menahan pekerjaan | Isi data, bukan kode |
| Q-22 | Marketing boleh mengarsipkan dan mengekspor klien | Mengarsipkan boleh; ekspor tidak | P4-06, P4-10 |
| Q-07 | Calon klien tanpa akun | Tidak ada formulir publik tanpa akun. Tim Pusat memasukkannya manual | P4-12 |
| Q-18 | Konsultan sekaligus klien dengan email sama | Tidak; perlu email lain (sesuai BR-04) | P4-12 |
| Q-36 (baru) | Teks persetujuan UU PDP dan pemilik teksnya | Belum bisa diusulkan; butuh teks resmi. Pendaftaran tidak dibuka tanpa itu | P4-12 |
| Q-37 (baru) | Layanan yang bisa diajukan member | Initial Business Check dan Pre-Assessment | P4-14 |
| Q-38 (baru) | Apakah Tim Pusat membuka rincian klien juga dicatat | Tidak; hanya konsultan (Phase 6). NFR-05 meminta akses klien tercatat, tanpa menyebut oleh siapa. Mencatat semua orang menambah tulisan D1 dan jarang dibaca | P4-04 |

Turnstile (penangkal robot, gratis) untuk P4-12 butuh dua kunci dari akun Cloudflare. Untuk uji lokal dipakai kunci uji resmi.

## 3. Rancangan bersama

**Modul.** Semuanya di modul `clients` baru, kecuali login member dan `consent_records` (identity), layanan (`programs`, bentuk ringan), dan kartu Beranda (`reporting`, hanya baca). `clients` memakai `identity`, `master-data`, dan `programs` lewat `public.ts`. Konsultan tidak bergantung pada modul ini.

**Izin baru** (cakupan `all`, kecuali disebut lain). Kolom yang tidak diizinkan tidak ikut di-`SELECT`, dan tidak bisa diisi oleh orang yang tidak boleh melihatnya, seperti pada konsultan.

| Izin | Super Admin | Manajemen | Operasional | QA | Marketing | Konsultan |
|---|---|---|---|---|---|---|
| `clients.read` | ya | ya | ya | ya | ya | – |
| `clients.manage` | ya | ya | ya | – | ya | – |
| `clients.identity.read` | ya | ya | ya | Q-03 | ya | – |
| `clients.performance.read` | ya | ya | ya | ya | Q-03 | – |
| `clients.crm.manage` (tahap dan follow up) | ya | ya | ya | – | ya | – |
| `clients.export` | ya | ya | ya | – | – | – |
| `members.read` | ya | ya | ya | – | ya | – |
| `members.manage` | ya | – | ya | – | ya | – |

Q-03 hanya mengubah baris pembagian izin, bukan kodenya. Member memakai peran sistem tersendiri dengan cakupan `own`, dan tidak pernah bisa memakai endpoint internal.

**Database.** Tabel mengikuti [DRAFT_SQL_SCHEMA](../02-database/DRAFT_SQL_SCHEMA.md) bagian 4, dalam tiga migration yang hanya menambah:

| Migration | Isi | Tugas |
|---|---|---|
| `0007_clients.sql` | crm_stages dan isinya, intake_sources, clients, client_stage_history, client_followups, izin klien | P4-03 |
| `0008_members.sql` | members, consent_records, peran dan izin member | P4-11, P4-12 |
| `0009_consultation_requests.sql` | programs, consultation_requests, `clients.member_id` | P4-14 |

`drive_folder_id`, `custom_fields_json`, `logo_file_id`, dan shift pilihan ditunda sampai fasenya. Kelompok pilihan baru hanya menambah nilai `set_key`.

**Dipakai ulang dari Phase 1–3:** DataTable, Toolbar, Dialog (termasuk panel samping), SearchField, FormField, StatusBadge, EmptyState; `useListParams`; `D1UnitOfWork` dan penjaga versi; `number_sequences`; `audit_logs`; wilayah; normalisasi email dan WA; pola daftar bercursor; ekspor bertanda tangan dan pelindung rumus.

**Batas paket gratis.** Papan memakai paling banyak 50 kartu per kolom, dibaca dalam satu batch lewat `ix_clients_stage`, dengan jumlah sebenarnya per kolom. Perkiraan tulis: 10 sampai 20 baris per klien baru; diukur di P4-04. Batas CPU 10 ms belum bisa dibuktikan sebelum deploy.

## 4. Tugas

Ukuran: **S** 5–10 menit, **M** 10–20 menit, **L** 20–35 menit waktu kerja Claude, termasuk test dan pemeriksaan di browser. Perkiraan dari laju tugas Phase 3; belum termasuk waktu tinjauan dan keputusan pemilik. Seluruhnya sekitar 3 sampai 5 jam.

Berlaku untuk semua tugas: test berhasil, input salah, tanpa login, peran salah, dan data di luar hak; `access.integration.test.ts` mencakup semua route baru; Chrome di 1280 dan 375 px; data fiktif; satu tugas satu Pull Request.

### P4-01 Perlindungan data pribadi untuk semua modul · M · **bisa dimulai tanpa keputusan**

- **Tujuan:** perlindungan yang dibangun dan ditinjau di Phase 3 berlaku juga untuk klien, tanpa disalin. Mencegah data satu akun tersimpan atau terlihat oleh akun lain.
- **Cakupan:** memindahkan, bukan menulis ulang. API: `sameActor` ke `platform/http`. Web: `useAuthorizationKey`, kunci pemulihan, `usePrivateRead`, `PRIVATE_DATA`, dan `useConsultantWrite` (menjadi `useGuardedWrite`) dari `features/consultants/api.ts` ke `session/`.
- **Database:** tidak ada. **Komponen baru:** tidak ada.
- **Selesai bila:** perilaku konsultan sama persis; semua test yang ada lulus tanpa diubah isinya, selain alamat impor; modul lain bisa memakainya tanpa mengimpor `consultants`.
- **Keamanan:** menyentuh `platform/` dan `session/`, jadi butuh tinjauan konteks baru. Persetujuan rencana ini mencakup izin mengubah keduanya.
- **Tergantung:** tidak ada. **Branch:** `feature/shared-private-data`.

### P4-02 Papan dan kartu angka · S · **bisa dimulai tanpa keputusan**

- **Tujuan:** komponen tampilan untuk papan CRM dan Beranda.
- **Cakupan:** memakai `KanbanBoard` yang sudah ada di `feature/kanban-board`, ditambah `StatCard` sesuai [COMPONENT_INVENTORY](../07-prototype/COMPONENT_INVENTORY.md).
- **Database, API, izin:** tidak ada.
- **Selesai bila:** bisa dipakai dengan papan ketik; rapi di 375 px; tidak mengenal nama tahap.
- **Tergantung:** tidak ada, tetapi sebaiknya digabung tepat sebelum P4-08 supaya tidak ada komponen tanpa pemakai. **Branch:** `feature/kanban-board`.

### P4-03 Fondasi klien · M

- **Tujuan:** tabel, tahap, dan aturan dasar yang dipakai semua layar klien.
- **Database:** migration `0007`.
- **Backend:** aturan tahap (urutan, kolom papan, status turunan), kelompok data, dan pembagian kolom per izin; 9 kelompok pilihan baru di Kategori. Belum ada endpoint klien.
- **Frontend:** kelompok baru di menu Kategori.
- **Selesai bila:** migration berjalan dari nol dan di atas data Phase 3; setiap tahap punya kolom papan dan langkah portal sesuai keputusan; pembagian izin diuji untuk ketujuh peran.
- **Test:** semua pasangan tahap; semua peran terhadap semua kelompok data.
- **Tergantung:** keputusan Q-03, Q-05, Q-06, Q-28, dan matriks. **Branch:** `feature/client-foundation`.

### P4-04 Tambah dan rincian klien · L

- **Tujuan:** Tim Pusat memasukkan calon klien dan melihat datanya di satu tempat.
- **Backend:** `POST /clients`, `GET /clients/{id}`, `GET /clients/form-options`. Kode `CIC-C-0001`, riwayat tahap pertama, dan audit dalam satu batch.
- **Frontend:** `ClientForm`, `ClientDetail` (panel samping), `FieldGroupSection`.
- **Keamanan:** kelompok data yang tidak diizinkan tidak ada di jawaban, bukan kosong. Konsultan mendapat 403.
- **Selesai bila:** mengirim ulang permintaan yang sama tidak membuat klien ganda; WA yang sudah ada diperingatkan, tidak ditolak, karena satu pemilik bisa punya beberapa usaha.
- **Tergantung:** P4-01, P4-03. **Branch:** `feature/client-create-detail`.

### P4-05 Daftar klien · M

- **Tujuan:** menemukan klien dengan cepat.
- **Backend:** `GET /clients` dengan cari, saring tahap, kelayakan, kota, PIC, dan arsip. Pencarian nama pemilik dan WA hanya untuk yang boleh melihatnya.
- **Frontend:** halaman Data Klien dengan jumlah per tahap, menu **Klien**.
- **Selesai bila:** saringan bertahan di alamat; QA tidak bisa menebak kontak lewat pencarian; rencana query memakai index.
- **Tergantung:** P4-04. **Branch:** `feature/client-list`.

### P4-06 Ubah, arsip, dan PIC · M

- **Tujuan:** data klien tetap benar dan punya penanggung jawab.
- **Backend:** `PATCH /clients/{id}`, arsip, pulihkan; PIC hanya akun Tim Pusat aktif.
- **Selesai bila:** dua orang menyimpan bersamaan tidak saling menimpa; isian yang tidak terlihat tidak ikut berubah atau terhapus; audit mencatat nama kolom saja.
- **Tergantung:** P4-05; Q-22 untuk arsip oleh Marketing. **Branch:** `feature/client-edit-archive`.

### P4-07 Pindah tahap · M

- **Tujuan:** satu tahap yang sama untuk papan, portal, dan laporan.
- **Backend:** `POST /clients/{id}/stage` dengan riwayat. Mundur dan "Tidak Lanjut" wajib beralasan. `proposeStageChange()` di `public.ts` ditunda sampai Phase 7 memakainya.
- **Frontend:** pemilih tahap dan riwayatnya di rincian, dengan konfirmasi untuk mundur.
- **Selesai bila:** dua perpindahan bersamaan hanya satu yang berhasil; riwayat dan tahap tidak pernah berbeda.
- **Tergantung:** P4-06. **Branch:** `feature/client-stage`.

### P4-08 Papan CRM · M

- **Tujuan:** melihat semua klien berjalan dan memajukannya.
- **Backend:** `GET /crm/board`, paling banyak 50 kartu per kolom dengan jumlah sebenarnya.
- **Frontend:** halaman CRM dengan `KanbanBoard`, empat `StatCard`, dan tombol **Maju** di kartu. Tidak memakai tarik-lepas, sesuai prototipe.
- **Selesai bila:** kartu tidak memuat kontak bagi yang tidak berhak; papan kosong dan kolom lebih dari 50 tampil benar.
- **Tergantung:** P4-02, P4-07. **Branch:** `feature/crm-board`.

### P4-09 Follow up · M

- **Tujuan:** tidak ada calon klien yang terlupa.
- **Backend:** `GET` dan `POST /clients/{id}/followups`; menyelesaikan satu follow up sekaligus membuat yang berikutnya dalam satu batch.
- **Frontend:** `FollowUpForm` di rincian; penanda "Belum di-follow up", "Terlambat", dan "Berikutnya" di papan dan daftar.
- **Selesai bila:** terlambat dihitung dengan tanggal WIB, diuji di sekitar tengah malam; QA tidak melihat catatan.
- **Tergantung:** P4-08. **Branch:** `feature/client-followups`.

### P4-10 Ekspor klien · M · opsional

- **Tujuan:** salinan data untuk Tim Pusat; ada di prototipe, tetapi tidak disebut di cakupan roadmap.
- **Cakupan:** memakai mesin ekspor konsultan yang sudah ditinjau. Tetap tidak boleh dipakai untuk pekerjaan sampai uji Excel dan pengukuran CPU lulus.
- **Usulan:** tunda sampai ada kebutuhan nyata. **Tergantung:** P4-05, Q-22. **Branch:** `feature/client-export`.

### P4-11 Pintu masuk member · L · **risiko tertinggi**

- **Tujuan:** member dan Tim Pusat masuk lewat pintu berbeda dan tidak pernah tertukar.
- **Database:** peran member di `0008`.
- **Backend:** pintu dipilih saat mulai login dan diikat ke tantangan OAuth; masa sesi member sendiri (Q-11); akun member ditolak di semua route internal, dan sebaliknya.
- **Frontend:** dua tab di halaman masuk; kerangka `/portal`. Akun contoh member untuk uji lokal.
- **Selesai bila:** mengganti pintu di tengah login ditolak; satu test memeriksa seluruh route internal terhadap sesi member.
- **Tergantung:** P4-01. **Butuh tinjauan konteks baru.** **Branch:** `feature/member-login`.

### P4-12 Pendaftaran member · L

- **Tujuan:** calon klien mendaftar sendiri tanpa menunggu persetujuan.
- **Backend:** `POST /public/members` sesudah login Google, dengan email terkunci; Turnstile; akun, profil, dan persetujuan dalam satu batch.
- **Frontend:** `JoinMemberForm`: data diri, domisili, usaha, persetujuan yang tidak dicentang dari awal. Tanpa logo.
- **Keamanan:** email yang sudah dipakai akun internal ditolak tanpa menyebut pemiliknya; versi teks persetujuan disimpan.
- **Selesai bila:** mengirim dua kali membuat satu akun; tanpa persetujuan tidak ada data tersimpan. Pendaftaran bisa ditutup lewat konfigurasi, dan **tertutup sampai teks resminya ada**.
- **Tergantung:** P4-11; Q-07, Q-18, Q-36. **Butuh tinjauan konteks baru.** **Branch:** `feature/member-registration`.

### P4-13 Database Member · M

- **Tujuan:** Tim Pusat melihat pendaftar dan menutup akun palsu.
- **Backend:** `GET /members`, `POST /members/{id}/disable`, dan mengaktifkan kembali. Menonaktifkan langsung mengakhiri sesinya.
- **Frontend:** halaman Member dengan cari dan saring provinsi, konfirmasi sebelum menonaktifkan.
- **Tergantung:** P4-12. **Branch:** `feature/member-database`.

### P4-14 Pengajuan konsultasi · L

- **Tujuan:** pengajuan member langsung menjadi klien di CRM.
- **Database:** migration `0009`.
- **Backend:** `GET` dan `POST /portal/requests`. Pengajuan pertama membuat satu klien di tahap awal; berikutnya memakai klien yang sama.
- **Frontend:** beranda dan pengajuan di portal dengan langkah saat ini, serta tanda pengajuan di rincian klien.
- **Keamanan:** pemilik diambil dari sesi; data member lain dijawab 404; portal tidak menampilkan catatan, kelayakan, atau follow up.
- **Selesai bila:** dua pengajuan bersamaan menghasilkan satu klien; portal dan papan menunjukkan tahap yang sama.
- **Tergantung:** P4-07, P4-12; Q-37. **Butuh tinjauan konteks baru.** **Branch:** `feature/consultation-requests`.

### P4-15 Kartu Beranda · S

- **Tujuan:** Tim Pusat langsung tahu yang perlu dikerjakan.
- **Backend:** `GET /dashboard/summary`: klien baru, belum di-follow up, terlambat, dan member baru, sesuai izin masing-masing. **Frontend:** `StatCard` yang membuka daftar tersaring.
- **Tergantung:** P4-09, P4-13. **Branch:** `feature/dashboard-summary`.

### P4-16 Tinjauan akhir dan UAT · M

- Tinjauan keamanan konteks baru atas seluruh fase, panduan UAT lokal, dan pembaruan dokumen. **Tergantung:** semua. **Branch:** `fix/phase-4-finalization`.

## 5. Urutan

```mermaid
flowchart LR
  A["P4-01 Perlindungan bersama"] --> D["P4-04 Tambah, rincian"]
  C["P4-03 Fondasi"] --> D --> E["P4-05 Daftar"] --> F["P4-06 Ubah"] --> G["P4-07 Tahap"] --> H["P4-08 Papan"] --> I["P4-09 Follow up"]
  B["P4-02 Komponen"] --> H
  A --> K["P4-11 Login member"] --> L["P4-12 Pendaftaran"] --> M["P4-13 Database Member"]
  L --> N["P4-14 Pengajuan"]
  G --> N
  I --> O["P4-15 Beranda"]
  M --> O
  O --> P["P4-16 Tinjauan, UAT"]
  N --> P
```

P4-03 sampai P4-09 sudah berguna tanpa member: Tim Pusat bisa menjalankan CRM dengan data yang dimasukkan sendiri. Jalur member bisa menyusul saat teks persetujuannya siap.

## 6. Hubungan dengan deploy yang tertunda

- `DEPLOY_DEVELOPMENT` tetap mati, jadi penggabungan Phase 4 tidak memasang apa pun.
- Deploy pertama nanti memasang **seluruh isi** `development` saat itu, termasuk pekerjaan dan migration Phase 4 yang sudah digabung. Karena itu setiap Pull Request harus utuh, dan menu baru hanya muncul bersama fitur yang selesai.
- Pemicu deploy bisa penggabungan apa pun ke `development` sesudah sakelarnya menyala. Tidak ada Pull Request yang perlu ditahan untuk itu.
- UAT Phase 3 tetap memakai versi terkunci di `D:\company\CIC-uat`, jadi tidak terganggu.
- Data klien sungguhan dilarang sampai Phase R, sama seperti data konsultan.

## 7. Risiko

| Risiko | Penanganan |
|---|---|
| Pemetaan tahap salah sesudah dipakai | Diputuskan sebelum P4-03; tahap disimpan sebagai data, jadi namanya bisa diubah tanpa memindahkan klien |
| Sesi member dipakai di dashboard internal | P4-11 terpisah, dengan test seluruh route |
| Pendaftaran publik disalahgunakan | Turnstile, email dari Google, dan sakelar tutup |
| Omzet atau kontak bocor lewat papan, pencarian, atau audit | Pembagian kolom di SQL dan test per peran di setiap tugas |
| Spesifikasi asli tidak ada di repository | Rencana ini memakai ringkasannya di REQUIREMENTS_ANALYSIS dan prototipe. Bila ada perbedaan, spesifikasi yang berlaku |
