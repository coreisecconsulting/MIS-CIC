# Data Dictionary

**Status:** proposed · **Tanggal:** 22 Desember 2026

Dokumen ini dibuat dari [DRAFT_SQL_SCHEMA](DRAFT_SQL_SCHEMA.md), jadi keduanya selalu sama. Total **75 tabel**, 573 kolom, dan 161 foreign key.

**Konvensi:** `*_at` = INTEGER epoch milidetik UTC. `*_on` = TEXT `YYYY-MM-DD` dalam WIB. `*_idr` = INTEGER rupiah utuh. `*_bps` = basis poin (10000 = 100%). Boolean = INTEGER 0 atau 1. Kunci: PK = primary key, FK = foreign key, U = unik.

## Daftar tabel per domain

| Domain | Tabel |
|---|---|
| Identity & Access | [users](#users), [roles](#roles), [role_permissions](#role_permissions), [user_roles](#user_roles), [sessions](#sessions), [consent_records](#consent_records) |
| Master Data & Configuration | [provinces](#provinces), [cities](#cities), [master_options](#master_options), [app_settings](#app_settings), [custom_field_definitions](#custom_field_definitions), [saved_filters](#saved_filters), [number_sequences](#number_sequences) |
| Consultants | [consultants](#consultants), [consultant_options](#consultant_options), [consultant_service_areas](#consultant_service_areas) |
| Members, Clients & CRM | [members](#members), [crm_stages](#crm_stages), [intake_sources](#intake_sources), [clients](#clients), [client_stage_history](#client_stage_history), [client_followups](#client_followups), [client_delegations](#client_delegations), [client_delegation_groups](#client_delegation_groups), [consultation_requests](#consultation_requests), [client_results](#client_results) |
| Programs & Workflow Configuration | [programs](#programs), [program_versions](#program_versions), [workflow_stages](#workflow_stages), [workflow_transitions](#workflow_transitions), [qa_checklist_items](#qa_checklist_items) |
| Assignments, Assessments & QA | [assignments](#assignments), [assignment_members](#assignment_members), [assignment_stage_history](#assignment_stage_history), [assessment_submissions](#assessment_submissions), [submission_files](#submission_files), [qa_reviews](#qa_reviews), [qa_review_items](#qa_review_items) |
| Project Workspace | [projects](#projects), [project_members](#project_members), [task_templates](#task_templates), [project_tasks](#project_tasks), [task_comments](#task_comments), [task_files](#task_files) |
| Scheduling, Meetings & Minutes | [consultation_shifts](#consultation_shifts), [consultant_schedules](#consultant_schedules), [consultant_weekly_shifts](#consultant_weekly_shifts), [consultant_date_exceptions](#consultant_date_exceptions), [scheduling_closed_dates](#scheduling_closed_dates), [scheduling_settings](#scheduling_settings), [meetings](#meetings), [meeting_participants](#meeting_participants), [booking_slots](#booking_slots), [meeting_minutes](#meeting_minutes), [meeting_minute_items](#meeting_minute_items), [meeting_minute_files](#meeting_minute_files) |
| Project Finance | [project_contracts](#project_contracts), [payment_installments](#payment_installments), [project_expenses](#project_expenses), [compensation_plans](#compensation_plans), [compensation_allocations](#compensation_allocations), [payouts](#payouts) |
| Files, Documents & Forms | [files](#files), [documents](#documents), [document_versions](#document_versions), [document_downloads](#document_downloads), [drive_permissions](#drive_permissions), [forms](#forms), [form_versions](#form_versions), [form_responses](#form_responses) |
| Notifications & Personal Productivity | [notifications](#notifications), [announcements](#announcements), [announcement_provinces](#announcement_provinces), [personal_todos](#personal_todos) |
| Operations, Integrations & Reporting | [integration_jobs](#integration_jobs), [integration_tokens](#integration_tokens), [import_jobs](#import_jobs), [daily_metrics](#daily_metrics), [audit_logs](#audit_logs) |

## Identity & Access

### users

Satu baris per orang yang bisa login. Pemilik tunggal nama, email, dan nomor WA.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 yang dibuat aplikasi |
| realm | TEXT | tidak | - | - | Pintu login: member, atau internal (Tim Pusat dan konsultan). Nilai: `member`, `internal` |
| email | TEXT | tidak | - | - | Email Google sesuai input, untuk ditampilkan |
| email_normalized | TEXT | tidak | - | U | Email huruf kecil tanpa spasi; unik lintas realm |
| google_sub | TEXT | ya | - | U | ID tetap akun Google; diisi pada login pertama |
| full_name | TEXT | tidak | - | - | Nama lengkap |
| phone_e164 | TEXT | ya | - | U | Nomor WA format E.164 dengan tanda +, misalnya `+6281234567890`; kode negara apa pun. Diperiksa `phoneE164Schema` |
| status | TEXT | tidak | `'active'` | - | Akun disabled tidak bisa login. Nilai: `active`, `disabled` |
| disabled_reason | TEXT | ya | - | - | Alasan penonaktifan |
| last_login_at | INTEGER | ya | - | - | Login terakhir |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

unik (phone_e164) bila `realm = 'internal' AND phone_e164 IS NOT NULL`; index ix_users_realm_name (realm, full_name, id).

### roles

Peran sistem yang bisa diatur Super Admin.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| key | TEXT | tidak | - | U | Kunci stabil, misalnya super_admin |
| name | TEXT | tidak | - | - | Nama tampilan |
| is_central | INTEGER | tidak | `0` | - | 1 bila termasuk Tim Pusat |
| is_system | INTEGER | tidak | `0` | - | 1 bila tidak boleh dihapus |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

### role_permissions

Izin per peran beserta cakupan datanya. Katalog permission ada di kode.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| role_id | TEXT | tidak | - | PK, FK roles | Peran |
| permission_key | TEXT | tidak | - | PK | Misalnya clients.read; divalidasi terhadap katalog di kode |
| scope | TEXT | tidak | - | - | Cakupan baris data. Nilai: `all`, `province`, `assigned`, `own` |

### user_roles

Peran yang dimiliki pengguna internal.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| user_id | TEXT | tidak | - | PK, FK users | Pengguna |
| role_id | TEXT | tidak | - | PK, FK roles | Peran |
| province_code | TEXT | ya | - | FK provinces | Provinsi untuk scope province (Koordinator Wilayah) |
| granted_by | TEXT | ya | - | FK users | Pemberi peran |
| granted_at | INTEGER | tidak | - | - | Waktu diberikan |

index ix_user_roles_role (role_id).

### sessions

Sesi login. Disimpan di D1 agar pencabutan langsung berlaku.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id_hash | TEXT | tidak | - | PK | SHA-256 dari token cookie; token asli tidak disimpan |
| user_id | TEXT | tidak | - | FK users | Pemilik sesi |
| created_at | INTEGER | tidak | - | - | Waktu login |
| last_seen_at | INTEGER | tidak | - | - | Diperbarui paling sering tiap 15 menit |
| expires_at | INTEGER | tidak | - | - | Batas mutlak sesi |
| user_agent | TEXT | ya | - | - | Untuk daftar perangkat |
| ip_hash | TEXT | ya | - | - | Hash alamat IP, bukan alamat asli |
| revoked_at | INTEGER | ya | - | - | Diisi saat logout atau dicabut |

index ix_sessions_user (user_id, expires_at).

### consent_records

Bukti persetujuan data pribadi (UU PDP), termasuk pencabutannya.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| user_id | TEXT | ya | - | FK users | Subjek yang punya akun |
| client_id | TEXT | ya | - | FK clients | Subjek calon klien tanpa akun |
| purpose | TEXT | tidak | - | - | Tujuan pemrosesan. Nilai: `service_processing`, `public_profile`, `marketing` |
| policy_version | TEXT | tidak | - | - | Versi teks kebijakan yang disetujui |
| granted_at | INTEGER | tidak | - | - | Waktu setuju |
| withdrawn_at | INTEGER | ya | - | - | Waktu ditarik |

index ix_consents_client (client_id, purpose); index ix_consents_user (user_id, purpose).

## Master Data & Configuration

### provinces

38 provinsi Indonesia.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| code | TEXT | tidak | - | PK | Kode wilayah Kemendagri dua digit, misalnya `32`. Sumber: [regions/REGION_DATA.md](regions/REGION_DATA.md) |
| name | TEXT | tidak | - | U | Nama provinsi |
| sort_order | INTEGER | tidak | `0` | - | Urutan tampilan |

### cities

Kota dan kabupaten.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| code | TEXT | tidak | - | PK | Kode wilayah Kemendagri empat digit tanpa titik, misalnya `3201` untuk `32.01`; dua angka pertama = `province_code` |
| province_code | TEXT | tidak | - | FK provinces | Provinsi induk |
| name | TEXT | tidak | - | - | Nama kota atau kabupaten |

unik (province_code, name).

### master_options

Semua daftar pilihan yang bisa diatur: expertise, sektor, angkatan, omzet, dan lainnya.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| set_key | TEXT | tidak | - | - | Kelompok pilihan, misalnya expertise |
| code | TEXT | tidak | - | - | Kode stabil di dalam kelompok |
| label | TEXT | tidak | - | - | Teks tampilan |
| parent_option_id | TEXT | ya | - | FK master_options | Misalnya angkatan milik asal kelas |
| sort_order | INTEGER | tidak | `0` | - | Urutan tampilan |
| is_active | INTEGER | tidak | `1` | - | Pilihan lama dinonaktifkan, bukan dihapus |
| version | INTEGER | tidak | `1` | - | Optimistic locking |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |

unik (set_key, label); unik (set_key, code); index ix_master_options_order (set_key, sort_order, id).

### app_settings

Konfigurasi aplikasi: landing page, bobot peta, pengingat, template email.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| key | TEXT | tidak | - | PK | Misalnya landing atau reminders |
| value_json | TEXT | tidak | - | - | Isi konfigurasi, divalidasi schema di aplikasi |
| version | INTEGER | tidak | `1` | - | Optimistic locking |
| updated_by | TEXT | ya | - | FK users | Pengubah terakhir |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |

### custom_field_definitions

Definisi kolom tambahan. Nilainya disimpan di custom_fields_json pada tabel pemilik.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7; menjadi kunci di JSON |
| entity_type | TEXT | tidak | - | - | Modul pemilik. Nilai: `consultant`, `client` |
| key | TEXT | tidak | - | - | Kunci stabil |
| label | TEXT | tidak | - | - | Nama kolom di layar dan template impor |
| data_type | TEXT | tidak | - | - | Tipe nilai. Nilai: `text`, `number`, `date`, `select`, `multi_select`, `boolean`, `url`, `file` |
| option_set_key | TEXT | ya | - | - | Kelompok master_options untuk tipe pilihan |
| field_group | TEXT | tidak | - | - | Kelompok data; menentukan hak lihat saat delegasi |
| is_required | INTEGER | tidak | `0` | - | Wajib diisi |
| is_filterable | INTEGER | tidak | `0` | - | Boleh dipakai filter |
| sort_order | INTEGER | tidak | `0` | - | Urutan tampilan |
| is_active | INTEGER | tidak | `1` | - | Dinonaktifkan tanpa menghapus nilai lama |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

unik (entity_type, key).

### saved_filters

Filter tabel yang disimpan pengguna.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| user_id | TEXT | tidak | - | FK users | Pemilik |
| module_key | TEXT | tidak | - | - | Modul tabel |
| name | TEXT | tidak | - | - | Nama filter |
| query_json | TEXT | tidak | - | - | Parameter filter |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

unik (user_id, module_key, name).

### number_sequences

Penghitung nomor urut untuk semua kode.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| scope_key | TEXT | tidak | - | PK | Misalnya project:2026 atau minutes:DB:2026 |
| last_value | INTEGER | tidak | - | - | Nomor terakhir yang dipakai |

## Consultants

### consultants

Profil konsultan. Nama, email, dan WA ada di users.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| code | TEXT | tidak | - | U | CIC-K-0001 |
| user_id | TEXT | tidak | - | FK users, U | Akun login, satu banding satu |
| nickname | TEXT | tidak | - | - | Nama panggilan |
| gender | TEXT | tidak | - | - | Jenis kelamin. Nilai: `male`, `female` |
| city_code | TEXT | tidak | - | FK cities | Domisili; provinsi diturunkan dari sini |
| class_origin_option_id | TEXT | tidak | - | FK master_options | AKBS atau kelas CORe ISEC |
| cohort_option_id | TEXT | tidak | - | FK master_options | Angkatan atau batch |
| current_activity | TEXT | ya | - | - | Aktivitas saat ini |
| joined_on | TEXT | tidak | - | - | Tanggal bergabung (YYYY-MM-DD) |
| is_available | INTEGER | tidak | `1` | - | Bersedia menerima pekerjaan baru |
| availability_confirmed_at | INTEGER | tidak | - | - | Konfirmasi ketersediaan terakhir |
| availability_prompted_at | INTEGER | ya | - | - | Waktu diminta konfirmasi ulang |
| photo_file_id | TEXT | ya | - | FK files | Foto profil aktif. Belum ada di migration 0006; ditambahkan di Phase 5 |
| is_hidden_on_landing | INTEGER | tidak | `0` | - | Disembunyikan Tim Pusat. `0` berarti tampil otomatis selama tidak diarsipkan (Q-04, 31 Desember 2026) |
| personal_meeting_url | TEXT | ya | - | - | Link Zoom milik konsultan (cadangan) |
| internal_notes | TEXT | ya | - | - | Catatan internal; hanya Tim Pusat |
| custom_fields_json | TEXT | tidak | `'{}'` | - | Nilai kolom tambahan. Belum ada di migration 0006; ditambahkan bersama fitur kolom tambahan |
| archived_at | INTEGER | ya | - | - | Soft delete |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

index ix_consultants_available (is_available, joined_on) bila `archived_at IS NULL`; index ix_consultants_cohort (cohort_option_id) bila `archived_at IS NULL`; index ix_consultants_city (city_code) bila `archived_at IS NULL`.

### consultant_options

Expertise dan sektor usaha konsultan. Jenisnya diketahui dari set_key pilihan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| consultant_id | TEXT | tidak | - | PK, FK consultants | Konsultan |
| option_id | TEXT | tidak | - | PK, FK master_options | Pilihan expertise atau sektor |

index ix_consultant_options_option (option_id, consultant_id).

### consultant_service_areas

Wilayah tugas konsultan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| consultant_id | TEXT | tidak | - | PK, FK consultants | Konsultan |
| province_code | TEXT | tidak | - | PK, FK provinces | Provinsi yang bisa dilayani |

index ix_service_areas_province (province_code).

## Members, Clients & CRM

### members

Profil member. Dibuat minimal saat mendaftar dan dilengkapi bertahap, jadi kolom wilayah dan usaha boleh kosong sejak `0014`.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| user_id | TEXT | tidak | - | FK users, U | Akun login, satu banding satu |
| list_key | TEXT | tidak | acak | U | 32 heksadesimal acak untuk urutan kedua. Tidak memuat waktu, tidak bisa diubah, dan tidak pernah dikirim |
| city_code | TEXT | ya | - | FK cities | Kota atau kabupaten |
| district_name | TEXT | ya | - | - | Kecamatan, teks bebas |
| business_name | TEXT | ya | - | - | Nama bisnis, diisi saat mengajukan layanan |
| business_sector_option_id | TEXT | ya | - | FK master_options | Jenis bisnis |
| business_address | TEXT | ya | - | - | Alamat usaha |
| logo_file_id | TEXT | ya | - | FK files | Logo usaha |
| created_at | INTEGER | tidak | - | - | Tanggal daftar |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |

index ix_members_created (created_at); index ix_members_city (city_code).

### crm_board_columns

Kolom papan CRM. Nama dan urutannya bisa diatur Super Admin. Ditambah di migration `0007` (P4-03), karena rancangan awal tidak punya tempat menyimpannya.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| key | TEXT | tidak | - | PK | Kunci stabil, misalnya closing |
| label | TEXT | tidak | - | - | Nama kolom |
| sort_order | INTEGER | tidak | - | - | Urutan |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

### crm_stages

Tahap klien kanonik. Papan CRM dan garis progres portal hanya proyeksi dari tabel ini.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | Tetap, misalnya `stage-agreement`, supaya aturan di database bisa menyebutnya |
| key | TEXT | tidak | - | U | Kunci stabil, misalnya follow_up |
| label | TEXT | tidak | - | - | Nama untuk Tim Pusat |
| board_column_key | TEXT | ya | - | FK crm_board_columns | Kolom papan; NULL bila tidak tampil di papan aktif |
| portal_step_key | TEXT | ya | - | - | Langkah di portal member (4.18); NULL bila tidak ditampilkan |
| client_status | TEXT | tidak | - | - | Status turunan. Nilai: `prospect`, `client`, `active`, `completed`, `lost` |
| sort_order | INTEGER | tidak | - | - | Urutan |
| version | INTEGER | tidak | `1` | - | Optimistic locking. Kolom `is_active` di rancangan awal tidak dibuat, karena menambah atau menghapus tahap butuh perubahan kode |

Trigger menolak penambahan, penghapusan, dan perubahan `id`, `key`, `client_status`, `portal_step_key`, atau `sort_order` (`0007` dan `0009`). `label` dan `board_column_key` tetap bisa diatur. Isinya sama dengan `modules/clients/domain/stages.ts`, diperiksa test. Migration yang kelak menambah tahap harus melepas trigger `crm_stages_closed` lebih dulu.

### intake_sources

Kode sumber pendaftaran: formulir, konsultan, event, WA.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| code | TEXT | tidak | - | U | Kode di link, misalnya ref-andi |
| label | TEXT | tidak | - | - | Nama sumber |
| kind | TEXT | tidak | - | - | Jenis sumber. Nilai: `form`, `consultant`, `event`, `whatsapp`, `member_account`, `other` |
| consultant_id | TEXT | ya | - | FK consultants | Pemberi referral |
| is_active | INTEGER | tidak | `1` | - | Link masih berlaku |

### clients

Usaha calon klien atau klien. Pembagian kolom per izin mengikuti `modules/clients/domain/fields.ts` ([PHASE_4_PLAN](../06-planning/PHASE_4_PLAN.md) 2B), bukan label kelompok delegasi di bawah. `owner_email` dan `business_address` dari rancangan awal tidak dibuat, supaya data yang dikumpulkan sesedikit mungkin.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| code | TEXT | tidak | - | U | CIC-C-0001 |
| member_id | TEXT | ya | - | FK members, U | Akun member pemilik; NULL bila belum punya akun. Belum ada di `0007`; ditambahkan bersama P4-14 |
| owner_name | TEXT | tidak | - | - | [identity] Nama owner |
| owner_phone_e164 | TEXT | tidak | - | - | [identitas] Nomor WA owner. Boleh sama untuk beberapa usaha |
| owner_position | TEXT | ya | - | - | [identity] Jabatan di bisnis |
| business_name | TEXT | tidak | - | - | [business] Nama bisnis |
| ownership_option_id | TEXT | ya | - | FK master_options | [business] Kepemilikan usaha |
| sector_option_id | TEXT | ya | - | FK master_options | [business] Bidang usaha |
| legal_form_option_id | TEXT | ya | - | FK master_options | [business] Bentuk usaha |
| business_age_option_id | TEXT | ya | - | FK master_options | [business] Masa usaha |
| city_code | TEXT | ya | - | FK cities | [business] Lokasi; tidak ada di 4.4 tetapi dibutuhkan filter dan peta |
| employee_count | INTEGER | ya | - | - | [business] Jumlah karyawan |
| branch_count | INTEGER | ya | - | - | [business] Jumlah cabang |
| pay_scheme_option_id | TEXT | ya | - | FK master_options | [operations] Skema imbalan karyawan |
| duty_clarity_option_id | TEXT | ya | - | FK master_options | [operations] Kejelasan tugas |
| daily_manager_option_id | TEXT | ya | - | FK master_options | [operations] Pengelola harian |
| business_model | TEXT | ya | - | - | [performance] Model bisnis singkat |
| operating_phase_option_id | TEXT | ya | - | FK master_options | [performance] Masa operasional |
| revenue_range_option_id | TEXT | ya | - | FK master_options | [performance] Rentang omzet |
| capital_source_option_id | TEXT | ya | - | FK master_options | [performance] Sumber modal |
| crm_stage_id | TEXT | tidak | - | FK crm_stages | [system] Tahap kanonik saat ini |
| qualification | TEXT | tidak | `'needs_data'` | - | [system] Kelayakan. Nilai: `qualified`, `not_qualified`, `needs_data` |
| lost_reason | TEXT | ya | - | - | [system] Alasan tidak lanjut |
| intake_source_id | TEXT | ya | - | FK intake_sources | [system] Sumber pendaftaran |
| pic_user_id | TEXT | ya | - | FK users | [system] PIC pusat |
| drive_folder_id | TEXT | ya | - | - | ID folder klien di Google Drive. Belum ada di `0007`; Phase 5 |
| custom_fields_json | TEXT | tidak | `'{}'` | - | Nilai kolom tambahan. Belum ada di `0007`; Phase 11 |
| created_by | TEXT | tidak | - | FK users | Pembuat, selalu dari sesi yang masuk |
| archived_at | INTEGER | ya | - | - | Soft delete |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

index ix_clients_phone (owner_phone_e164); index ix_clients_created (created_at) bila `archived_at IS NULL`; index ix_clients_pic (pic_user_id) bila `archived_at IS NULL`; index ix_clients_stage (crm_stage_id, created_at) bila `archived_at IS NULL`.

Trigger (`0007` dan `0009`): klien baru harus di Lead masuk; `crm_stage_id` dan `lost_reason` hanya berubah lewat `client_stage_history`; `id`, `code`, `created_by`, dan `created_at` tidak bisa diubah; klien tidak bisa ditimpa (termasuk lewat `OR REPLACE` dan UPSERT) atau dihapus. Penghapusan atas permintaan orangnya memakai anonimisasi.

### client_stage_history

Riwayat perpindahan tahap klien, sekaligus **sumber tahapnya**: menambah satu baris memindahkan kliennya lewat trigger, jadi keduanya tidak bisa berbeda. Tidak bisa diubah atau dihapus. Trigger juga menolak tahap asal yang tidak cocok, klien terarsip, dan tahap 8 sampai 10 tanpa Akad sejak terakhir dibuka kembali dari Tidak lanjut. Dari Tidak lanjut hanya bisa ke tahap 1 sampai 3. Urutannya dibaca dari `rowid`, jadi `rowid` tidak bisa dipilih dan baris hanya bertambah di ujung.

**Batas penjagaannya:** trigger berlaku untuk semua penulisan data, bukan untuk orang yang boleh mengubah skema. Pemegang akses konsol D1 atau migration bisa melepas trigger. Pasangan tahap selengkapnya diperiksa di domain; database hanya menolak yang disebut di sini.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| client_id | TEXT | tidak | - | FK clients | Klien |
| from_stage_id | TEXT | ya | - | FK crm_stages | Tahap asal; NULL saat dibuat |
| to_stage_id | TEXT | tidak | - | FK crm_stages | Tahap tujuan |
| reason | TEXT | ya | - | - | Alasan atau catatan |
| changed_by | TEXT | ya | - | FK users | Pelaku; NULL bila sistem |
| changed_at | INTEGER | tidak | - | - | Waktu pindah |

index ix_client_stage_history (client_id, changed_at); index ix_client_stage_reached (to_stage_id, client_id).

### client_followups

Catatan follow up dan pengingat berikutnya.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| client_id | TEXT | tidak | - | FK clients | Klien |
| channel | TEXT | ya | - | - | Kanal; NULL bila belum dilakukan. Nilai: `whatsapp`, `phone`, `video`, `in_person`, `email` |
| pic_user_id | TEXT | tidak | - | FK users | Penanggung jawab |
| due_on | TEXT | tidak | - | - | Tanggal jatuh tempo (WIB) |
| done_at | INTEGER | ya | - | - | Waktu dilakukan; NULL berarti masih terbuka |
| summary | TEXT | ya | - | - | Ringkasan hasil |
| next_action | TEXT | ya | - | - | Tindak lanjut berikutnya |
| no_next_reason | TEXT | ya | - | - | Alasan tanpa jadwal berikutnya. Hanya untuk yang sudah dilakukan; diwajibkan aplikasi (`0010`) |
| stopped_at | INTEGER | ya | - | - | Dihentikan trigger saat kliennya selesai, tidak lanjut, atau diarsipkan (`0010`) |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

index ix_followups_open (pic_user_id, due_on) bila `done_at IS NULL`; index ix_followups_client (client_id, due_on). Aktif berarti `done_at` dan `stopped_at` kosong: unik ux_followups_active (client_id) dan index ix_followups_due (due_on), keduanya hanya untuk yang aktif.

Status tidak disimpan: aktif, selesai, dan dihentikan diturunkan dari kedua waktu itu, sedangkan terlambat dihitung menurut tanggal WIB saat dibaca. Trigger menolak follow up baru untuk klien yang berhenti, serta mengubah atau menghapus yang sudah selesai atau dihentikan.

### client_delegations

Izin konsultan membuka satu klien, terikat pada satu proyek.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| client_id | TEXT | tidak | - | FK clients | Klien yang dibuka |
| user_id | TEXT | tidak | - | FK users | Penerima delegasi |
| project_id | TEXT | tidak | - | FK projects | Alasan akses; akses mati saat proyek selesai |
| grant_reason | TEXT | tidak | - | - | Alasan memberi akses |
| granted_by | TEXT | tidak | - | FK users | Pemberi izin |
| granted_at | INTEGER | tidak | - | - | Waktu diberikan |
| expires_at | INTEGER | ya | - | - | Batas waktu opsional |
| revoked_at | INTEGER | ya | - | - | Waktu dicabut |
| revoked_by | TEXT | ya | - | FK users | Pencabut; NULL bila otomatis |
| revoke_reason | TEXT | ya | - | - | Alasan pencabutan |

unik (user_id, client_id, project_id) bila `revoked_at IS NULL`; index ix_delegations_project (project_id) bila `revoked_at IS NULL`. Trigger: penerimanya anggota aktif proyek klien itu; isinya tetap; dicabut sendiri saat proyek ditutup atau anggotanya keluar.

### client_delegation_groups

Kelompok data yang dicentang untuk satu delegasi.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| delegation_id | TEXT | tidak | - | PK, FK client_delegations | Delegasi |
| field_group | TEXT | tidak | - | PK | Kelompok data yang boleh dilihat. Nilai: `identity`, `business`, `staffing`, `operations`, `performance`. Keuangan ditolak database |

### consultation_requests

Pengajuan konsultasi dari portal member.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| member_id | TEXT | tidak | - | FK members | Pengaju |
| client_id | TEXT | tidak | - | FK clients | Data klien; dibuat pada pengajuan pertama |
| program_id | TEXT | tidak | - | FK programs | Layanan yang dipilih |
| needs_text | TEXT | tidak | - | - | Kebutuhan klien |
| preferred_on | TEXT | ya | - | - | Tanggal yang diinginkan |
| preferred_shift_id | TEXT | ya | - | FK consultation_shifts | Shift yang diinginkan |
| status | TEXT | tidak | `'submitted'` | - | Status pengajuan. Nilai: `submitted`, `in_review`, `scheduled`, `closed`, `cancelled` |
| idempotency_key | TEXT | tidak | - | U | Mencegah kirim ganda |
| case_id | TEXT | ya | - | FK service_cases | Kasus layanan asalnya, harus milik klien yang sama. Diisi mulai A5 |
| created_at | INTEGER | tidak | - | - | Waktu kirim |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |

index ix_requests_status (status, created_at); index ix_requests_member (member_id, created_at).

### pipelines

Jalur kerja: satu Umum, satu Follow-up, dan satu untuk setiap layanan (migration `0019`).

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | Tetap untuk Umum dan Follow-up; UUIDv7 untuk layanan |
| kind | TEXT | tidak | - | - | `general`, `follow_up`, `service`. Tidak berubah |
| program_id | TEXT | ya | - | FK programs, U | Wajib hanya untuk `service` |
| label | TEXT | tidak | - | - | Nama di layar |
| is_active | INTEGER | tidak | `1` | - | 0 berarti tidak menerima kasus baru |
| created_at, updated_at, version | INTEGER | tidak | `0`, `0`, `1` | - | Waktu dan versi |

### pipeline_stages

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | Kunci utama |
| pipeline_id | TEXT | tidak | - | FK pipelines | Pipeline-nya |
| label | TEXT | tidak | - | - | Nama tahap. Di Umum selalu sama dengan crm_stages |
| kind | TEXT | tidak | - | - | `open`, `agreement`, `running`, `completed`, `lost`. Dipakai semua aturan; tidak berubah |
| sort_order | INTEGER | tidak | - | - | Urutan |
| crm_stage_id | TEXT | ya | - | FK crm_stages, U | Hanya untuk Umum |
| is_active, version | INTEGER | tidak | `1` | - | Masih dipakai, dan versinya |

### service_cases

Satu layanan yang diikuti satu pemilik. Kasus milik klien tidak bisa dihapus.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7; `general-{klien}` dan `follow-up-{member}` dibuat database |
| pipeline_id | TEXT | tidak | - | FK pipelines | Pipeline-nya |
| stage_id | TEXT | tidak | - | FK pipeline_stages | Hanya berubah lewat riwayat |
| client_id | TEXT | ya | - | FK clients | Pemilik, kecuali di Follow-up |
| member_id | TEXT | ya | - | FK members | Pemilik di Follow-up. Tepat satu dari keduanya terisi |
| pic_user_id | TEXT | ya | - | FK users | Penanggung jawab |
| closed_at | INTEGER | ya | - | - | Terisi selama tahapnya `completed` atau `lost` |
| created_by | TEXT | ya | - | FK users | Kosong bila dibuat sistem |
| created_at, updated_at, version | INTEGER | tidak | - | - | Waktu dan versi |

Satu kasus aktif per pemilik per pipeline: ux_cases_client_open dan ux_cases_member_open.

### service_case_history

Hanya ditambah. Sama bentuknya dengan client_stage_history: kasus, tahap asal, tahap tujuan, alasan, pelaku, dan waktu. Riwayat Umum memakai ID yang sama dengan riwayat tahap kliennya.

### client_results

Hasil yang sengaja dibagikan ke klien di portal.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| client_id | TEXT | tidak | - | FK clients | Klien penerima |
| submission_id | TEXT | tidak | - | FK assessment_submissions | Submission sumber; aplikasi mewajibkan sudah lolos QA |
| title | TEXT | tidak | - | - | Judul hasil |
| summary | TEXT | tidak | - | - | Ringkasan poin |
| file_id | TEXT | ya | - | FK files | PDF yang dibagikan |
| published_by | TEXT | tidak | - | FK users | Pembagi |
| published_at | INTEGER | tidak | - | - | Waktu dibagikan |
| withdrawn_at | INTEGER | ya | - | - | Waktu ditarik kembali |

index ix_results_client (client_id, published_at) bila `withdrawn_at IS NULL`.

## Programs & Workflow Configuration

### programs

Master layanan: satu sumber untuk halaman depan, formulir pengajuan, daftar pengajuan, dan CRM. Dikelola di Master Layanan. Kunci tidak berubah dan barisnya tidak bisa dihapus (migration `0018`).

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| key | TEXT | tidak | - | U | Kunci stabil, misalnya ibc |
| name | TEXT | tidak | - | - | Nama program |
| summary | TEXT | ya | - | - | Keterangan singkat, paling banyak 300 huruf |
| icon_key | TEXT | tidak | `briefcase` | - | Ikon dari daftar tetap di kontrak |
| is_public | INTEGER | tidak | `0` | - | Tampil di halaman depan |
| is_requestable | INTEGER | tidak | `0` | - | Bisa dipilih member |
| sort_order | INTEGER | tidak | - | - | Urutan di semua daftar |
| has_assessment | INTEGER | tidak | `1` | - | Memakai alur submit dan QA |
| replaced_by_program_id | TEXT | ya | - | FK programs | Program pengganti saat digabung |
| is_active | INTEGER | tidak | `1` | - | Bisa dipakai untuk pekerjaan baru |
| created_at, updated_at, version | INTEGER | tidak | `0`, `0`, `1` | - | Waktu dan versi untuk perubahan bersamaan |

### program_versions

Versi alur dan checklist. Versi published tidak boleh diubah.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| program_id | TEXT | tidak | - | FK programs, U | Program |
| version_no | INTEGER | tidak | - | - | Nomor versi |
| status | TEXT | tidak | `'draft'` | - | Status versi. Nilai: `draft`, `published`, `retired` |
| published_by | TEXT | ya | - | FK users | Penerbit |
| published_at | INTEGER | ya | - | - | Waktu terbit |

unik (program_id) bila `status = 'published'`; unik (program_id, version_no).

### workflow_stages

Tahap di dalam satu versi program.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| program_version_id | TEXT | tidak | - | FK program_versions | Versi program |
| key | TEXT | tidak | - | - | Kunci stabil, misalnya qa_review |
| name | TEXT | tidak | - | - | Nama tahap |
| kind | TEXT | tidak | - | - | Perilaku tahap di aplikasi. Nilai: `work`, `submit`, `qa`, `revision`, `passed`, `delivery`, `done` |
| actor | TEXT | tidak | - | - | Pelaku utama. Nilai: `central`, `consultant`, `qa`, `both` |
| default_days | INTEGER | ya | - | - | Tenggat bawaan dalam hari |
| sort_order | INTEGER | tidak | - | - | Urutan |

unik (program_version_id, key).

### workflow_transitions

Perpindahan tahap yang diizinkan, termasuk putaran revisi.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| from_stage_id | TEXT | tidak | - | PK, FK workflow_stages | Tahap asal |
| to_stage_id | TEXT | tidak | - | PK, FK workflow_stages | Tahap tujuan |

### qa_checklist_items

Butir periksa QA per versi program.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| program_version_id | TEXT | tidak | - | FK program_versions | Versi program |
| label | TEXT | tidak | - | - | Hal yang diperiksa |
| guidance | TEXT | ya | - | - | Petunjuk pemeriksaan |
| is_required | INTEGER | tidak | `1` | - | Harus lolos agar hasil lolos |
| sort_order | INTEGER | tidak | - | - | Urutan |

index ix_checklist_version (program_version_id, sort_order).

## Assignments, Assessments & QA

### assignments

Satu pekerjaan program di dalam satu proyek. Klien diketahui lewat proyek.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| code | TEXT | tidak | - | U | CIC-P-2026-0001 |
| project_id | TEXT | tidak | - | FK projects | Proyek induk |
| program_version_id | TEXT | tidak | - | FK program_versions | Versi alur yang dikunci saat dibuat |
| current_stage_id | TEXT | tidak | - | FK workflow_stages | Tahap saat ini |
| stage_due_on | TEXT | ya | - | - | Tenggat tahap saat ini |
| status | TEXT | tidak | `'active'` | - | Status penugasan. Nilai: `active`, `completed`, `cancelled` |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| closed_at | INTEGER | ya | - | - | Waktu selesai atau batal |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

index ix_assignments_stage (status, current_stage_id, stage_due_on); index ix_assignments_project (project_id).

### assignment_members

Konsultan utama dan pendamping untuk satu penugasan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| assignment_id | TEXT | tidak | - | PK, FK assignments, U | Penugasan |
| project_member_id | TEXT | tidak | - | PK, FK project_members | Anggota proyek |
| role | TEXT | tidak | - | - | Utama atau pendamping. Nilai: `primary`, `support` |

unik (assignment_id) bila `role = 'primary'`; index ix_assignment_members_member (project_member_id).

### assignment_stage_history

Riwayat perpindahan tahap penugasan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| assignment_id | TEXT | tidak | - | FK assignments | Penugasan |
| from_stage_id | TEXT | ya | - | FK workflow_stages | Tahap asal |
| to_stage_id | TEXT | tidak | - | FK workflow_stages | Tahap tujuan |
| note | TEXT | ya | - | - | Catatan |
| changed_by | TEXT | ya | - | FK users | Pelaku |
| changed_at | INTEGER | tidak | - | - | Waktu pindah |

index ix_assignment_history (assignment_id, changed_at).

### assessment_submissions

Hasil kerja berversi. Baris tidak pernah ditimpa.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| assignment_id | TEXT | tidak | - | FK assignments | Penugasan |
| version_no | INTEGER | tidak | - | - | Versi submit |
| template_version_id | TEXT | ya | - | FK document_versions | Versi template yang dipakai |
| note | TEXT | ya | - | - | Catatan konsultan |
| status | TEXT | tidak | `'awaiting_lead'` | - | Status pemeriksaan. Nilai: `awaiting_lead`, `in_qa`, `revision`, `passed` |
| submitted_by | TEXT | tidak | - | FK users | Pengirim |
| submitted_at | INTEGER | tidak | - | - | Waktu kirim |
| lead_approved_by | TEXT | ya | - | FK users | Ketua yang menyetujui |
| lead_approved_at | INTEGER | ya | - | - | Waktu disetujui ketua |
| idempotency_key | TEXT | tidak | - | U | Mencegah kirim ganda |

unik (assignment_id, version_no); index ix_submissions_queue (status, submitted_at).

### submission_files

File di dalam satu submission.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| submission_id | TEXT | tidak | - | PK, FK assessment_submissions | Submission |
| file_id | TEXT | tidak | - | PK, FK files | File |

### qa_reviews

Keputusan QA untuk satu submission.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| submission_id | TEXT | tidak | - | FK assessment_submissions, U | Satu keputusan per submission |
| reviewer_user_id | TEXT | tidak | - | FK users | Pemeriksa |
| verdict | TEXT | tidak | - | - | Hasil. Nilai: `passed`, `revision` |
| summary | TEXT | ya | - | - | Catatan umum |
| reviewed_at | INTEGER | tidak | - | - | Waktu keputusan |

### qa_review_items

Hasil per butir periksa.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| review_id | TEXT | tidak | - | PK, FK qa_reviews | Review |
| checklist_item_id | TEXT | tidak | - | PK, FK qa_checklist_items | Butir periksa |
| result | TEXT | tidak | - | - | Hasil butir. Nilai: `pass`, `fail`, `not_applicable` |
| note | TEXT | ya | - | - | Catatan butir |

## Project Workspace

### projects

Ruang Proyek. Program dan tahap diturunkan dari assignments.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| code | TEXT | tidak | - | U | CIC-PRJ-2026-0001 |
| type | TEXT | tidak | - | - | `assessment` atau `engagement`; tidak bisa diubah |
| origin_project_id | TEXT | ya | - | FK projects | Proyek assessment asal; hanya untuk `engagement` |
| name | TEXT | tidak | - | - | Nama proyek |
| client_id | TEXT | tidak | - | FK clients | Klien |
| status | TEXT | tidak | `'preparation'` | - | Status proyek. Nilai: `preparation`, `running`, `on_hold`, `completed`, `cancelled` |
| starts_on | TEXT | ya | - | - | Tanggal mulai |
| target_ends_on | TEXT | ya | - | - | Target selesai |
| closed_at | INTEGER | ya | - | - | Waktu selesai atau batal; mematikan semua akses turunan |
| status_reason | TEXT | ya | - | - | Wajib untuk `on_hold` dan `cancelled` |
| admin_confirmed_by, admin_confirmed_at, admin_note, admin_evidence_ref | TEXT, INTEGER, TEXT, TEXT | ya | - | FK users | Konfirmasi administrasi; tiga yang pertama wajib untuk `engagement` (Q-55) |
| idempotency_key | TEXT | tidak | - | U bersama created_by | Mencegah proyek ganda |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

index ix_projects_created (created_at, id); index ix_projects_status (status, created_at, id); index ix_projects_client (client_id). Trigger: asal-usulnya tetap, yang ditutup tidak berubah lagi, dan tidak bisa dihapus.

### project_members

Peran di dalam proyek, terpisah dari peran sistem.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| project_id | TEXT | tidak | - | FK projects, U | Proyek |
| user_id | TEXT | tidak | - | FK users | Anggota |
| project_role | TEXT | tidak | - | - | FK project_roles. Isinya `lead`, `consultant`, `qa`; peran lain menunggu Q-54 |
| added_by | TEXT | tidak | - | FK users | Penambah |
| joined_at | INTEGER | tidak | - | - | Waktu masuk |
| left_at | INTEGER | ya | - | - | Waktu keluar; NULL berarti masih aktif |

unik (project_id) bila `project_role = 'lead' AND left_at IS NULL`; unik (project_id, user_id) bila `left_at IS NULL`; index ix_project_members_user (user_id, project_id) bila `left_at IS NULL`. Baris hanya bisa ditutup, tidak diubah atau dihapus.

### project_roles

Daftar peran proyek: `key` (PK) dan `name`. Haknya ada di kode.

### client_access_days

Penanda pembukaan data klien, satu baris per `user_id`, `project_id`, `client_id`, `field_group`, dan `day_on` (WIB), ditambah `opened_at`. Dipakai mulai P6-02 dan P6-03 (Q-52).

### task_templates

Daftar tugas standar dari SOP.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| program_id | TEXT | ya | - | FK programs | Program terkait |
| title | TEXT | tidak | - | - | Judul tugas |
| description | TEXT | ya | - | - | Rincian |
| due_offset_days | INTEGER | ya | - | - | Tenggat sekian hari sejak proyek mulai |
| sort_order | INTEGER | tidak | `0` | - | Urutan |
| is_active | INTEGER | tidak | `1` | - | Masih dipakai |

### project_tasks

Tugas di papan proyek.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| project_id | TEXT | tidak | - | FK projects | Proyek |
| title | TEXT | tidak | - | - | Judul |
| description | TEXT | ya | - | - | Rincian |
| assignee_user_id | TEXT | ya | - | FK users | Penanggung jawab; aplikasi memeriksa keanggotaan |
| status | TEXT | tidak | `'todo'` | - | Kolom papan. Nilai: `todo`, `in_progress`, `review`, `done` |
| due_on | TEXT | ya | - | - | Tenggat |
| sort_order | INTEGER | tidak | `0` | - | Urutan di papan |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| completed_at | INTEGER | ya | - | - | Waktu selesai |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

index ix_tasks_assignee_open (assignee_user_id, due_on) bila `status <> 'done'`; index ix_tasks_project (project_id, status, sort_order).

### task_comments

Komentar pada tugas.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| task_id | TEXT | tidak | - | FK project_tasks | Tugas |
| author_user_id | TEXT | tidak | - | FK users | Penulis |
| body | TEXT | tidak | - | - | Isi teks polos |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| deleted_at | INTEGER | ya | - | - | Soft delete |

index ix_comments_task (task_id, created_at).

### task_files

Lampiran tugas.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| task_id | TEXT | tidak | - | PK, FK project_tasks | Tugas |
| file_id | TEXT | tidak | - | PK, FK files | File |

## Scheduling, Meetings & Minutes

### consultation_shifts

Definisi shift konsultasi (WIB). Migration `0017`.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | ID |
| name | TEXT | tidak | - | - | Misalnya Shift 1 |
| start_minute | INTEGER | tidak | - | - | Menit sejak 00.00 WIB, kelipatan 30 |
| end_minute | INTEGER | tidak | - | - | Menit selesai, kelipatan 30 |
| weekday_mask | INTEGER | tidak | `127` | - | Hari berlakunya: bit 0 = Senin sampai bit 6 = Minggu |
| is_active | INTEGER | tidak | `1` | - | Shift lama dinonaktifkan, bukan diubah |
| sort_order | INTEGER | tidak | - | - | Urutan |
| updated_at | INTEGER | tidak | `0` | - | Terakhir diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

Trigger `consultation_shifts_hours_fixed` menolak perubahan ID dan jam.

### consultant_schedules

Versi jadwal mingguan seorang konsultan. Tanpa baris berarti belum pernah diisi.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| consultant_id | TEXT | tidak | - | PK, FK consultants | Konsultan |
| updated_by | TEXT | tidak | - | FK users | Pengubah terakhir |
| updated_at | INTEGER | tidak | - | - | Terakhir diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

### consultant_weekly_shifts

Shift yang dibuka setiap minggu. Menggantikan rancangan `consultant_availability` per tanggal.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| consultant_id | TEXT | tidak | - | PK, FK consultant_schedules | Konsultan |
| weekday | INTEGER | tidak | - | PK | 1 = Senin sampai 7 = Minggu (WIB) |
| shift_id | TEXT | tidak | - | PK, FK consultation_shifts | Shift |

### consultant_date_exceptions

Cuti (`unavailable`) atau buka khusus (`available`) pada rentang tanggal. Sengaja tanpa kolom alasan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| consultant_id | TEXT | tidak | - | FK consultants | Konsultan |
| kind | TEXT | tidak | - | - | `unavailable` mengalahkan `available` |
| starts_on | TEXT | tidak | - | - | Tanggal awal (WIB) |
| ends_on | TEXT | tidak | - | - | Tanggal akhir, termasuk |
| shift_id | TEXT | ya | - | FK consultation_shifts | NULL = sepanjang hari |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Dibuat |
| revoked_at | INTEGER | ya | - | - | Dicabut |

index ix_date_exceptions_consultant (consultant_id, ends_on) bila `revoked_at IS NULL`.

### scheduling_closed_dates

Tanggal tutup lembaga. Mengalahkan jadwal dan buka khusus.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| closed_on | TEXT | tidak | - | PK | Tanggal (WIB) |
| label | TEXT | tidak | - | - | Keterangan |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Dibuat |

### scheduling_settings

Satu baris setelan penjadwalan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | INTEGER | tidak | - | PK | Selalu 1 |
| offer_hold_hours | INTEGER | tidak | `48` | - | Lama tawaran berlaku, 1–168 jam |
| updated_by | TEXT | ya | - | FK users | Pengubah terakhir |
| updated_at | INTEGER | tidak | `0` | - | Terakhir diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

### meetings

Sesi konsultasi dan rapat proyek dalam satu tabel.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| kind | TEXT | tidak | - | - | Jenis. Nilai: `consultation`, `project`, `internal` |
| project_id | TEXT | ya | - | FK projects | Proyek; wajib untuk kind project |
| client_id | TEXT | ya | - | FK clients | Klien untuk konsultasi awal sebelum ada proyek |
| request_id | TEXT | ya | - | FK consultation_requests | Pengajuan asal |
| title | TEXT | tidak | - | - | Judul |
| agenda | TEXT | ya | - | - | Agenda |
| starts_at | INTEGER | tidak | - | - | Mulai |
| ends_at | INTEGER | tidak | - | - | Selesai |
| shift_id | TEXT | ya | - | FK consultation_shifts | Shift asal bila dijadwalkan lewat shift |
| venue | TEXT | tidak | - | - | Tempat. Nilai: `zoom`, `google_meet`, `personal_link`, `in_person` |
| location_text | TEXT | ya | - | - | Alamat tatap muka |
| join_url | TEXT | ya | - | - | Link rapat; hanya untuk peserta |
| passcode | TEXT | ya | - | - | Kode sandi; hanya untuk peserta |
| external_meeting_id | TEXT | ya | - | - | ID rapat Zoom |
| calendar_event_id | TEXT | ya | - | - | ID event Google Calendar |
| sync_status | TEXT | tidak | `'not_required'` | - | Status sinkron ke Zoom dan Calendar. Nilai: `not_required`, `pending`, `synced`, `failed` |
| status | TEXT | tidak | `'scheduled'` | - | Status sesi. Nilai: `scheduled`, `completed`, `no_show`, `rescheduled`, `cancelled` |
| outcome_note | TEXT | ya | - | - | Catatan singkat hasil |
| chair_user_id | TEXT | ya | - | FK users | Ketua rapat |
| rescheduled_from_id | TEXT | ya | - | FK meetings | Sesi sebelumnya |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

index ix_meetings_client (client_id, starts_at); index ix_meetings_project (project_id, starts_at); index ix_meetings_start (starts_at) bila `status = 'scheduled'`.

### meeting_participants

Undangan dan kehadiran.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| meeting_id | TEXT | tidak | - | FK meetings | Rapat |
| user_id | TEXT | ya | - | FK users | Peserta yang punya akun |
| guest_name | TEXT | ya | - | - | Nama tamu tanpa akun |
| guest_email | TEXT | ya | - | - | Email tamu tanpa akun |
| attendance | TEXT | tidak | `'unknown'` | - | Kehadiran. Nilai: `unknown`, `present`, `absent` |

unik (meeting_id, guest_email) bila `guest_email IS NOT NULL`; unik (meeting_id, user_id) bila `user_id IS NOT NULL`; index ix_participants_user (user_id, meeting_id).

### booking_slots

Kunci slot 30 menit. Primary key inilah yang mencegah jadwal bentrok.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| resource_key | TEXT | tidak | - | PK | user:<id> untuk orang, zoom:<host> untuk akun Zoom |
| slot_start_at | INTEGER | tidak | - | PK | Awal slot 30 menit |
| meeting_id | TEXT | tidak | - | FK meetings | Rapat pemilik slot |

index ix_slots_meeting (meeting_id).

### meeting_minutes

Notulensi, satu per rapat.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| meeting_id | TEXT | tidak | - | FK meetings, U | Rapat |
| invitation_no | TEXT | tidak | - | U | 001/UND/DB/CIC/XII/2026 |
| category | TEXT | ya | - | - | Kategori untuk filter |
| note_taker_user_id | TEXT | ya | - | FK users | Notulen |
| conclusion | TEXT | ya | - | - | Kesimpulan atau catatan tambahan |
| filled_at | INTEGER | ya | - | - | Waktu pertama diisi; NULL berarti belum diisi |
| updated_by | TEXT | ya | - | FK users | Pengubah terakhir |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

### meeting_minute_items

Baris pembahasan notulensi.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| minutes_id | TEXT | tidak | - | FK meeting_minutes | Notulensi |
| sort_order | INTEGER | tidak | - | - | Nomor baris |
| discussion | TEXT | tidak | - | - | Rincian pembahasan |
| follow_up | TEXT | ya | - | - | Rencana tindak lanjut |
| due_on | TEXT | ya | - | - | Batas waktu |
| pic_user_id | TEXT | ya | - | FK users | Penanggung jawab yang punya akun |
| pic_name | TEXT | ya | - | - | Penanggung jawab tanpa akun |

index ix_minute_items (minutes_id, sort_order).

### meeting_minute_files

Foto dokumentasi rapat.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| minutes_id | TEXT | tidak | - | PK, FK meeting_minutes | Notulensi |
| file_id | TEXT | tidak | - | PK, FK files | File foto |

## Project Finance

### project_contracts

Nilai kontrak, dipisah dari projects agar hak aksesnya terpisah.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| project_id | TEXT | tidak | - | PK, FK projects | Satu kontrak per proyek |
| contract_value_idr | INTEGER | tidak | - | - | Nilai kontrak dalam rupiah utuh |
| scheme_note | TEXT | ya | - | - | Skema akad dan catatan |
| updated_by | TEXT | tidak | - | FK users | Pengubah terakhir |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |
| version | INTEGER | tidak | `1` | - | Optimistic locking |

### payment_installments

Termin pembayaran klien.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| project_id | TEXT | tidak | - | FK projects | Proyek |
| seq_no | INTEGER | tidak | - | - | Termin ke- |
| description | TEXT | ya | - | - | Keterangan |
| amount_idr | INTEGER | tidak | - | - | Nominal |
| due_on | TEXT | ya | - | - | Jatuh tempo |
| status | TEXT | tidak | `'unbilled'` | - | Status termin. Nilai: `unbilled`, `billed`, `paid` |
| paid_on | TEXT | ya | - | - | Tanggal lunas |
| proof_file_id | TEXT | ya | - | FK files | Bukti transfer |
| updated_by | TEXT | tidak | - | FK users | Pengubah terakhir |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |

unik (project_id, seq_no); index ix_installments_open (status, due_on) bila `status <> 'paid'`.

### project_expenses

Biaya langsung proyek.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| project_id | TEXT | tidak | - | FK projects | Proyek |
| spent_on | TEXT | tidak | - | - | Tanggal biaya |
| description | TEXT | tidak | - | - | Keterangan |
| amount_idr | INTEGER | tidak | - | - | Nominal |
| proof_file_id | TEXT | ya | - | FK files | Bukti |
| recorded_by | TEXT | tidak | - | FK users | Pencatat |
| created_at | INTEGER | tidak | - | - | Waktu dicatat |
| voided_at | INTEGER | ya | - | - | Dibatalkan, bukan dihapus |

index ix_expenses_project (project_id, spent_on).

### compensation_plans

Versi pembagian penghasilan. Perubahan selalu membuat versi baru.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| project_id | TEXT | tidak | - | FK projects, U | Proyek |
| version_no | INTEGER | tidak | - | - | Versi |
| status | TEXT | tidak | `'draft'` | - | Status persetujuan. Nilai: `draft`, `pending`, `approved`, `rejected`, `superseded` |
| basis_amount_idr | INTEGER | tidak | - | - | Dasar pembagian yang dibekukan pada versi ini |
| institution_amount_idr | INTEGER | tidak | - | - | Porsi lembaga |
| proposed_by | TEXT | tidak | - | FK users | Pengusul |
| proposed_at | INTEGER | tidak | - | - | Waktu diusulkan |
| decided_by | TEXT | ya | - | FK users | Pemutus |
| decided_at | INTEGER | ya | - | - | Waktu diputuskan |

unik (project_id) bila `status = 'approved'`; unik (project_id, version_no).

### compensation_allocations

Porsi setiap anggota di dalam satu versi pembagian.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| plan_id | TEXT | tidak | - | FK compensation_plans | Versi pembagian |
| project_member_id | TEXT | tidak | - | FK project_members | Penerima |
| share_bps | INTEGER | ya | - | - | Persentase dalam basis poin; NULL bila nominal tetap |
| amount_idr | INTEGER | tidak | - | - | Nominal hasil hitung, rupiah utuh |

unik (plan_id, project_member_id); index ix_allocations_member (project_member_id).

### payouts

Pembayaran ke anggota. Status lunas dihitung dari jumlah baris ini.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| project_member_id | TEXT | tidak | - | FK project_members | Penerima |
| amount_idr | INTEGER | tidak | - | - | Nominal |
| paid_on | TEXT | tidak | - | - | Tanggal bayar |
| proof_file_id | TEXT | ya | - | FK files | Bukti transfer |
| recorded_by | TEXT | tidak | - | FK users | Pencatat |
| created_at | INTEGER | tidak | - | - | Waktu dicatat |
| voided_at | INTEGER | ya | - | - | Dibatalkan, bukan dihapus |
| void_reason | TEXT | ya | - | - | Alasan pembatalan |
| idempotency_key | TEXT | tidak | - | U | Mencegah pembayaran tercatat ganda |

index ix_payouts_member (project_member_id) bila `voided_at IS NULL`.

## Files, Documents & Forms

### files

Metadata file di Google Drive. Isi file tidak disimpan di D1.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| drive_file_id | TEXT | ya | - | U | ID file Drive; NULL selama unggahan belum selesai |
| name | TEXT | tidak | - | - | Nama file |
| mime_type | TEXT | tidak | - | - | Tipe hasil pemeriksaan server |
| size_bytes | INTEGER | tidak | - | - | Ukuran |
| status | TEXT | tidak | `'pending'` | - | Status unggahan. Nilai: `pending`, `ready`, `deleted` |
| uploaded_by | TEXT | ya | - | FK users | Pengunggah |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

index ix_files_pending (created_at) bila `status = 'pending'`.

### documents

Template, SOP, panduan, dan dokumen proyek.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| kind | TEXT | tidak | - | - | Jenis. Nilai: `template`, `sop`, `qa_standard`, `compensation_guide`, `project` |
| title | TEXT | tidak | - | - | Judul |
| program_id | TEXT | ya | - | FK programs | Program terkait untuk template |
| project_id | TEXT | ya | - | FK projects | Proyek untuk dokumen proyek |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| archived_at | INTEGER | ya | - | - | Soft delete |

index ix_documents_project (project_id) bila `archived_at IS NULL`; index ix_documents_kind (kind, program_id) bila `archived_at IS NULL`.

### document_versions

Versi dokumen. Versi lama tetap tersimpan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| document_id | TEXT | tidak | - | FK documents | Dokumen |
| version_no | INTEGER | tidak | - | - | Nomor versi |
| file_id | TEXT | ya | - | FK files | File Drive |
| body_markdown | TEXT | ya | - | - | Isi teks untuk halaman panduan |
| change_note | TEXT | ya | - | - | Catatan perubahan |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

unik (document_id, version_no).

### document_downloads

Riwayat unduhan template dan dokumen.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | INTEGER | tidak | - | PK | Nomor berurutan |
| document_version_id | TEXT | tidak | - | FK document_versions | Versi yang diunduh |
| user_id | TEXT | tidak | - | FK users | Pengunduh |
| downloaded_at | INTEGER | tidak | - | - | Waktu unduh |

index ix_downloads_user (user_id, downloaded_at); index ix_downloads_version (document_version_id, downloaded_at).

### drive_permissions

Izin folder Drive yang diberikan sistem, agar bisa dicabut dan dicocokkan ulang.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| drive_folder_id | TEXT | tidak | - | - | Folder Drive |
| user_id | TEXT | tidak | - | FK users | Penerima |
| project_id | TEXT | tidak | - | FK projects | Proyek yang menjadi alasan izin |
| drive_permission_id | TEXT | ya | - | - | ID izin dari Google; NULL selama belum dibuat |
| access_role | TEXT | tidak | - | - | Tingkat izin. Nilai: `reader`, `writer` |
| state | TEXT | tidak | `'pending_grant'` | - | Status sinkron. Nilai: `pending_grant`, `granted`, `pending_revoke`, `revoked` |
| updated_at | INTEGER | tidak | - | - | Waktu diubah |

unik (drive_folder_id, user_id) bila `state <> 'revoked'`; index ix_drive_permissions_project (project_id, state).

### forms

Formulir publik atau formulir proyek.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| title | TEXT | tidak | - | - | Judul |
| project_id | TEXT | ya | - | FK projects | Proyek; kode proyek ikut otomatis |
| public_token | TEXT | ya | - | U | Token acak untuk link publik |
| status | TEXT | tidak | `'draft'` | - | Status. Nilai: `draft`, `open`, `closed` |
| created_by | TEXT | tidak | - | FK users | Pembuat |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

index ix_forms_project (project_id).

### form_versions

Susunan pertanyaan per versi. Versi yang sudah punya jawaban tidak diubah.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| form_id | TEXT | tidak | - | FK forms | Formulir |
| version_no | INTEGER | tidak | - | - | Nomor versi |
| schema_json | TEXT | tidak | - | - | Definisi pertanyaan |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

unik (form_id, version_no).

### form_responses

Jawaban formulir.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| form_version_id | TEXT | tidak | - | FK form_versions | Versi yang dijawab |
| respondent_user_id | TEXT | ya | - | FK users | Penjawab yang punya akun |
| answers_json | TEXT | tidak | - | - | Jawaban |
| submitted_at | INTEGER | tidak | - | - | Waktu kirim |
| idempotency_key | TEXT | tidak | - | U | Mencegah kirim ganda |

index ix_responses_version (form_version_id, submitted_at).

## Notifications & Personal Productivity

### notifications

Notifikasi lonceng per pengguna.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| user_id | TEXT | tidak | - | FK users | Penerima |
| type | TEXT | tidak | - | - | Jenis, misalnya qa.revision |
| title | TEXT | tidak | - | - | Judul |
| body | TEXT | ya | - | - | Isi tanpa data sensitif |
| link_path | TEXT | ya | - | - | Halaman tujuan |
| dedupe_key | TEXT | tidak | - | U | Mencegah notifikasi ganda |
| read_at | INTEGER | ya | - | - | Waktu dibaca |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

index ix_notifications_unread (user_id) bila `read_at IS NULL`; index ix_notifications_user (user_id, created_at).

### announcements

Pengumuman pusat.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| title | TEXT | tidak | - | - | Judul |
| body | TEXT | tidak | - | - | Isi |
| published_at | INTEGER | tidak | - | - | Mulai tampil |
| expires_at | INTEGER | ya | - | - | Berhenti tampil |
| created_by | TEXT | tidak | - | FK users | Pembuat |

index ix_announcements_published (published_at).

### announcement_provinces

Provinsi sasaran. Tanpa baris berarti untuk semua konsultan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| announcement_id | TEXT | tidak | - | PK, FK announcements | Pengumuman |
| province_code | TEXT | tidak | - | PK, FK provinces | Provinsi |

### personal_todos

Daftar kerja pribadi. Tugas proyek dan follow up digabung saat dibaca, tidak disalin.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| user_id | TEXT | tidak | - | FK users | Pemilik |
| title | TEXT | tidak | - | - | Pekerjaan |
| due_on | TEXT | ya | - | - | Tenggat |
| done_at | INTEGER | ya | - | - | Waktu selesai |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |

index ix_todos_user (user_id, done_at, due_on).

## Operations, Integrations & Reporting

### integration_jobs

Outbox untuk Drive, Calendar, Gmail, dan Zoom.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| kind | TEXT | tidak | - | - | Misalnya zoom.create_meeting |
| dedupe_key | TEXT | tidak | - | U | Satu efek per kejadian bisnis |
| payload_json | TEXT | tidak | - | - | Data minimum; berisi ID, bukan data pribadi |
| status | TEXT | tidak | `'pending'` | - | Status. Nilai: `pending`, `running`, `succeeded`, `failed`, `dead` |
| attempts | INTEGER | tidak | `0` | - | Jumlah percobaan |
| next_attempt_at | INTEGER | tidak | - | - | Kapan boleh dicoba lagi |
| lease_until | INTEGER | ya | - | - | Batas klaim pekerja |
| last_error | TEXT | ya | - | - | Kode kesalahan terakhir |
| result_json | TEXT | ya | - | - | ID eksternal hasil pekerjaan |
| created_at | INTEGER | tidak | - | - | Waktu dibuat |
| finished_at | INTEGER | ya | - | - | Waktu selesai |

index ix_jobs_due (next_attempt_at) bila `status IN ('pending','running','failed')`.

### integration_tokens

Access token layanan yang masih berlaku, terenkripsi.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| provider | TEXT | tidak | - | PK | google atau zoom |
| access_token_enc | TEXT | tidak | - | - | Token terenkripsi AES-GCM |
| expires_at | INTEGER | tidak | - | - | Kedaluwarsa |

### import_jobs

Progres impor yang dikirim browser per potongan.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | TEXT | tidak | - | PK | UUIDv7 |
| entity_type | TEXT | tidak | - | - | Data yang diimpor. Nilai: `consultant`, `client` |
| file_name | TEXT | tidak | - | - | Nama file sumber |
| duplicate_mode | TEXT | tidak | - | - | Perlakuan data ganda. Nilai: `skip`, `update` |
| total_rows | INTEGER | tidak | - | - | Jumlah baris |
| next_chunk_no | INTEGER | tidak | `0` | - | Potongan berikutnya; menolak potongan yang diulang |
| created_count | INTEGER | tidak | `0` | - | Baris dibuat |
| updated_count | INTEGER | tidak | `0` | - | Baris diperbarui |
| skipped_count | INTEGER | tidak | `0` | - | Baris dilewati |
| status | TEXT | tidak | `'running'` | - | Status. Nilai: `running`, `completed`, `aborted` |
| created_by | TEXT | tidak | - | FK users | Pengimpor |
| created_at | INTEGER | tidak | - | - | Waktu mulai |
| finished_at | INTEGER | ya | - | - | Waktu selesai |

### daily_metrics

Angka harian untuk grafik tren dan landing page.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| metric_on | TEXT | tidak | - | PK | Tanggal (WIB) |
| metric_key | TEXT | tidak | - | PK | Misalnya consultants.available |
| dimension_key | TEXT | tidak | `''` | PK | Misalnya kode provinsi |
| value | INTEGER | tidak | - | - | Nilai |

### audit_logs

Riwayat aktivitas. Hanya ditambah, tidak pernah diubah.

| Kolom | Tipe | Null | Default | Kunci | Keterangan |
|---|---|---|---|---|---|
| id | INTEGER | tidak | - | PK | Nomor berurutan |
| occurred_at | INTEGER | tidak | - | - | Waktu kejadian |
| actor_user_id | TEXT | ya | - | FK users | Pelaku; NULL bila sistem atau tamu |
| action | TEXT | tidak | - | - | Misalnya client.viewed |
| entity_type | TEXT | tidak | - | - | Jenis data |
| entity_id | TEXT | ya | - | - | ID data |
| project_id | TEXT | ya | - | FK projects | Untuk tab Riwayat proyek |
| metadata_json | TEXT | ya | - | - | Nama kolom yang berubah; nilai sensitif disamarkan |
| request_id | TEXT | ya | - | - | Korelasi dengan log |
| ip_hash | TEXT | ya | - | - | Hash alamat IP |

index ix_audit_actor (actor_user_id, occurred_at); index ix_audit_time (occurred_at) dan ix_audit_action (action, occurred_at) untuk Riwayat Aktivitas (migration 0005); index ix_audit_project (project_id, occurred_at) bila `project_id IS NOT NULL`; index ix_audit_entity (entity_type, entity_id, occurred_at).
