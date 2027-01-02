# Migration Strategy

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal:** 22 Desember 2026

## 1. Prinsip

1. SQL di `database/migrations` adalah satu-satunya jalan mengubah skema. Tidak ada `drizzle-kit push` dan tidak ada perubahan lewat konsol.
2. Drizzle membuat rancangan SQL, manusia meninjaunya, Wrangler menerapkannya.
3. Migration yang sudah masuk `main` tidak diubah. Kesalahan diperbaiki dengan migration baru.
4. Pola **expand lalu contract**: tambah dahulu, pindahkan data, hapus di rilis berikutnya. Rollback kode tidak mengembalikan skema, jadi skema harus cocok dengan kode versi sebelumnya.

## 2. Rencana migration per fase

| File | Isi | Fase |
|---|---|---|
| `0001_foundation.sql` | number_sequences | 1 (sudah ada) |
| `0002_identity.sql` | users, roles, role_permissions, user_roles, sessions, audit_logs, beserta peran awal | 2 (sudah ada) |
| `0003_master_options.sql` | master_options | 2 (sudah ada) |
| `0004_regions.sql` | provinces, cities, beserta 38 provinsi dan 514 kabupaten/kota ([REGION_DATA](regions/REGION_DATA.md)) | 2 (sudah ada) |
| `0005_audit_log_access.sql` | izin `audit-logs.read` untuk Super Admin, index `ix_audit_time` dan `ix_audit_action` (Riwayat Aktivitas) | 2 |
| `0006_consultants.sql` | consultants (tanpa `photo_file_id` dan `custom_fields_json`), consultant_options, consultant_service_areas, izin konsultan ([CONSULTANT_MODULE_DESIGN](../01-architecture/CONSULTANT_MODULE_DESIGN.md) bagian 2) | 3 |
| `0007_clients.sql` | crm_board_columns, crm_stages, intake_sources, clients, client_stage_history, client_followups, sembilan kelompok pilihan, izin klien (P4-03). Memakai trigger untuk riwayat tahap; belum dibuktikan di D1 jarak jauh | 4 |
| `0008_client_notes_permissions.sql` | izin catatan klien, terpisah dari kontak pemilik | 4 |
| `0009_client_integrity.sql` | sepuluh trigger tambahan untuk klien, riwayat tahap, dan daftar tahap (tinjauan P4-03) | 4 |
| `0010_client_followup_rules.sql` | Aturan follow up: satu aktif per klien, alasan tanpa jadwal, dan penghentian | 4 |
| `0011_members.sql` | realm peran, members, consent_records, member_registration, member_onboarding, member_registration_attempts, peran dan izin member | 4 |
| `0012_projects.sql` | projects, project_roles, project_members, client_delegations, client_delegation_groups, client_access_days, izin proyek | 6, sebagian |
| `0013_delegation_endings.sql` | Trigger yang mencabut delegasi saat klien berhenti, akun nonaktif, atau profil konsultan diarsipkan, serta pemeriksaan penerimanya. Pencabutan peran Konsultan diurus aplikasi, bukan trigger | 6, sebagian |
| `0014_minimal_member_profile.sql` | Kota, kecamatan, nama usaha, dan jenis bisnis di members boleh kosong; `google_name` di member_onboarding. Tabel members dibangun ulang dengan isi yang sama. PR #167, belum digabung | 4 |
| `0015_consultation_requests.sql` (rencana) | programs, consultation_requests, `clients.member_id` | 4 |
| `0016_consultation_request_list_access.sql` | Izin daftar pengajuan, sementara untuk Super Admin dan Operasional | 4 |
| `0017_consultant_schedules.sql` | Shift, jadwal mingguan konsultan, pengecualian, tanggal tutup, dan setelan. Tanpa pembagian izin. Digabung sesudah `0016` | 4 |
| `0018_service_master.sql` | Kolom publik, versi, dan penjaga di programs, beserta delapan layanan halaman depan (Sprint A, A1) | 4 |
| `0019_service_cases.sql` | pipelines, pipeline_stages, service_cases, service_case_history, `consultation_requests.case_id`, pengisian awal dari klien dan member, serta trigger penyalinnya (Sprint A, A2) | 4 |
| Menyusul sesuai fitur | app_settings, files (beserta `consultants.photo_file_id`), import_jobs bila dibutuhkan | 3–5 |
| `documents_and_outbox` | documents, document_versions, document_downloads, integration_jobs, integration_tokens, notifications | 5 |
| Sisa Ruang Proyek | project_tasks, task_comments, task_files, drive_permissions, personal_todos | 6 |
| `assessments` | program_versions, workflow_stages, workflow_transitions, qa_checklist_items, assignments, assignment_members, assignment_stage_history, assessment_submissions, submission_files, qa_reviews, qa_review_items | 7 |
| `scheduling` | consultant_availability, meetings, meeting_participants, booking_slots, meeting_minutes, meeting_minute_items, meeting_minute_files | 8 |
| `portal` | client_results | 9 |
| `finance` | project_contracts, payment_installments, project_expenses, compensation_plans, compensation_allocations, payouts | 10 |
| `extended_features` | custom_field_definitions, saved_filters, task_templates, forms, form_versions, form_responses, announcements, announcement_provinces, daily_metrics | 11 |

Baris tanpa nomor adalah rencana; nomornya diberikan saat fiturnya masuk `development`. Nomor yang sudah dipakai tidak pernah diubah.

**Penyesuaian yang diperlukan.** `user_roles.province_code` ditambahkan bersama tabel provinces, bila Koordinator Wilayah jadi dipakai. Dalam draft, `audit_logs.project_id` dan `documents.project_id` merujuk ke `projects`, yang baru ada di fase 6. SQLite mengizinkan rujukan ke tabel yang belum ada saat `CREATE TABLE`, tetapi penulisan ke tabel anak bisa gagal selama tabel induk belum ada. Karena itu kedua kolom ditambahkan lewat `ALTER TABLE` di `0007`. SQLite mengizinkannya karena kolom baru boleh NULL. `CHECK` pada `documents` yang menyebut `project_id` dipindahkan ke aplikasi, atau tabelnya dibuat ulang di `0007`.

## 3. Mengubah tabel di SQLite

SQLite hanya mendukung sebagian `ALTER TABLE`. Perubahan `CHECK`, tipe, atau foreign key butuh tabel baru: buat tabel baru, salin data, hapus tabel lama, ganti nama.

> **Bahaya:** menghapus tabel induk bisa ikut menghapus baris anak lewat `ON DELETE CASCADE`, walaupun `PRAGMA defer_foreign_keys = on` dipakai. Uji di salinan data dan bandingkan jumlah baris anak sebelum dan sesudahnya.

## 4. Alur penerapan

1. Buat migration dan test-nya di branch fitur.
2. CI menerapkan semua migration dari nol ke D1 lokal, lalu menjalankan test repository.
3. Setelah masuk `development`, migration diterapkan ke database development.
4. Rilis ke produksi: catat bookmark Time Travel, terapkan migration, deploy Worker, jalankan smoke test.
5. Bila gagal sebelum ada data baru, kembalikan ke bookmark. Bila sudah ada data baru, perbaiki dengan migration maju.

## 5. Seed data

| Jenis | Isi | Lingkungan |
|---|---|---|
| Referensi | 38 provinsi, kota/kabupaten, peran dan izin bawaan, tahap CRM, shift, program | Semua; memakai `INSERT ... ON CONFLICT DO NOTHING` |
| Super Admin pertama | Email dari parameter saat perintah dijalankan, tidak disimpan di repository | Sekali per lingkungan |
| Data contoh | Konsultan, klien, dan proyek fiktif | Hanya local dan development |

Data produksi tidak pernah disalin ke development. Sumber resmi kode wilayah: Kepmendagri 300.2.2-2138 Tahun 2025, lihat [REGION_DATA](regions/REGION_DATA.md).

## 6. Data awal dari sistem lama

Bila sudah ada data konsultan atau klien di spreadsheet atau Notion, data itu masuk lewat fitur impor aplikasi, sehingga validasinya sama dengan input biasa.
