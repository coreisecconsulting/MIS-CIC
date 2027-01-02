# Draft SQL Schema

**Status:** proposed · **Tanggal:** 22 Desember 2026

> **Draft dokumentasi.** SQL ini belum dijalankan di D1 dan bukan file migration. Sintaks, foreign key, dan beberapa constraint diperiksa di SQLite 3.55 sementara di memori, di luar komputer dan akun Cloudflare Anda. Kecocokan dengan D1 dibuktikan di Phase 1.
>
> **Tabel klien (bagian 4) sudah digantikan** `database/migrations/0007_clients.sql` (P4-03). Perbedaannya dicatat di [DATA_DICTIONARY](DATA_DICTIONARY.md).

Urutan di bawah mengikuti domain agar mudah dibaca. SQLite mengizinkan foreign key ke tabel yang dibuat belakangan, tetapi migration sebenarnya dipecah per fase; lihat [MIGRATION_STRATEGY](MIGRATION_STRATEGY.md).

## 1. Identity & Access

```sql
-- users: Satu baris per orang yang bisa login. Pemilik tunggal nama, email, dan nomor WA.
CREATE TABLE users (
  id TEXT PRIMARY KEY, -- UUIDv7 yang dibuat aplikasi
  realm TEXT NOT NULL CHECK (realm IN ('member','internal')), -- Pintu login: member, atau internal (Tim Pusat dan konsultan)
  email TEXT NOT NULL, -- Email Google sesuai input, untuk ditampilkan
  email_normalized TEXT NOT NULL UNIQUE, -- Email huruf kecil tanpa spasi; unik lintas realm
  google_sub TEXT UNIQUE, -- ID tetap akun Google; diisi pada login pertama
  full_name TEXT NOT NULL, -- Nama lengkap
  phone_e164 TEXT, -- Nomor WA format 62xxxxxxxxxx
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')), -- Akun disabled tidak bisa login
  disabled_reason TEXT, -- Alasan penonaktifan
  last_login_at INTEGER, -- Login terakhir
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);
CREATE UNIQUE INDEX ux_users_internal_phone ON users(phone_e164) WHERE realm = 'internal' AND phone_e164 IS NOT NULL;
CREATE INDEX ix_users_realm_name ON users(realm, full_name, id);

-- roles: Peran sistem yang bisa diatur Super Admin.
CREATE TABLE roles (
  id TEXT PRIMARY KEY, -- UUIDv7
  key TEXT NOT NULL UNIQUE, -- Kunci stabil, misalnya super_admin
  name TEXT NOT NULL, -- Nama tampilan
  is_central INTEGER NOT NULL DEFAULT 0 CHECK (is_central IN (0,1)), -- 1 bila termasuk Tim Pusat
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0,1)), -- 1 bila tidak boleh dihapus
  created_at INTEGER NOT NULL -- Waktu dibuat
);

-- role_permissions: Izin per peran beserta cakupan datanya. Katalog permission ada di kode.
CREATE TABLE role_permissions (
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE, -- Peran
  permission_key TEXT NOT NULL, -- Misalnya clients.read; divalidasi terhadap katalog di kode
  scope TEXT NOT NULL CHECK (scope IN ('all','province','assigned','own')), -- Cakupan baris data
  PRIMARY KEY (role_id, permission_key)
);

-- user_roles: Peran yang dimiliki pengguna internal.
CREATE TABLE user_roles (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Pengguna
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT, -- Peran
  province_code TEXT REFERENCES provinces(code), -- Provinsi untuk scope province (Koordinator Wilayah)
  granted_by TEXT REFERENCES users(id), -- Pemberi peran
  granted_at INTEGER NOT NULL, -- Waktu diberikan
  PRIMARY KEY (user_id, role_id)
);
CREATE INDEX ix_user_roles_role ON user_roles(role_id);

-- sessions: Sesi login. Disimpan di D1 agar pencabutan langsung berlaku.
CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY, -- SHA-256 dari token cookie; token asli tidak disimpan
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Pemilik sesi
  created_at INTEGER NOT NULL, -- Waktu login
  last_seen_at INTEGER NOT NULL, -- Diperbarui paling sering tiap 15 menit
  expires_at INTEGER NOT NULL, -- Batas mutlak sesi
  user_agent TEXT, -- Untuk daftar perangkat
  ip_hash TEXT, -- Hash alamat IP, bukan alamat asli
  revoked_at INTEGER -- Diisi saat logout atau dicabut
);
CREATE INDEX ix_sessions_user ON sessions(user_id, expires_at);

-- consent_records: Bukti persetujuan data pribadi (UU PDP), termasuk pencabutannya.
CREATE TABLE consent_records (
  id TEXT PRIMARY KEY, -- UUIDv7
  user_id TEXT REFERENCES users(id), -- Subjek yang punya akun
  client_id TEXT REFERENCES clients(id), -- Subjek calon klien tanpa akun
  purpose TEXT NOT NULL CHECK (purpose IN ('service_processing','public_profile','marketing')), -- Tujuan pemrosesan
  policy_version TEXT NOT NULL, -- Versi teks kebijakan yang disetujui
  granted_at INTEGER NOT NULL, -- Waktu setuju
  withdrawn_at INTEGER, -- Waktu ditarik
  CHECK (user_id IS NOT NULL OR client_id IS NOT NULL)
);
CREATE INDEX ix_consents_user ON consent_records(user_id, purpose);
CREATE INDEX ix_consents_client ON consent_records(client_id, purpose);
```

## 2. Master Data & Configuration

```sql
-- provinces: 38 provinsi Indonesia.
CREATE TABLE provinces (
  code TEXT PRIMARY KEY, -- Kode wilayah dua digit
  name TEXT NOT NULL UNIQUE, -- Nama provinsi
  sort_order INTEGER NOT NULL DEFAULT 0 -- Urutan tampilan
);

-- cities: Kota dan kabupaten.
CREATE TABLE cities (
  code TEXT PRIMARY KEY, -- Kode wilayah empat digit
  province_code TEXT NOT NULL REFERENCES provinces(code), -- Provinsi induk
  name TEXT NOT NULL, -- Nama kota atau kabupaten
  UNIQUE (province_code, name)
);

-- master_options: Semua daftar pilihan yang bisa diatur: expertise, sektor, angkatan, omzet, dan lainnya.
CREATE TABLE master_options (
  id TEXT PRIMARY KEY, -- UUIDv7
  set_key TEXT NOT NULL, -- Kelompok pilihan, misalnya expertise
  code TEXT NOT NULL, -- Kode stabil di dalam kelompok
  label TEXT NOT NULL, -- Teks tampilan
  parent_option_id TEXT REFERENCES master_options(id), -- Misalnya angkatan milik asal kelas
  sort_order INTEGER NOT NULL DEFAULT 0, -- Urutan tampilan
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)), -- Pilihan lama dinonaktifkan, bukan dihapus
  version INTEGER NOT NULL DEFAULT 1, -- Optimistic locking
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  UNIQUE (set_key, code)
);
CREATE UNIQUE INDEX ux_master_options_label ON master_options(set_key, label COLLATE NOCASE);
CREATE INDEX ix_master_options_order ON master_options(set_key, sort_order, id);

-- app_settings: Konfigurasi aplikasi: landing page, bobot peta, pengingat, template email.
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY, -- Misalnya landing atau reminders
  value_json TEXT NOT NULL CHECK (json_valid(value_json)), -- Isi konfigurasi, divalidasi schema di aplikasi
  version INTEGER NOT NULL DEFAULT 1, -- Optimistic locking
  updated_by TEXT REFERENCES users(id), -- Pengubah terakhir
  updated_at INTEGER NOT NULL -- Waktu diubah
);

-- custom_field_definitions: Definisi kolom tambahan. Nilainya disimpan di custom_fields_json pada tabel pemilik.
CREATE TABLE custom_field_definitions (
  id TEXT PRIMARY KEY, -- UUIDv7; menjadi kunci di JSON
  entity_type TEXT NOT NULL CHECK (entity_type IN ('consultant','client')), -- Modul pemilik
  key TEXT NOT NULL, -- Kunci stabil
  label TEXT NOT NULL, -- Nama kolom di layar dan template impor
  data_type TEXT NOT NULL CHECK (data_type IN ('text','number','date','select','multi_select','boolean','url','file')), -- Tipe nilai
  option_set_key TEXT, -- Kelompok master_options untuk tipe pilihan
  field_group TEXT NOT NULL, -- Kelompok data; menentukan hak lihat saat delegasi
  is_required INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0,1)), -- Wajib diisi
  is_filterable INTEGER NOT NULL DEFAULT 0 CHECK (is_filterable IN (0,1)), -- Boleh dipakai filter
  sort_order INTEGER NOT NULL DEFAULT 0, -- Urutan tampilan
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)), -- Dinonaktifkan tanpa menghapus nilai lama
  created_at INTEGER NOT NULL, -- Waktu dibuat
  UNIQUE (entity_type, key)
);

-- saved_filters: Filter tabel yang disimpan pengguna.
CREATE TABLE saved_filters (
  id TEXT PRIMARY KEY, -- UUIDv7
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Pemilik
  module_key TEXT NOT NULL, -- Modul tabel
  name TEXT NOT NULL, -- Nama filter
  query_json TEXT NOT NULL CHECK (json_valid(query_json)), -- Parameter filter
  created_at INTEGER NOT NULL, -- Waktu dibuat
  UNIQUE (user_id, module_key, name)
);

-- number_sequences: Penghitung nomor urut untuk semua kode.
CREATE TABLE number_sequences (
  scope_key TEXT PRIMARY KEY, -- Misalnya project:2026 atau minutes:DB:2026
  last_value INTEGER NOT NULL CHECK (last_value > 0) -- Nomor terakhir yang dipakai
);
```

## 3. Consultants

```sql
-- consultants: Profil konsultan. Nama, email, dan WA ada di users.
CREATE TABLE consultants (
  id TEXT PRIMARY KEY, -- UUIDv7
  code TEXT NOT NULL UNIQUE, -- CIC-K-0001
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id), -- Akun login, satu banding satu
  nickname TEXT NOT NULL, -- Nama panggilan
  gender TEXT NOT NULL CHECK (gender IN ('male','female')), -- Jenis kelamin
  city_code TEXT NOT NULL REFERENCES cities(code), -- Domisili; provinsi diturunkan dari sini
  class_origin_option_id TEXT NOT NULL REFERENCES master_options(id), -- AKBS atau kelas CORe ISEC
  cohort_option_id TEXT NOT NULL REFERENCES master_options(id), -- Angkatan atau batch
  current_activity TEXT, -- Aktivitas saat ini
  joined_on TEXT NOT NULL, -- Tanggal bergabung (YYYY-MM-DD)
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0,1)), -- Bersedia menerima pekerjaan baru
  availability_confirmed_at INTEGER NOT NULL, -- Konfirmasi ketersediaan terakhir
  availability_prompted_at INTEGER, -- Waktu diminta konfirmasi ulang
  photo_file_id TEXT REFERENCES files(id), -- Foto profil aktif
  is_hidden_on_landing INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden_on_landing IN (0,1)), -- Disembunyikan Tim Pusat
  personal_meeting_url TEXT, -- Link Zoom milik konsultan (cadangan)
  internal_notes TEXT, -- Catatan internal; hanya Tim Pusat
  custom_fields_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(custom_fields_json)), -- Nilai kolom tambahan
  archived_at INTEGER, -- Soft delete
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);
CREATE INDEX ix_consultants_city ON consultants(city_code) WHERE archived_at IS NULL;
CREATE INDEX ix_consultants_cohort ON consultants(cohort_option_id) WHERE archived_at IS NULL;
CREATE INDEX ix_consultants_available ON consultants(is_available, joined_on) WHERE archived_at IS NULL;

-- consultant_options: Expertise dan sektor usaha konsultan. Jenisnya diketahui dari set_key pilihan.
CREATE TABLE consultant_options (
  consultant_id TEXT NOT NULL REFERENCES consultants(id) ON DELETE CASCADE, -- Konsultan
  option_id TEXT NOT NULL REFERENCES master_options(id), -- Pilihan expertise atau sektor
  PRIMARY KEY (consultant_id, option_id)
);
CREATE INDEX ix_consultant_options_option ON consultant_options(option_id, consultant_id);

-- consultant_service_areas: Wilayah tugas konsultan.
CREATE TABLE consultant_service_areas (
  consultant_id TEXT NOT NULL REFERENCES consultants(id) ON DELETE CASCADE, -- Konsultan
  province_code TEXT NOT NULL REFERENCES provinces(code), -- Provinsi yang bisa dilayani
  PRIMARY KEY (consultant_id, province_code)
);
CREATE INDEX ix_service_areas_province ON consultant_service_areas(province_code);
```

## 4. Members, Clients & CRM

```sql
-- members: Profil pendaftar umum dari landing page.
CREATE TABLE members (
  id TEXT PRIMARY KEY, -- UUIDv7
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id), -- Akun login, satu banding satu
  list_key TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(16)))) CHECK (length(list_key) = 32 AND list_key NOT GLOB '*[^0-9a-f]*'), -- Kunci urutan acak; tidak memuat waktu daftar, tidak bisa diubah
  city_code TEXT NOT NULL REFERENCES cities(code), -- Kota atau kabupaten
  district_name TEXT NOT NULL, -- Kecamatan, teks bebas
  business_name TEXT NOT NULL, -- Nama bisnis saat mendaftar
  business_sector_option_id TEXT NOT NULL REFERENCES master_options(id), -- Jenis bisnis
  business_address TEXT, -- Alamat usaha
  logo_file_id TEXT REFERENCES files(id), -- Logo usaha
  created_at INTEGER NOT NULL, -- Tanggal daftar
  updated_at INTEGER NOT NULL -- Waktu diubah
);
CREATE INDEX ix_members_city ON members(city_code);
CREATE INDEX ix_members_created ON members(created_at);

-- crm_stages: Tahap klien kanonik. Papan CRM dan garis progres portal hanya proyeksi dari tabel ini.
CREATE TABLE crm_stages (
  id TEXT PRIMARY KEY, -- UUIDv7
  key TEXT NOT NULL UNIQUE, -- Kunci stabil, misalnya follow_up
  label TEXT NOT NULL, -- Nama untuk Tim Pusat
  board_column_key TEXT NOT NULL, -- Kolom papan CRM (4.13)
  portal_step_key TEXT, -- Langkah di portal member (4.18); NULL bila tidak ditampilkan
  client_status TEXT NOT NULL CHECK (client_status IN ('prospect','client','active','completed','lost')), -- Status turunan
  sort_order INTEGER NOT NULL, -- Urutan
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)) -- Tahap aktif
);

-- intake_sources: Kode sumber pendaftaran: formulir, konsultan, event, WA.
CREATE TABLE intake_sources (
  id TEXT PRIMARY KEY, -- UUIDv7
  code TEXT NOT NULL UNIQUE, -- Kode di link, misalnya ref-andi
  label TEXT NOT NULL, -- Nama sumber
  kind TEXT NOT NULL CHECK (kind IN ('form','consultant','event','whatsapp','member_account','other')), -- Jenis sumber
  consultant_id TEXT REFERENCES consultants(id), -- Pemberi referral
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)) -- Link masih berlaku
);

-- clients: Usaha calon klien atau klien. Kolom dibagi empat kelompok delegasi.
CREATE TABLE clients (
  id TEXT PRIMARY KEY, -- UUIDv7
  code TEXT NOT NULL UNIQUE, -- CIC-C-0001
  member_id TEXT UNIQUE REFERENCES members(id), -- Akun member pemilik; NULL bila belum punya akun
  owner_name TEXT NOT NULL, -- [identity] Nama owner
  owner_phone_e164 TEXT, -- [identity] Nomor WA owner
  owner_email TEXT, -- [identity] Email owner
  owner_position TEXT, -- [identity] Jabatan di bisnis
  business_name TEXT NOT NULL, -- [business] Nama bisnis
  ownership_option_id TEXT REFERENCES master_options(id), -- [business] Kepemilikan usaha
  sector_option_id TEXT REFERENCES master_options(id), -- [business] Bidang usaha
  legal_form_option_id TEXT REFERENCES master_options(id), -- [business] Bentuk usaha
  business_age_option_id TEXT REFERENCES master_options(id), -- [business] Masa usaha
  city_code TEXT REFERENCES cities(code), -- [business] Lokasi; tidak ada di 4.4 tetapi dibutuhkan filter dan peta
  business_address TEXT, -- [business] Alamat usaha
  employee_count INTEGER CHECK (employee_count >= 0), -- [business] Jumlah karyawan
  branch_count INTEGER CHECK (branch_count >= 0), -- [business] Jumlah cabang
  pay_scheme_option_id TEXT REFERENCES master_options(id), -- [operations] Skema imbalan karyawan
  duty_clarity_option_id TEXT REFERENCES master_options(id), -- [operations] Kejelasan tugas
  daily_manager_option_id TEXT REFERENCES master_options(id), -- [operations] Pengelola harian
  business_model TEXT, -- [performance] Model bisnis singkat
  operating_phase_option_id TEXT REFERENCES master_options(id), -- [performance] Masa operasional
  revenue_range_option_id TEXT REFERENCES master_options(id), -- [performance] Rentang omzet
  capital_source_option_id TEXT REFERENCES master_options(id), -- [performance] Sumber modal
  crm_stage_id TEXT NOT NULL REFERENCES crm_stages(id), -- [system] Tahap kanonik saat ini
  qualification TEXT NOT NULL DEFAULT 'needs_data' CHECK (qualification IN ('qualified','not_qualified','needs_data')), -- [system] Kelayakan
  lost_reason TEXT, -- [system] Alasan tidak lanjut
  intake_source_id TEXT REFERENCES intake_sources(id), -- [system] Sumber pendaftaran
  pic_user_id TEXT REFERENCES users(id), -- [system] PIC pusat
  drive_folder_id TEXT, -- [system] ID folder klien di Google Drive
  custom_fields_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(custom_fields_json)), -- Nilai kolom tambahan
  archived_at INTEGER, -- Soft delete
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);
CREATE INDEX ix_clients_stage ON clients(crm_stage_id, created_at) WHERE archived_at IS NULL;
CREATE INDEX ix_clients_pic ON clients(pic_user_id) WHERE archived_at IS NULL;
CREATE INDEX ix_clients_created ON clients(created_at) WHERE archived_at IS NULL;
CREATE INDEX ix_clients_phone ON clients(owner_phone_e164);

-- client_stage_history: Riwayat perpindahan tahap klien.
CREATE TABLE client_stage_history (
  id TEXT PRIMARY KEY, -- UUIDv7
  client_id TEXT NOT NULL REFERENCES clients(id), -- Klien
  from_stage_id TEXT REFERENCES crm_stages(id), -- Tahap asal; NULL saat dibuat
  to_stage_id TEXT NOT NULL REFERENCES crm_stages(id), -- Tahap tujuan
  reason TEXT, -- Alasan atau catatan
  changed_by TEXT REFERENCES users(id), -- Pelaku; NULL bila sistem
  changed_at INTEGER NOT NULL -- Waktu pindah
);
CREATE INDEX ix_client_stage_history ON client_stage_history(client_id, changed_at);

-- client_followups: Catatan follow up dan pengingat berikutnya.
CREATE TABLE client_followups (
  id TEXT PRIMARY KEY, -- UUIDv7
  client_id TEXT NOT NULL REFERENCES clients(id), -- Klien
  channel TEXT CHECK (channel IN ('whatsapp','phone','video','in_person','email')), -- Kanal; NULL bila belum dilakukan
  pic_user_id TEXT NOT NULL REFERENCES users(id), -- Penanggung jawab
  due_on TEXT NOT NULL, -- Tanggal jatuh tempo (WIB)
  done_at INTEGER, -- Waktu dilakukan; NULL berarti masih terbuka
  summary TEXT, -- Ringkasan hasil
  next_action TEXT, -- Tindak lanjut berikutnya
  no_next_reason TEXT, -- Alasan tanpa jadwal berikutnya
  stopped_at INTEGER, -- Dihentikan karena kliennya berhenti
  created_by TEXT REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL -- Waktu dibuat
);
CREATE UNIQUE INDEX ux_followups_active ON client_followups(client_id) WHERE done_at IS NULL AND stopped_at IS NULL;
CREATE INDEX ix_followups_due ON client_followups(due_on) WHERE done_at IS NULL AND stopped_at IS NULL;
CREATE INDEX ix_followups_client ON client_followups(client_id, due_on);
CREATE INDEX ix_followups_open ON client_followups(pic_user_id, due_on) WHERE done_at IS NULL;

-- client_delegations: Izin konsultan membuka satu klien, terikat pada satu proyek.
CREATE TABLE client_delegations (
  id TEXT PRIMARY KEY, -- UUIDv7
  client_id TEXT NOT NULL REFERENCES clients(id), -- Klien yang dibuka
  user_id TEXT NOT NULL REFERENCES users(id), -- Penerima delegasi
  project_id TEXT NOT NULL REFERENCES projects(id), -- Alasan akses; akses mati saat proyek selesai
  granted_by TEXT NOT NULL REFERENCES users(id), -- Pemberi izin
  granted_at INTEGER NOT NULL, -- Waktu diberikan
  expires_at INTEGER, -- Batas waktu opsional
  revoked_at INTEGER, -- Waktu dicabut
  revoked_by TEXT REFERENCES users(id), -- Pencabut; NULL bila otomatis
  revoke_reason TEXT -- Alasan pencabutan
);
CREATE UNIQUE INDEX ux_delegations_active ON client_delegations(user_id, client_id, project_id) WHERE revoked_at IS NULL;
CREATE INDEX ix_delegations_project ON client_delegations(project_id) WHERE revoked_at IS NULL;

-- client_delegation_groups: Kelompok data yang dicentang untuk satu delegasi.
CREATE TABLE client_delegation_groups (
  delegation_id TEXT NOT NULL REFERENCES client_delegations(id) ON DELETE CASCADE, -- Delegasi
  field_group TEXT NOT NULL CHECK (field_group IN ('identity','business','operations','performance')), -- Kelompok data yang boleh dilihat
  PRIMARY KEY (delegation_id, field_group)
);

-- consultation_requests: Pengajuan konsultasi dari portal member.
CREATE TABLE consultation_requests (
  id TEXT PRIMARY KEY, -- UUIDv7
  member_id TEXT NOT NULL REFERENCES members(id), -- Pengaju
  client_id TEXT NOT NULL REFERENCES clients(id), -- Data klien; dibuat pada pengajuan pertama
  program_id TEXT NOT NULL REFERENCES programs(id), -- Layanan yang dipilih
  needs_text TEXT NOT NULL, -- Kebutuhan klien
  preferred_on TEXT, -- Tanggal yang diinginkan
  preferred_shift_id TEXT REFERENCES consultation_shifts(id), -- Shift yang diinginkan
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','in_review','scheduled','closed','cancelled')), -- Status pengajuan
  idempotency_key TEXT NOT NULL UNIQUE, -- Mencegah kirim ganda
  created_at INTEGER NOT NULL, -- Waktu kirim
  updated_at INTEGER NOT NULL -- Waktu diubah
);
CREATE INDEX ix_requests_member ON consultation_requests(member_id, created_at);
CREATE INDEX ix_requests_status ON consultation_requests(status, created_at);

-- client_results: Hasil yang sengaja dibagikan ke klien di portal.
CREATE TABLE client_results (
  id TEXT PRIMARY KEY, -- UUIDv7
  client_id TEXT NOT NULL REFERENCES clients(id), -- Klien penerima
  submission_id TEXT NOT NULL REFERENCES assessment_submissions(id), -- Submission sumber; aplikasi mewajibkan sudah lolos QA
  title TEXT NOT NULL, -- Judul hasil
  summary TEXT NOT NULL, -- Ringkasan poin
  file_id TEXT REFERENCES files(id), -- PDF yang dibagikan
  published_by TEXT NOT NULL REFERENCES users(id), -- Pembagi
  published_at INTEGER NOT NULL, -- Waktu dibagikan
  withdrawn_at INTEGER -- Waktu ditarik kembali
);
CREATE INDEX ix_results_client ON client_results(client_id, published_at) WHERE withdrawn_at IS NULL;
```

## 5. Programs & Workflow Configuration

```sql
-- programs: Program layanan: IBC, Pre-Assessment, pendampingan, dan gabungannya nanti.
CREATE TABLE programs (
  id TEXT PRIMARY KEY, -- UUIDv7
  key TEXT NOT NULL UNIQUE, -- Kunci stabil, misalnya ibc
  name TEXT NOT NULL, -- Nama program
  is_requestable INTEGER NOT NULL DEFAULT 0 CHECK (is_requestable IN (0,1)), -- Bisa dipilih member
  has_assessment INTEGER NOT NULL DEFAULT 1 CHECK (has_assessment IN (0,1)), -- Memakai alur submit dan QA
  replaced_by_program_id TEXT REFERENCES programs(id), -- Program pengganti saat digabung
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)) -- Bisa dipakai untuk pekerjaan baru
);

-- program_versions: Versi alur dan checklist. Versi published tidak boleh diubah.
CREATE TABLE program_versions (
  id TEXT PRIMARY KEY, -- UUIDv7
  program_id TEXT NOT NULL REFERENCES programs(id), -- Program
  version_no INTEGER NOT NULL CHECK (version_no > 0), -- Nomor versi
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')), -- Status versi
  published_by TEXT REFERENCES users(id), -- Penerbit
  published_at INTEGER, -- Waktu terbit
  UNIQUE (program_id, version_no)
);
CREATE UNIQUE INDEX ux_program_published ON program_versions(program_id) WHERE status = 'published';

-- workflow_stages: Tahap di dalam satu versi program.
CREATE TABLE workflow_stages (
  id TEXT PRIMARY KEY, -- UUIDv7
  program_version_id TEXT NOT NULL REFERENCES program_versions(id) ON DELETE CASCADE, -- Versi program
  key TEXT NOT NULL, -- Kunci stabil, misalnya qa_review
  name TEXT NOT NULL, -- Nama tahap
  kind TEXT NOT NULL CHECK (kind IN ('work','submit','qa','revision','passed','delivery','done')), -- Perilaku tahap di aplikasi
  actor TEXT NOT NULL CHECK (actor IN ('central','consultant','qa','both')), -- Pelaku utama
  default_days INTEGER CHECK (default_days > 0), -- Tenggat bawaan dalam hari
  sort_order INTEGER NOT NULL, -- Urutan
  UNIQUE (program_version_id, key)
);

-- workflow_transitions: Perpindahan tahap yang diizinkan, termasuk putaran revisi.
CREATE TABLE workflow_transitions (
  from_stage_id TEXT NOT NULL REFERENCES workflow_stages(id) ON DELETE CASCADE, -- Tahap asal
  to_stage_id TEXT NOT NULL REFERENCES workflow_stages(id) ON DELETE CASCADE, -- Tahap tujuan
  PRIMARY KEY (from_stage_id, to_stage_id)
);

-- qa_checklist_items: Butir periksa QA per versi program.
CREATE TABLE qa_checklist_items (
  id TEXT PRIMARY KEY, -- UUIDv7
  program_version_id TEXT NOT NULL REFERENCES program_versions(id) ON DELETE CASCADE, -- Versi program
  label TEXT NOT NULL, -- Hal yang diperiksa
  guidance TEXT, -- Petunjuk pemeriksaan
  is_required INTEGER NOT NULL DEFAULT 1 CHECK (is_required IN (0,1)), -- Harus lolos agar hasil lolos
  sort_order INTEGER NOT NULL -- Urutan
);
CREATE INDEX ix_checklist_version ON qa_checklist_items(program_version_id, sort_order);
```

## 6. Assignments, Assessments & QA

```sql
-- assignments: Satu pekerjaan program di dalam satu proyek. Klien diketahui lewat proyek.
CREATE TABLE assignments (
  id TEXT PRIMARY KEY, -- UUIDv7
  code TEXT NOT NULL UNIQUE, -- CIC-P-2026-0001
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek induk
  program_version_id TEXT NOT NULL REFERENCES program_versions(id), -- Versi alur yang dikunci saat dibuat
  current_stage_id TEXT NOT NULL REFERENCES workflow_stages(id), -- Tahap saat ini
  stage_due_on TEXT, -- Tenggat tahap saat ini
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')), -- Status penugasan
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL, -- Waktu dibuat
  closed_at INTEGER, -- Waktu selesai atau batal
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);
CREATE INDEX ix_assignments_project ON assignments(project_id);
CREATE INDEX ix_assignments_stage ON assignments(status, current_stage_id, stage_due_on);

-- assignment_members: Konsultan utama dan pendamping untuk satu penugasan.
CREATE TABLE assignment_members (
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE, -- Penugasan
  project_member_id TEXT NOT NULL REFERENCES project_members(id), -- Anggota proyek
  role TEXT NOT NULL CHECK (role IN ('primary','support')), -- Utama atau pendamping
  PRIMARY KEY (assignment_id, project_member_id)
);
CREATE UNIQUE INDEX ux_assignment_primary ON assignment_members(assignment_id) WHERE role = 'primary';
CREATE INDEX ix_assignment_members_member ON assignment_members(project_member_id);

-- assignment_stage_history: Riwayat perpindahan tahap penugasan.
CREATE TABLE assignment_stage_history (
  id TEXT PRIMARY KEY, -- UUIDv7
  assignment_id TEXT NOT NULL REFERENCES assignments(id), -- Penugasan
  from_stage_id TEXT REFERENCES workflow_stages(id), -- Tahap asal
  to_stage_id TEXT NOT NULL REFERENCES workflow_stages(id), -- Tahap tujuan
  note TEXT, -- Catatan
  changed_by TEXT REFERENCES users(id), -- Pelaku
  changed_at INTEGER NOT NULL -- Waktu pindah
);
CREATE INDEX ix_assignment_history ON assignment_stage_history(assignment_id, changed_at);

-- assessment_submissions: Hasil kerja berversi. Baris tidak pernah ditimpa.
CREATE TABLE assessment_submissions (
  id TEXT PRIMARY KEY, -- UUIDv7
  assignment_id TEXT NOT NULL REFERENCES assignments(id), -- Penugasan
  version_no INTEGER NOT NULL CHECK (version_no > 0), -- Versi submit
  template_version_id TEXT REFERENCES document_versions(id), -- Versi template yang dipakai
  note TEXT, -- Catatan konsultan
  status TEXT NOT NULL DEFAULT 'awaiting_lead' CHECK (status IN ('awaiting_lead','in_qa','revision','passed')), -- Status pemeriksaan
  submitted_by TEXT NOT NULL REFERENCES users(id), -- Pengirim
  submitted_at INTEGER NOT NULL, -- Waktu kirim
  lead_approved_by TEXT REFERENCES users(id), -- Ketua yang menyetujui
  lead_approved_at INTEGER, -- Waktu disetujui ketua
  idempotency_key TEXT NOT NULL UNIQUE, -- Mencegah kirim ganda
  UNIQUE (assignment_id, version_no)
);
CREATE INDEX ix_submissions_queue ON assessment_submissions(status, submitted_at);

-- submission_files: File di dalam satu submission.
CREATE TABLE submission_files (
  submission_id TEXT NOT NULL REFERENCES assessment_submissions(id) ON DELETE CASCADE, -- Submission
  file_id TEXT NOT NULL REFERENCES files(id), -- File
  PRIMARY KEY (submission_id, file_id)
);

-- qa_reviews: Keputusan QA untuk satu submission.
CREATE TABLE qa_reviews (
  id TEXT PRIMARY KEY, -- UUIDv7
  submission_id TEXT NOT NULL UNIQUE REFERENCES assessment_submissions(id), -- Satu keputusan per submission
  reviewer_user_id TEXT NOT NULL REFERENCES users(id), -- Pemeriksa
  verdict TEXT NOT NULL CHECK (verdict IN ('passed','revision')), -- Hasil
  summary TEXT, -- Catatan umum
  reviewed_at INTEGER NOT NULL -- Waktu keputusan
);

-- qa_review_items: Hasil per butir periksa.
CREATE TABLE qa_review_items (
  review_id TEXT NOT NULL REFERENCES qa_reviews(id) ON DELETE CASCADE, -- Review
  checklist_item_id TEXT NOT NULL REFERENCES qa_checklist_items(id), -- Butir periksa
  result TEXT NOT NULL CHECK (result IN ('pass','fail','not_applicable')), -- Hasil butir
  note TEXT, -- Catatan butir
  PRIMARY KEY (review_id, checklist_item_id)
);
```

## 7. Project Workspace

```sql
-- projects: Ruang Proyek. Program dan tahap diturunkan dari assignments.
CREATE TABLE projects (
  id TEXT PRIMARY KEY, -- UUIDv7
  code TEXT NOT NULL UNIQUE, -- CIC-PRJ-2026-0001
  name TEXT NOT NULL, -- Nama proyek
  client_id TEXT NOT NULL REFERENCES clients(id), -- Klien
  status TEXT NOT NULL DEFAULT 'preparation' CHECK (status IN ('preparation','running','on_hold','completed','cancelled')), -- Status proyek
  starts_on TEXT, -- Tanggal mulai
  target_ends_on TEXT, -- Target selesai
  closed_at INTEGER, -- Waktu selesai atau batal; mematikan semua akses turunan
  drive_folder_id TEXT, -- ID folder proyek di Google Drive
  idempotency_key TEXT NOT NULL UNIQUE, -- Mencegah proyek ganda
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1, -- Optimistic locking
  CHECK (target_ends_on IS NULL OR starts_on IS NULL OR target_ends_on >= starts_on)
);
CREATE INDEX ix_projects_client ON projects(client_id);
CREATE INDEX ix_projects_status ON projects(status, created_at);

-- project_members: Peran di dalam proyek, terpisah dari peran sistem.
CREATE TABLE project_members (
  id TEXT PRIMARY KEY, -- UUIDv7
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek
  user_id TEXT NOT NULL REFERENCES users(id), -- Anggota
  project_role TEXT NOT NULL CHECK (project_role IN ('lead','pic','consultant','qa')), -- Peran proyek
  added_by TEXT NOT NULL REFERENCES users(id), -- Penambah
  joined_at INTEGER NOT NULL, -- Waktu masuk
  left_at INTEGER -- Waktu keluar; NULL berarti masih aktif
);
CREATE UNIQUE INDEX ux_project_member_active ON project_members(project_id, user_id) WHERE left_at IS NULL;
CREATE UNIQUE INDEX ux_project_lead_active ON project_members(project_id) WHERE project_role = 'lead' AND left_at IS NULL;
CREATE INDEX ix_project_members_user ON project_members(user_id) WHERE left_at IS NULL;

-- task_templates: Daftar tugas standar dari SOP.
CREATE TABLE task_templates (
  id TEXT PRIMARY KEY, -- UUIDv7
  program_id TEXT REFERENCES programs(id), -- Program terkait
  title TEXT NOT NULL, -- Judul tugas
  description TEXT, -- Rincian
  due_offset_days INTEGER, -- Tenggat sekian hari sejak proyek mulai
  sort_order INTEGER NOT NULL DEFAULT 0, -- Urutan
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)) -- Masih dipakai
);

-- project_tasks: Tugas di papan proyek.
CREATE TABLE project_tasks (
  id TEXT PRIMARY KEY, -- UUIDv7
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek
  title TEXT NOT NULL, -- Judul
  description TEXT, -- Rincian
  assignee_user_id TEXT REFERENCES users(id), -- Penanggung jawab; aplikasi memeriksa keanggotaan
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','in_progress','review','done')), -- Kolom papan
  due_on TEXT, -- Tenggat
  sort_order INTEGER NOT NULL DEFAULT 0, -- Urutan di papan
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  completed_at INTEGER, -- Waktu selesai
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);
CREATE INDEX ix_tasks_project ON project_tasks(project_id, status, sort_order);
CREATE INDEX ix_tasks_assignee_open ON project_tasks(assignee_user_id, due_on) WHERE status <> 'done';

-- task_comments: Komentar pada tugas.
CREATE TABLE task_comments (
  id TEXT PRIMARY KEY, -- UUIDv7
  task_id TEXT NOT NULL REFERENCES project_tasks(id) ON DELETE CASCADE, -- Tugas
  author_user_id TEXT NOT NULL REFERENCES users(id), -- Penulis
  body TEXT NOT NULL, -- Isi teks polos
  created_at INTEGER NOT NULL, -- Waktu dibuat
  deleted_at INTEGER -- Soft delete
);
CREATE INDEX ix_comments_task ON task_comments(task_id, created_at);

-- task_files: Lampiran tugas.
CREATE TABLE task_files (
  task_id TEXT NOT NULL REFERENCES project_tasks(id) ON DELETE CASCADE, -- Tugas
  file_id TEXT NOT NULL REFERENCES files(id), -- File
  PRIMARY KEY (task_id, file_id)
);
```

## 8. Scheduling, Meetings & Minutes

```sql
-- consultation_shifts: Definisi shift konsultasi (WIB).
CREATE TABLE consultation_shifts (
  id TEXT PRIMARY KEY, -- UUIDv7
  name TEXT NOT NULL, -- Misalnya Shift 1
  start_minute INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1439), -- Menit sejak 00.00 WIB
  end_minute INTEGER NOT NULL CHECK (end_minute BETWEEN 1 AND 1440), -- Menit selesai
  weekday INTEGER CHECK (weekday BETWEEN 1 AND 7), -- Khusus hari tertentu (5 = Jumat); NULL untuk semua hari
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)), -- Shift lama dinonaktifkan, bukan diubah
  sort_order INTEGER NOT NULL, -- Urutan
  CHECK (end_minute > start_minute)
);

-- consultant_availability: Shift yang dibuka konsultan pada tanggal tertentu.
CREATE TABLE consultant_availability (
  consultant_id TEXT NOT NULL REFERENCES consultants(id) ON DELETE CASCADE, -- Konsultan
  available_on TEXT NOT NULL, -- Tanggal (WIB)
  shift_id TEXT NOT NULL REFERENCES consultation_shifts(id), -- Shift
  PRIMARY KEY (consultant_id, available_on, shift_id)
);
CREATE INDEX ix_availability_day ON consultant_availability(available_on, shift_id);

-- meetings: Sesi konsultasi dan rapat proyek dalam satu tabel.
CREATE TABLE meetings (
  id TEXT PRIMARY KEY, -- UUIDv7
  kind TEXT NOT NULL CHECK (kind IN ('consultation','project','internal')), -- Jenis
  project_id TEXT REFERENCES projects(id), -- Proyek; wajib untuk kind project
  client_id TEXT REFERENCES clients(id), -- Klien untuk konsultasi awal sebelum ada proyek
  request_id TEXT REFERENCES consultation_requests(id), -- Pengajuan asal
  title TEXT NOT NULL, -- Judul
  agenda TEXT, -- Agenda
  starts_at INTEGER NOT NULL, -- Mulai
  ends_at INTEGER NOT NULL, -- Selesai
  shift_id TEXT REFERENCES consultation_shifts(id), -- Shift asal bila dijadwalkan lewat shift
  venue TEXT NOT NULL CHECK (venue IN ('zoom','google_meet','personal_link','in_person')), -- Tempat
  location_text TEXT, -- Alamat tatap muka
  join_url TEXT, -- Link rapat; hanya untuk peserta
  passcode TEXT, -- Kode sandi; hanya untuk peserta
  external_meeting_id TEXT, -- ID rapat Zoom
  calendar_event_id TEXT, -- ID event Google Calendar
  sync_status TEXT NOT NULL DEFAULT 'not_required' CHECK (sync_status IN ('not_required','pending','synced','failed')), -- Status sinkron ke Zoom dan Calendar
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','no_show','rescheduled','cancelled')), -- Status sesi
  outcome_note TEXT, -- Catatan singkat hasil
  chair_user_id TEXT REFERENCES users(id), -- Ketua rapat
  rescheduled_from_id TEXT REFERENCES meetings(id), -- Sesi sebelumnya
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL, -- Waktu dibuat
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1, -- Optimistic locking
  CHECK (ends_at > starts_at),
  CHECK (kind <> 'project' OR project_id IS NOT NULL),
  CHECK (kind <> 'consultation' OR client_id IS NOT NULL)
);
CREATE INDEX ix_meetings_start ON meetings(starts_at) WHERE status = 'scheduled';
CREATE INDEX ix_meetings_project ON meetings(project_id, starts_at);
CREATE INDEX ix_meetings_client ON meetings(client_id, starts_at);

-- meeting_participants: Undangan dan kehadiran.
CREATE TABLE meeting_participants (
  id TEXT PRIMARY KEY, -- UUIDv7
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE, -- Rapat
  user_id TEXT REFERENCES users(id), -- Peserta yang punya akun
  guest_name TEXT, -- Nama tamu tanpa akun
  guest_email TEXT, -- Email tamu tanpa akun
  attendance TEXT NOT NULL DEFAULT 'unknown' CHECK (attendance IN ('unknown','present','absent')), -- Kehadiran
  CHECK (user_id IS NOT NULL OR guest_email IS NOT NULL)
);
CREATE UNIQUE INDEX ux_participant_user ON meeting_participants(meeting_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX ux_participant_guest ON meeting_participants(meeting_id, guest_email) WHERE guest_email IS NOT NULL;
CREATE INDEX ix_participants_user ON meeting_participants(user_id, meeting_id);

-- booking_slots: Kunci slot 30 menit. Primary key inilah yang mencegah jadwal bentrok.
CREATE TABLE booking_slots (
  resource_key TEXT NOT NULL, -- user:<id> untuk orang, zoom:<host> untuk akun Zoom
  slot_start_at INTEGER NOT NULL CHECK (slot_start_at % 1800000 = 0), -- Awal slot 30 menit
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE, -- Rapat pemilik slot
  PRIMARY KEY (resource_key, slot_start_at)
);
CREATE INDEX ix_slots_meeting ON booking_slots(meeting_id);

-- meeting_minutes: Notulensi, satu per rapat.
CREATE TABLE meeting_minutes (
  id TEXT PRIMARY KEY, -- UUIDv7
  meeting_id TEXT NOT NULL UNIQUE REFERENCES meetings(id), -- Rapat
  invitation_no TEXT NOT NULL UNIQUE, -- 001/UND/DB/CIC/XII/2026
  category TEXT, -- Kategori untuk filter
  note_taker_user_id TEXT REFERENCES users(id), -- Notulen
  conclusion TEXT, -- Kesimpulan atau catatan tambahan
  filled_at INTEGER, -- Waktu pertama diisi; NULL berarti belum diisi
  updated_by TEXT REFERENCES users(id), -- Pengubah terakhir
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);

-- meeting_minute_items: Baris pembahasan notulensi.
CREATE TABLE meeting_minute_items (
  id TEXT PRIMARY KEY, -- UUIDv7
  minutes_id TEXT NOT NULL REFERENCES meeting_minutes(id) ON DELETE CASCADE, -- Notulensi
  sort_order INTEGER NOT NULL, -- Nomor baris
  discussion TEXT NOT NULL, -- Rincian pembahasan
  follow_up TEXT, -- Rencana tindak lanjut
  due_on TEXT, -- Batas waktu
  pic_user_id TEXT REFERENCES users(id), -- Penanggung jawab yang punya akun
  pic_name TEXT -- Penanggung jawab tanpa akun
);
CREATE INDEX ix_minute_items ON meeting_minute_items(minutes_id, sort_order);

-- meeting_minute_files: Foto dokumentasi rapat.
CREATE TABLE meeting_minute_files (
  minutes_id TEXT NOT NULL REFERENCES meeting_minutes(id) ON DELETE CASCADE, -- Notulensi
  file_id TEXT NOT NULL REFERENCES files(id), -- File foto
  PRIMARY KEY (minutes_id, file_id)
);
```

## 9. Project Finance

```sql
-- project_contracts: Nilai kontrak, dipisah dari projects agar hak aksesnya terpisah.
CREATE TABLE project_contracts (
  project_id TEXT PRIMARY KEY REFERENCES projects(id), -- Satu kontrak per proyek
  contract_value_idr INTEGER NOT NULL CHECK (contract_value_idr >= 0), -- Nilai kontrak dalam rupiah utuh
  scheme_note TEXT, -- Skema akad dan catatan
  updated_by TEXT NOT NULL REFERENCES users(id), -- Pengubah terakhir
  updated_at INTEGER NOT NULL, -- Waktu diubah
  version INTEGER NOT NULL DEFAULT 1 -- Optimistic locking
);

-- payment_installments: Termin pembayaran klien.
CREATE TABLE payment_installments (
  id TEXT PRIMARY KEY, -- UUIDv7
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek
  seq_no INTEGER NOT NULL CHECK (seq_no > 0), -- Termin ke-
  description TEXT, -- Keterangan
  amount_idr INTEGER NOT NULL CHECK (amount_idr > 0), -- Nominal
  due_on TEXT, -- Jatuh tempo
  status TEXT NOT NULL DEFAULT 'unbilled' CHECK (status IN ('unbilled','billed','paid')), -- Status termin
  paid_on TEXT, -- Tanggal lunas
  proof_file_id TEXT REFERENCES files(id), -- Bukti transfer
  updated_by TEXT NOT NULL REFERENCES users(id), -- Pengubah terakhir
  updated_at INTEGER NOT NULL, -- Waktu diubah
  UNIQUE (project_id, seq_no),
  CHECK (status <> 'paid' OR paid_on IS NOT NULL)
);
CREATE INDEX ix_installments_open ON payment_installments(status, due_on) WHERE status <> 'paid';

-- project_expenses: Biaya langsung proyek.
CREATE TABLE project_expenses (
  id TEXT PRIMARY KEY, -- UUIDv7
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek
  spent_on TEXT NOT NULL, -- Tanggal biaya
  description TEXT NOT NULL, -- Keterangan
  amount_idr INTEGER NOT NULL CHECK (amount_idr > 0), -- Nominal
  proof_file_id TEXT REFERENCES files(id), -- Bukti
  recorded_by TEXT NOT NULL REFERENCES users(id), -- Pencatat
  created_at INTEGER NOT NULL, -- Waktu dicatat
  voided_at INTEGER -- Dibatalkan, bukan dihapus
);
CREATE INDEX ix_expenses_project ON project_expenses(project_id, spent_on);

-- compensation_plans: Versi pembagian penghasilan. Perubahan selalu membuat versi baru.
CREATE TABLE compensation_plans (
  id TEXT PRIMARY KEY, -- UUIDv7
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek
  version_no INTEGER NOT NULL CHECK (version_no > 0), -- Versi
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','approved','rejected','superseded')), -- Status persetujuan
  basis_amount_idr INTEGER NOT NULL CHECK (basis_amount_idr >= 0), -- Dasar pembagian yang dibekukan pada versi ini
  institution_amount_idr INTEGER NOT NULL CHECK (institution_amount_idr >= 0), -- Porsi lembaga
  proposed_by TEXT NOT NULL REFERENCES users(id), -- Pengusul
  proposed_at INTEGER NOT NULL, -- Waktu diusulkan
  decided_by TEXT REFERENCES users(id), -- Pemutus
  decided_at INTEGER, -- Waktu diputuskan
  UNIQUE (project_id, version_no),
  CHECK (institution_amount_idr <= basis_amount_idr)
);
CREATE UNIQUE INDEX ux_plan_approved ON compensation_plans(project_id) WHERE status = 'approved';

-- compensation_allocations: Porsi setiap anggota di dalam satu versi pembagian.
CREATE TABLE compensation_allocations (
  id TEXT PRIMARY KEY, -- UUIDv7
  plan_id TEXT NOT NULL REFERENCES compensation_plans(id) ON DELETE CASCADE, -- Versi pembagian
  project_member_id TEXT NOT NULL REFERENCES project_members(id), -- Penerima
  share_bps INTEGER CHECK (share_bps BETWEEN 0 AND 10000), -- Persentase dalam basis poin; NULL bila nominal tetap
  amount_idr INTEGER NOT NULL CHECK (amount_idr >= 0), -- Nominal hasil hitung, rupiah utuh
  UNIQUE (plan_id, project_member_id)
);
CREATE INDEX ix_allocations_member ON compensation_allocations(project_member_id);

-- payouts: Pembayaran ke anggota. Status lunas dihitung dari jumlah baris ini.
CREATE TABLE payouts (
  id TEXT PRIMARY KEY, -- UUIDv7
  project_member_id TEXT NOT NULL REFERENCES project_members(id), -- Penerima
  amount_idr INTEGER NOT NULL CHECK (amount_idr > 0), -- Nominal
  paid_on TEXT NOT NULL, -- Tanggal bayar
  proof_file_id TEXT REFERENCES files(id), -- Bukti transfer
  recorded_by TEXT NOT NULL REFERENCES users(id), -- Pencatat
  created_at INTEGER NOT NULL, -- Waktu dicatat
  voided_at INTEGER, -- Dibatalkan, bukan dihapus
  void_reason TEXT, -- Alasan pembatalan
  idempotency_key TEXT NOT NULL UNIQUE -- Mencegah pembayaran tercatat ganda
);
CREATE INDEX ix_payouts_member ON payouts(project_member_id) WHERE voided_at IS NULL;
```

## 10. Files, Documents & Forms

```sql
-- files: Metadata file di Google Drive. Isi file tidak disimpan di D1.
CREATE TABLE files (
  id TEXT PRIMARY KEY, -- UUIDv7
  drive_file_id TEXT UNIQUE, -- ID file Drive; NULL selama unggahan belum selesai
  name TEXT NOT NULL, -- Nama file
  mime_type TEXT NOT NULL, -- Tipe hasil pemeriksaan server
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0), -- Ukuran
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','ready','deleted')), -- Status unggahan
  uploaded_by TEXT REFERENCES users(id), -- Pengunggah
  created_at INTEGER NOT NULL -- Waktu dibuat
);
CREATE INDEX ix_files_pending ON files(created_at) WHERE status = 'pending';

-- documents: Template, SOP, panduan, dan dokumen proyek.
CREATE TABLE documents (
  id TEXT PRIMARY KEY, -- UUIDv7
  kind TEXT NOT NULL CHECK (kind IN ('template','sop','qa_standard','compensation_guide','project')), -- Jenis
  title TEXT NOT NULL, -- Judul
  program_id TEXT REFERENCES programs(id), -- Program terkait untuk template
  project_id TEXT REFERENCES projects(id), -- Proyek untuk dokumen proyek
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL, -- Waktu dibuat
  archived_at INTEGER, -- Soft delete
  CHECK (kind <> 'project' OR project_id IS NOT NULL)
);
CREATE INDEX ix_documents_kind ON documents(kind, program_id) WHERE archived_at IS NULL;
CREATE INDEX ix_documents_project ON documents(project_id) WHERE archived_at IS NULL;

-- document_versions: Versi dokumen. Versi lama tetap tersimpan.
CREATE TABLE document_versions (
  id TEXT PRIMARY KEY, -- UUIDv7
  document_id TEXT NOT NULL REFERENCES documents(id), -- Dokumen
  version_no INTEGER NOT NULL CHECK (version_no > 0), -- Nomor versi
  file_id TEXT REFERENCES files(id), -- File Drive
  body_markdown TEXT, -- Isi teks untuk halaman panduan
  change_note TEXT, -- Catatan perubahan
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL, -- Waktu dibuat
  UNIQUE (document_id, version_no),
  CHECK (file_id IS NOT NULL OR body_markdown IS NOT NULL)
);

-- document_downloads: Riwayat unduhan template dan dokumen.
CREATE TABLE document_downloads (
  id INTEGER PRIMARY KEY, -- Nomor berurutan
  document_version_id TEXT NOT NULL REFERENCES document_versions(id), -- Versi yang diunduh
  user_id TEXT NOT NULL REFERENCES users(id), -- Pengunduh
  downloaded_at INTEGER NOT NULL -- Waktu unduh
);
CREATE INDEX ix_downloads_version ON document_downloads(document_version_id, downloaded_at);
CREATE INDEX ix_downloads_user ON document_downloads(user_id, downloaded_at);

-- drive_permissions: Izin folder Drive yang diberikan sistem, agar bisa dicabut dan dicocokkan ulang.
CREATE TABLE drive_permissions (
  id TEXT PRIMARY KEY, -- UUIDv7
  drive_folder_id TEXT NOT NULL, -- Folder Drive
  user_id TEXT NOT NULL REFERENCES users(id), -- Penerima
  project_id TEXT NOT NULL REFERENCES projects(id), -- Proyek yang menjadi alasan izin
  drive_permission_id TEXT, -- ID izin dari Google; NULL selama belum dibuat
  access_role TEXT NOT NULL CHECK (access_role IN ('reader','writer')), -- Tingkat izin
  state TEXT NOT NULL DEFAULT 'pending_grant' CHECK (state IN ('pending_grant','granted','pending_revoke','revoked')), -- Status sinkron
  updated_at INTEGER NOT NULL -- Waktu diubah
);
CREATE UNIQUE INDEX ux_drive_permission_live ON drive_permissions(drive_folder_id, user_id) WHERE state <> 'revoked';
CREATE INDEX ix_drive_permissions_project ON drive_permissions(project_id, state);

-- forms: Formulir publik atau formulir proyek.
CREATE TABLE forms (
  id TEXT PRIMARY KEY, -- UUIDv7
  title TEXT NOT NULL, -- Judul
  project_id TEXT REFERENCES projects(id), -- Proyek; kode proyek ikut otomatis
  public_token TEXT UNIQUE, -- Token acak untuk link publik
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed')), -- Status
  created_by TEXT NOT NULL REFERENCES users(id), -- Pembuat
  created_at INTEGER NOT NULL -- Waktu dibuat
);
CREATE INDEX ix_forms_project ON forms(project_id);

-- form_versions: Susunan pertanyaan per versi. Versi yang sudah punya jawaban tidak diubah.
CREATE TABLE form_versions (
  id TEXT PRIMARY KEY, -- UUIDv7
  form_id TEXT NOT NULL REFERENCES forms(id), -- Formulir
  version_no INTEGER NOT NULL CHECK (version_no > 0), -- Nomor versi
  schema_json TEXT NOT NULL CHECK (json_valid(schema_json)), -- Definisi pertanyaan
  created_at INTEGER NOT NULL, -- Waktu dibuat
  UNIQUE (form_id, version_no)
);

-- form_responses: Jawaban formulir.
CREATE TABLE form_responses (
  id TEXT PRIMARY KEY, -- UUIDv7
  form_version_id TEXT NOT NULL REFERENCES form_versions(id), -- Versi yang dijawab
  respondent_user_id TEXT REFERENCES users(id), -- Penjawab yang punya akun
  answers_json TEXT NOT NULL CHECK (json_valid(answers_json)), -- Jawaban
  submitted_at INTEGER NOT NULL, -- Waktu kirim
  idempotency_key TEXT NOT NULL UNIQUE -- Mencegah kirim ganda
);
CREATE INDEX ix_responses_version ON form_responses(form_version_id, submitted_at);
```

## 11. Notifications & Personal Productivity

```sql
-- notifications: Notifikasi lonceng per pengguna.
CREATE TABLE notifications (
  id TEXT PRIMARY KEY, -- UUIDv7
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Penerima
  type TEXT NOT NULL, -- Jenis, misalnya qa.revision
  title TEXT NOT NULL, -- Judul
  body TEXT, -- Isi tanpa data sensitif
  link_path TEXT, -- Halaman tujuan
  dedupe_key TEXT NOT NULL UNIQUE, -- Mencegah notifikasi ganda
  read_at INTEGER, -- Waktu dibaca
  created_at INTEGER NOT NULL -- Waktu dibuat
);
CREATE INDEX ix_notifications_user ON notifications(user_id, created_at);
CREATE INDEX ix_notifications_unread ON notifications(user_id) WHERE read_at IS NULL;

-- announcements: Pengumuman pusat.
CREATE TABLE announcements (
  id TEXT PRIMARY KEY, -- UUIDv7
  title TEXT NOT NULL, -- Judul
  body TEXT NOT NULL, -- Isi
  published_at INTEGER NOT NULL, -- Mulai tampil
  expires_at INTEGER, -- Berhenti tampil
  created_by TEXT NOT NULL REFERENCES users(id) -- Pembuat
);
CREATE INDEX ix_announcements_published ON announcements(published_at);

-- announcement_provinces: Provinsi sasaran. Tanpa baris berarti untuk semua konsultan.
CREATE TABLE announcement_provinces (
  announcement_id TEXT NOT NULL REFERENCES announcements(id) ON DELETE CASCADE, -- Pengumuman
  province_code TEXT NOT NULL REFERENCES provinces(code), -- Provinsi
  PRIMARY KEY (announcement_id, province_code)
);

-- personal_todos: Daftar kerja pribadi. Tugas proyek dan follow up digabung saat dibaca, tidak disalin.
CREATE TABLE personal_todos (
  id TEXT PRIMARY KEY, -- UUIDv7
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Pemilik
  title TEXT NOT NULL, -- Pekerjaan
  due_on TEXT, -- Tenggat
  done_at INTEGER, -- Waktu selesai
  created_at INTEGER NOT NULL -- Waktu dibuat
);
CREATE INDEX ix_todos_user ON personal_todos(user_id, done_at, due_on);
```

## 12. Operations, Integrations & Reporting

```sql
-- integration_jobs: Outbox untuk Drive, Calendar, Gmail, dan Zoom.
CREATE TABLE integration_jobs (
  id TEXT PRIMARY KEY, -- UUIDv7
  kind TEXT NOT NULL, -- Misalnya zoom.create_meeting
  dedupe_key TEXT NOT NULL UNIQUE, -- Satu efek per kejadian bisnis
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)), -- Data minimum; berisi ID, bukan data pribadi
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','succeeded','failed','dead')), -- Status
  attempts INTEGER NOT NULL DEFAULT 0, -- Jumlah percobaan
  next_attempt_at INTEGER NOT NULL, -- Kapan boleh dicoba lagi
  lease_until INTEGER, -- Batas klaim pekerja
  last_error TEXT, -- Kode kesalahan terakhir
  result_json TEXT, -- ID eksternal hasil pekerjaan
  created_at INTEGER NOT NULL, -- Waktu dibuat
  finished_at INTEGER -- Waktu selesai
);
CREATE INDEX ix_jobs_due ON integration_jobs(next_attempt_at) WHERE status IN ('pending','running','failed');

-- integration_tokens: Access token layanan yang masih berlaku, terenkripsi.
CREATE TABLE integration_tokens (
  provider TEXT PRIMARY KEY, -- google atau zoom
  access_token_enc TEXT NOT NULL, -- Token terenkripsi AES-GCM
  expires_at INTEGER NOT NULL -- Kedaluwarsa
);

-- import_jobs: Progres impor yang dikirim browser per potongan.
CREATE TABLE import_jobs (
  id TEXT PRIMARY KEY, -- UUIDv7
  entity_type TEXT NOT NULL CHECK (entity_type IN ('consultant','client')), -- Data yang diimpor
  file_name TEXT NOT NULL, -- Nama file sumber
  duplicate_mode TEXT NOT NULL CHECK (duplicate_mode IN ('skip','update')), -- Perlakuan data ganda
  total_rows INTEGER NOT NULL CHECK (total_rows >= 0), -- Jumlah baris
  next_chunk_no INTEGER NOT NULL DEFAULT 0, -- Potongan berikutnya; menolak potongan yang diulang
  created_count INTEGER NOT NULL DEFAULT 0, -- Baris dibuat
  updated_count INTEGER NOT NULL DEFAULT 0, -- Baris diperbarui
  skipped_count INTEGER NOT NULL DEFAULT 0, -- Baris dilewati
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','aborted')), -- Status
  created_by TEXT NOT NULL REFERENCES users(id), -- Pengimpor
  created_at INTEGER NOT NULL, -- Waktu mulai
  finished_at INTEGER -- Waktu selesai
);

-- daily_metrics: Angka harian untuk grafik tren dan landing page.
CREATE TABLE daily_metrics (
  metric_on TEXT NOT NULL, -- Tanggal (WIB)
  metric_key TEXT NOT NULL, -- Misalnya consultants.available
  dimension_key TEXT NOT NULL DEFAULT '', -- Misalnya kode provinsi
  value INTEGER NOT NULL, -- Nilai
  PRIMARY KEY (metric_key, dimension_key, metric_on)
);

-- audit_logs: Riwayat aktivitas. Hanya ditambah, tidak pernah diubah.
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY, -- Nomor berurutan
  occurred_at INTEGER NOT NULL, -- Waktu kejadian
  actor_user_id TEXT REFERENCES users(id), -- Pelaku; NULL bila sistem atau tamu
  action TEXT NOT NULL, -- Misalnya client.viewed
  entity_type TEXT NOT NULL, -- Jenis data
  entity_id TEXT, -- ID data
  project_id TEXT REFERENCES projects(id), -- Untuk tab Riwayat proyek
  metadata_json TEXT CHECK (metadata_json IS NULL OR json_valid(metadata_json)), -- Nama kolom yang berubah; nilai sensitif disamarkan
  request_id TEXT, -- Korelasi dengan log
  ip_hash TEXT -- Hash alamat IP
);
CREATE INDEX ix_audit_entity ON audit_logs(entity_type, entity_id, occurred_at);
CREATE INDEX ix_audit_project ON audit_logs(project_id, occurred_at) WHERE project_id IS NOT NULL;
CREATE INDEX ix_audit_actor ON audit_logs(actor_user_id, occurred_at);
```
