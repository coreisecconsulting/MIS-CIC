# Requirements Traceability

**Status:** proposed · **Tanggal:** 22 Desember 2026
Endpoint memakai awalan `/api/v1`. Fase mengikuti [IMPLEMENTATION_ROADMAP](../06-planning/IMPLEMENTATION_ROADMAP.md). Kode test (TC) dijelaskan di [TESTING_STRATEGY](../05-development/TESTING_STRATEGY.md).

| Kebutuhan | Modul | Tabel utama | Endpoint utama | Fase | Test |
|---|---|---|---|---|---|
| FR-AUTH-01, 02 | identity | users, sessions | `/auth/google/start`, `/auth/google/callback` (tanpa awalan) | 2 | TC-AUTH |
| FR-AUTH-03 | identity | sessions, audit_logs | `/me/sessions`, `/auth/logout-all` | 2 | TC-AUTH |
| FR-USR-01 | identity | roles, role_permissions, user_roles | `/admin/users`, `/admin/roles` | 2 | TC-AUTHZ |
| FR-MST-01 | master-data | master_options, provinces, cities | `/master/options` | 2 | TC-CRUD |
| FR-CUS-01 | master-data | custom_field_definitions | `/admin/custom-fields` | 11 | TC-FIELD |
| FR-AUD-01 | audit | audit_logs | `/admin/audit-logs` | 2 | TC-AUDIT |
| FR-CON-01, 04 | consultants | consultants, consultant_options | `/consultants` | 3 | TC-CRUD, TC-AUTHZ |
| FR-CON-02 | consultants | import_jobs | `/consultants/imports`, `/consultants/export` | 3 | TC-IMPORT |
| FR-CON-03 | consultants | consultants | `/me/consultant-profile/availability` | 3, 11 | TC-JOB |
| FR-CON-05 | master-data | saved_filters | `/me/saved-filters` | 11 | TC-CRUD |
| FR-CON-06 | projects | tidak ada tabel baru | `/projects/candidates` | opsional | - |
| FR-MEM-01 | clients | members, consent_records | `/public/members` | 4 | TC-AUTH, TC-DUP |
| FR-MEM-02 | clients | members, users | `/members` | 4 | TC-AUTHZ |
| FR-CLI-01 | clients | clients | `/clients` | 4 | TC-CRUD, TC-FIELD |
| FR-CLI-02 | client-access | client_delegations, client_delegation_groups | `/clients/{id}/delegations` | 6 | TC-DELEG |
| FR-CLI-03 | documents | integration_jobs, files | proses latar | 5 | TC-INTEG |
| FR-CLI-04 | clients | intake_sources | `/admin/intake-sources` | 11 | TC-CRUD |
| FR-CRM-01, 02 | clients | crm_stages, client_followups, client_stage_history | `/clients/{id}/stage`, `/clients/{id}/followups` | 4, 11 | TC-CRM |
| FR-PRG-01 | programs | programs, program_versions, workflow_stages | `/admin/programs` | 7 | TC-WORKFLOW |
| FR-ASG-01, 03 | assignments | assignments, assignment_stage_history | `/assignments`, `/assignments/{id}/transitions` | 7 | TC-WORKFLOW |
| FR-ASG-02 | assignments | assessment_submissions, submission_files | `/assignments/{id}/submissions` | 7 | TC-DUP |
| FR-QA-01 | assignments | qa_reviews, qa_review_items | `/submissions/{id}/review` | 7 | TC-WORKFLOW |
| FR-PRJ-01 | projects | projects, number_sequences | `/projects` | 6 | TC-CODE |
| FR-PRJ-02 | projects | project_members | `/projects/{code}/members` | 6 | TC-AUTHZ |
| FR-TSK-01 | projects | project_tasks, task_comments, task_files, task_templates | `/projects/{code}/tasks` | 6, 11 | TC-CRUD |
| FR-SCH-01 | scheduling | consultant_availability, booking_slots | `/availability`, `/meetings` | 8 | TC-BOOK |
| FR-SCH-02 | scheduling | meetings, integration_jobs | `/meetings` | 8 | TC-INTEG |
| FR-SCH-03 | scheduling | meeting_participants | `/projects/{code}/meetings` | 8 | TC-FIELD |
| FR-SCH-04 | notifications | integration_jobs, notifications | proses latar | 8 | TC-JOB |
| FR-MIN-01, 02 | scheduling | meeting_minutes, meeting_minute_items | `/meetings/{id}/minutes` | 8 | TC-AUTHZ, TC-CODE |
| FR-DOC-01, 02 | documents | documents, document_versions, document_downloads | `/documents` | 5 | TC-CRUD |
| FR-FRM-01 | documents | forms, form_versions, form_responses | `/projects/{code}/forms`, `/public/forms/{token}` | 11 | TC-DUP |
| FR-LND-01 | landing | app_settings, daily_metrics | `/public/landing`, `/admin/landing` | 9 | TC-PUBLIC |
| FR-PRT-01, 02 | portal | client_results, consultation_requests | `/portal/requests`, `/portal/results`, `/portal/engagement` | 9, 10 | TC-PORTAL |
| FR-FIN-01 | finance | project_contracts, payment_installments, project_expenses | `/projects/{code}/finance` | 10 | TC-MONEY |
| FR-FIN-02 | finance | compensation_plans, compensation_allocations | `/projects/{code}/compensation-plans` | 10 | TC-MONEY |
| FR-FIN-03 | finance | payouts | `/me/earnings`, `/reports/earnings` | 10 | TC-FIELD |
| FR-NTF-01 | notifications | notifications | `/notifications` | 5 | TC-JOB |
| FR-NTF-02 | notifications | announcements | `/announcements` | 11 | TC-CRUD |
| FR-TDO-01 | notifications | personal_todos | `/me/todos` | 6 | TC-AUTHZ |
| FR-DSH-01 | reporting | daily_metrics | `/dashboard/summary` | 4 (dasar), 11 | TC-AUTHZ |
| FR-RPT-01 | reporting | daily_metrics | `/reports` | 11, opsional | TC-AUTHZ |

Fitur tanpa rancangan karena masih usulan: kalkulator imbalan (FR-FIN-04) dan WhatsApp (FR-SCH-05).

## 2. Pemetaan layar prototipe ke API dan tabel

**Status:** proposed · **Tanggal:** 22 Desember 2026. Endpoint dan tabel baru ditunda sampai fase fiturnya; tidak ada yang dibuat di Phase 2B.

Menghubungkan layar di [PROTOTYPE_ANALYSIS](../07-prototype/PROTOTYPE_ANALYSIS.md) dengan tabel di atas. Endpoint bertanda `*` belum ada di tabel di atas dan merupakan **usulan**. Kolom "Hak akses" merujuk baris [AUTHORIZATION_MATRIX](../03-security/AUTHORIZATION_MATRIX.md) (proposed). Nama permission baru di kode ditentukan bersama fiturnya; tidak ada yang ditambahkan sekarang.

| Layar | Kebutuhan | Modul | Endpoint | Tabel utama | Hak akses (baris matriks) | Fase |
|---|---|---|---|---|---|---|
| P-01 Landing | FR-LND-01 | landing | `GET /public/landing` | app_settings, consultants, daily_metrics | Publik | 9 |
| P-02 Masuk | FR-AUTH-01, 02 | identity | `/auth/google/start`, `/auth/google/callback` | users, sessions | Publik | 2 |
| P-03 Gabung member | FR-MEM-01 | clients | `POST /public/members` | members, consent_records, users | Publik setelah login Google | 4 |
| P-04 Daftar konsultasi publik | FR-CLI-04 | clients | `POST /public/intake/{code}`* | intake_sources, clients | Publik; tertahan Q-07 | 11 |
| C-01 Beranda Pusat | FR-DSH-01 | reporting | `GET /dashboard/summary`, `GET /dashboard/agenda`* | daily_metrics, meetings, project_tasks, client_followups | Dashboard Pusat | 4, 11 |
| C-02 To-do | FR-TDO-01 | notifications | `/me/todos` | personal_todos | To-do pribadi | 6 |
| C-03 Database Konsultan | FR-CON-01 | consultants | `GET /consultants` | consultants, consultant_options, users | Database Konsultan | 3 |
| C-04 Detail konsultan | FR-CON-01, 03 | consultants | `GET /consultants/{id}`*, `PATCH /consultants/{id}`* | consultants | Database Konsultan; field WA dan email | 3 |
| C-05 Impor, ekspor | FR-CON-02 | consultants | `/consultants/imports`, `/consultants/export` | import_jobs, audit_logs | Ekspor data konsultan | 3 |
| C-06 Galeri foto | FR-CON-04 | consultants | `GET /consultants/photos`* | consultants, files | Database Konsultan | 11 |
| K-02 Sakelar Bersedia | FR-CON-03 | consultants | `/me/consultant-profile/availability` | consultants | Profil konsultan (pemilik) | 3 |
| K-07 Profil, foto | FR-CON-04 | consultants | `GET /me/consultant-profile`*, `PUT /me/photo`* | consultants, files | Profil konsultan (pemilik) | 3 |
| C-07, K-03 Verifikasi | FR-ASG-01, 03, FR-QA-01 | assignments | `/assignments`, `/assignments/{id}/transitions`, `/submissions/{id}/review` | assignments, assessment_submissions, qa_reviews | Progres Verifikasi; Persetujuan QA | 7 |
| C-08 Penugasan baru | FR-ASG-01 | assignments | `POST /projects/{code}/assignments`* | assignments, assignment_members | Progres Verifikasi | 7 |
| C-09, C-10 Proyek | FR-PRJ-01, 02 | projects | `/projects`, `/projects/{code}/members` | projects, project_members, number_sequences | Ruang Proyek | 6 |
| C-11 Tab Tugas | FR-TSK-01 | projects | `/projects/{code}/tasks` | project_tasks, task_comments | Ruang Proyek (bagian 3 matriks) | 6 |
| C-11 Tab Penghasilan | FR-FIN-01–03 | finance | `/projects/{code}/finance`, `/projects/{code}/compensation-plans` | project_contracts, payment_installments, compensation_allocations | Keuangan proyek; field keuangan | 10 |
| C-11 Tab Riwayat | FR-AUD-01 | audit | `GET /projects/{code}/activity`* | audit_logs | Ruang Proyek | 6 |
| C-12, C-13 Klien | FR-CLI-01, FR-CRM-01 | clients | `/clients`, `/clients/{id}/stage`, `/clients/{id}/followups` | clients, client_followups, client_stage_history | Data Klien; field data klien | 4 |
| C-13 Delegasi | FR-CLI-02 | client-access | `/clients/{id}/delegations` | client_delegations, client_delegation_groups | Delegasi klien | 6 |
| C-13 Bagikan hasil | FR-PRT-01 | portal | `POST /clients/{id}/results`* | client_results | Ruang Proyek: membagikan hasil | 9 |
| C-14 Database Member | FR-MEM-02 | clients | `/members`, `POST /members/{id}/deactivate`* | members, users | Database Member | 4 |
| C-15 CRM | FR-CRM-01 | clients | `GET /crm/board`* | clients, crm_stages | CRM dan follow up | 4 |
| C-17 Jadwal | FR-SCH-01, 02 | scheduling | `/availability`, `/meetings`, `/holidays`* | consultant_availability, booking_slots, meetings, holidays (usulan S-01) | Jadwal dan rapat | 8 |
| C-18 Dokumen | FR-DOC-01 | documents | `/documents` | documents, document_versions, document_downloads | Dokumen dan template | 5 |
| C-19 Imbalan | FR-DOC-02, FR-FIN-03 | documents, finance | `/documents`, `/me/earnings`, `/reports/earnings` | documents, payouts | Panduan imbalan; field penghasilan | 5, 10 |
| C-20 Pengaturan landing | FR-LND-01 | landing | `/admin/landing` | app_settings | Kelola landing page | 9 |
| C-21 Pengaturan | FR-MST-01, FR-CUS-01 | master-data | `/master/options`, `/admin/custom-fields`, `/admin/shifts`* | master_options, custom_field_definitions, consultation_shifts | Kelola master data | 2, 8, 11 |
| C-22 Notifikasi | FR-NTF-01 | notifications | `/notifications`, `POST /notifications/read-all`* | notifications | Pengguna sendiri | 5 |
| C-23 Rapat | FR-SCH-02, 03 | scheduling | `/projects/{code}/meetings`, `GET /meetings/{id}` | meetings, meeting_participants | Jadwal dan rapat; link hanya untuk peserta | 8 |
| C-24 Notulensi | FR-MIN-01 | scheduling | `/meetings/{id}/minutes` | meeting_minutes, meeting_minute_items, meeting_minute_files | Notulensi | 8 |
| K-05 Klien Saya | FR-CLI-02 | client-access | `GET /me/delegated-clients`* | client_delegations, clients | Data Klien (T, delegasi) | 6 |
| M-01–M-05 Portal | FR-PRT-01, 02 | portal | `/portal/requests`, `/portal/results`, `/portal/engagement` | consultation_requests, client_results, payment_installments | Member (T) | 4, 9, 10 |
