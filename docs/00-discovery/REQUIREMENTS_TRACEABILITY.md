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
| FR-CON-03 | consultants | consultants | `/me/availability-status` | 3, 11 | TC-JOB |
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
