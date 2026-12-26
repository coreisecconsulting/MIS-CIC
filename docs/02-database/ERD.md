# Entity Relationship Diagram

**Status:** proposed · **Tanggal:** 22 Desember 2026

Notasi: `||` tepat satu, `|o` nol atau satu, `o{` nol atau banyak.

## 1. Conceptual ERD

Hubungan bisnis tanpa detail teknis.

```mermaid
erDiagram
  ACCOUNT ||--o| CONSULTANT : "bisa menjadi"
  ACCOUNT ||--o| MEMBER : "bisa menjadi"
  MEMBER |o--o| CLIENT : "memiliki usaha"
  CLIENT ||--o{ FOLLOW_UP : "ditindaklanjuti lewat"
  CLIENT ||--o{ PROJECT : "dikerjakan dalam"
  PROJECT ||--|{ PROJECT_MEMBER : "dikerjakan oleh"
  ACCOUNT ||--o{ PROJECT_MEMBER : "berperan sebagai"
  CLIENT ||--o{ DELEGATION : "dibuka lewat"
  PROJECT ||--o{ DELEGATION : "menjadi alasan"
  PROJECT ||--o{ ASSIGNMENT : "berisi"
  PROGRAM ||--o{ ASSIGNMENT : "mengatur alur"
  ASSIGNMENT ||--o{ SUBMISSION : "menghasilkan"
  SUBMISSION ||--o| QA_REVIEW : "diperiksa dalam"
  SUBMISSION ||--o{ CLIENT_RESULT : "dibagikan sebagai"
  PROJECT ||--o{ MEETING : "mengadakan"
  MEETING ||--o| MINUTES : "dicatat dalam"
  PROJECT ||--o| CONTRACT : "bernilai"
  PROJECT ||--o{ COMPENSATION_PLAN : "dibagi menurut"
```

## 2. Logical ERD

Entitas utama, kunci alami, dan tabel penghubung.

```mermaid
erDiagram
  users ||--o| consultants : "profil internal"
  users ||--o| members : "profil umum"
  users ||--o{ user_roles : "peran sistem"
  roles ||--o{ user_roles : ""
  roles ||--o{ role_permissions : ""
  members |o--o| clients : "paling banyak satu usaha"
  crm_stages ||--o{ clients : "tahap kanonik"
  clients ||--o{ client_followups : ""
  clients ||--o{ consultation_requests : ""
  clients ||--o{ projects : ""
  clients ||--o{ client_delegations : ""
  projects ||--o{ client_delegations : ""
  client_delegations ||--|{ client_delegation_groups : "kelompok data"
  projects ||--|{ project_members : "peran proyek"
  users ||--o{ project_members : ""
  projects ||--o{ project_tasks : ""
  programs ||--|{ program_versions : ""
  program_versions ||--|{ workflow_stages : ""
  program_versions ||--o{ qa_checklist_items : ""
  projects ||--o{ assignments : ""
  program_versions ||--o{ assignments : "versi dikunci"
  assignments ||--|{ assignment_members : ""
  project_members ||--o{ assignment_members : ""
  assignments ||--o{ assessment_submissions : "versi 1, 2, 3"
  assessment_submissions ||--o| qa_reviews : ""
  qa_reviews ||--|{ qa_review_items : ""
  assessment_submissions ||--o{ client_results : ""
  projects |o--o{ meetings : ""
  meetings ||--|{ meeting_participants : ""
  meetings ||--o{ booking_slots : "kunci slot"
  meetings ||--o| meeting_minutes : ""
  projects ||--o| project_contracts : ""
  projects ||--o{ payment_installments : ""
  projects ||--o{ compensation_plans : ""
  compensation_plans ||--|{ compensation_allocations : ""
  project_members ||--o{ compensation_allocations : ""
  project_members ||--o{ payouts : ""
  documents ||--|{ document_versions : ""
  files |o--o{ document_versions : ""
```

## 3. Overview antardomain

```mermaid
flowchart LR
  ID["Identity & Access"]
  MA["Master Data"]
  CO["Consultants"]
  CL["Clients & CRM"]
  PG["Programs"]
  PR["Projects"]
  AS["Assessments & QA"]
  SC["Scheduling"]
  FI["Finance"]
  DO["Documents"]
  EN["Engagement"]
  OP["Operations"]
  ID --> CO
  ID --> CL
  MA --> CO
  MA --> CL
  PG --> CL
  CL --> PR
  ID --> PR
  PR --> AS
  PG --> AS
  DO --> AS
  PR --> SC
  CO --> SC
  CL --> SC
  PR --> FI
  PR --> DO
  ID --> EN
  ID --> OP
```

Panah berarti "dirujuk oleh".

## 4. Physical ERD per domain

Diagram ini dibuat dari draft SQL. Tabel milik domain ditampilkan lengkap dengan kolomnya. Tabel tanpa kolom berasal dari domain lain. Relasi audit seperti `created_by` dan `updated_by` ke `users` tidak digambar; semuanya tercantum di Data Dictionary.

### Identity & Access

```mermaid
erDiagram
  roles ||--o{ role_permissions : role_id
  provinces |o--o{ user_roles : province_code
  roles ||--o{ user_roles : role_id
  users ||--o{ user_roles : user_id
  users ||--o{ sessions : user_id
  clients |o--o{ consent_records : client_id
  users |o--o{ consent_records : user_id
  users {
    TEXT id PK
    TEXT realm
    TEXT email
    TEXT email_normalized UK
    TEXT google_sub UK
    TEXT full_name
    TEXT phone_e164 UK
    TEXT status
    TEXT disabled_reason
    INTEGER last_login_at
    INTEGER created_at
    INTEGER updated_at
    INTEGER version
  }
  roles {
    TEXT id PK
    TEXT key UK
    TEXT name
    INTEGER is_central
    INTEGER is_system
    INTEGER created_at
  }
  role_permissions {
    TEXT role_id PK, FK
    TEXT permission_key PK
    TEXT scope
  }
  user_roles {
    TEXT user_id PK, FK
    TEXT role_id PK, FK
    TEXT province_code FK
    TEXT granted_by FK
    INTEGER granted_at
  }
  sessions {
    TEXT id_hash PK
    TEXT user_id FK
    INTEGER created_at
    INTEGER last_seen_at
    INTEGER expires_at
    TEXT user_agent
    TEXT ip_hash
    INTEGER revoked_at
  }
  consent_records {
    TEXT id PK
    TEXT user_id FK
    TEXT client_id FK
    TEXT purpose
    TEXT policy_version
    INTEGER granted_at
    INTEGER withdrawn_at
  }
```

### Master Data & Configuration

```mermaid
erDiagram
  provinces ||--o{ cities : province_code
  master_options |o--o{ master_options : parent_option_id
  users ||--o{ saved_filters : user_id
  provinces {
    TEXT code PK
    TEXT name UK
    INTEGER sort_order
  }
  cities {
    TEXT code PK
    TEXT province_code FK
    TEXT name
  }
  master_options {
    TEXT id PK
    TEXT set_key
    TEXT code
    TEXT label
    TEXT parent_option_id FK
    INTEGER sort_order
    INTEGER is_active
    INTEGER version
    INTEGER created_at
    INTEGER updated_at
  }
  app_settings {
    TEXT key PK
    TEXT value_json
    INTEGER version
    TEXT updated_by FK
    INTEGER updated_at
  }
  custom_field_definitions {
    TEXT id PK
    TEXT entity_type
    TEXT key
    TEXT label
    TEXT data_type
    TEXT option_set_key
    TEXT field_group
    INTEGER is_required
    INTEGER is_filterable
    INTEGER sort_order
    INTEGER is_active
    INTEGER created_at
  }
  saved_filters {
    TEXT id PK
    TEXT user_id FK
    TEXT module_key
    TEXT name
    TEXT query_json
    INTEGER created_at
  }
  number_sequences {
    TEXT scope_key PK
    INTEGER last_value
  }
```

### Consultants

```mermaid
erDiagram
  files |o--o{ consultants : photo_file_id
  master_options ||--o{ consultants : cohort_option_id
  master_options ||--o{ consultants : class_origin_option_id
  cities ||--o{ consultants : city_code
  users ||--o| consultants : user_id
  master_options ||--o{ consultant_options : option_id
  consultants ||--o{ consultant_options : consultant_id
  provinces ||--o{ consultant_service_areas : province_code
  consultants ||--o{ consultant_service_areas : consultant_id
  consultants {
    TEXT id PK
    TEXT code UK
    TEXT user_id FK, UK
    TEXT nickname
    TEXT gender
    TEXT city_code FK
    TEXT class_origin_option_id FK
    TEXT cohort_option_id FK
    TEXT current_activity
    TEXT joined_on
    INTEGER is_available
    INTEGER availability_confirmed_at
    INTEGER availability_prompted_at
    TEXT photo_file_id FK
    INTEGER is_hidden_on_landing
    TEXT personal_meeting_url
    TEXT internal_notes
    TEXT custom_fields_json
    INTEGER archived_at
    INTEGER created_at
    INTEGER updated_at
    INTEGER version
  }
  consultant_options {
    TEXT consultant_id PK, FK
    TEXT option_id PK, FK
  }
  consultant_service_areas {
    TEXT consultant_id PK, FK
    TEXT province_code PK, FK
  }
```

### Members, Clients & CRM

```mermaid
erDiagram
  files |o--o{ members : logo_file_id
  master_options ||--o{ members : business_sector_option_id
  cities ||--o{ members : city_code
  users ||--o| members : user_id
  consultants |o--o{ intake_sources : consultant_id
  users |o--o{ clients : pic_user_id
  intake_sources |o--o{ clients : intake_source_id
  crm_board_columns |o--o{ crm_stages : board_column_key
  users ||--o{ clients : created_by
  crm_stages ||--o{ clients : crm_stage_id
  master_options |o--o{ clients : capital_source_option_id
  master_options |o--o{ clients : revenue_range_option_id
  master_options |o--o{ clients : operating_phase_option_id
  master_options |o--o{ clients : daily_manager_option_id
  master_options |o--o{ clients : duty_clarity_option_id
  master_options |o--o{ clients : pay_scheme_option_id
  cities |o--o{ clients : city_code
  master_options |o--o{ clients : business_age_option_id
  master_options |o--o{ clients : legal_form_option_id
  master_options |o--o{ clients : sector_option_id
  master_options |o--o{ clients : ownership_option_id
  members |o--o| clients : member_id
  crm_stages ||--o{ client_stage_history : to_stage_id
  crm_stages |o--o{ client_stage_history : from_stage_id
  clients ||--o{ client_stage_history : client_id
  users ||--o{ client_followups : pic_user_id
  clients ||--o{ client_followups : client_id
  projects ||--o{ client_delegations : project_id
  users ||--o{ client_delegations : user_id
  clients ||--o{ client_delegations : client_id
  client_delegations ||--o{ client_delegation_groups : delegation_id
  consultation_shifts |o--o{ consultation_requests : preferred_shift_id
  programs ||--o{ consultation_requests : program_id
  clients ||--o{ consultation_requests : client_id
  members ||--o{ consultation_requests : member_id
  files |o--o{ client_results : file_id
  assessment_submissions ||--o{ client_results : submission_id
  clients ||--o{ client_results : client_id
  members {
    TEXT id PK
    TEXT user_id FK, UK
    TEXT city_code FK
    TEXT district_name
    TEXT business_name
    TEXT business_sector_option_id FK
    TEXT business_address
    TEXT logo_file_id FK
    INTEGER created_at
    INTEGER updated_at
  }
  crm_board_columns {
    TEXT key PK
    TEXT label
    INTEGER sort_order
    INTEGER version
  }
  crm_stages {
    TEXT id PK
    TEXT key UK
    TEXT label
    TEXT board_column_key FK
    TEXT portal_step_key
    TEXT client_status
    INTEGER sort_order
    INTEGER version
  }
  intake_sources {
    TEXT id PK
    TEXT code UK
    TEXT label
    TEXT kind
    TEXT consultant_id FK
    INTEGER is_active
  }
  clients {
    TEXT id PK
    TEXT code UK
    TEXT member_id FK, UK
    TEXT owner_name
    TEXT owner_phone_e164
    TEXT owner_position
    TEXT business_name
    TEXT ownership_option_id FK
    TEXT sector_option_id FK
    TEXT legal_form_option_id FK
    TEXT business_age_option_id FK
    TEXT city_code FK
    INTEGER employee_count
    INTEGER branch_count
    TEXT pay_scheme_option_id FK
    TEXT duty_clarity_option_id FK
    TEXT daily_manager_option_id FK
    TEXT business_model
    TEXT operating_phase_option_id FK
    TEXT revenue_range_option_id FK
    TEXT capital_source_option_id FK
    TEXT crm_stage_id FK
    TEXT qualification
    TEXT lost_reason
    TEXT intake_source_id FK
    TEXT pic_user_id FK
    TEXT drive_folder_id
    TEXT custom_fields_json
    TEXT created_by FK
    INTEGER archived_at
    INTEGER created_at
    INTEGER updated_at
    INTEGER version
  }
  client_stage_history {
    TEXT id PK
    TEXT client_id FK
    TEXT from_stage_id FK
    TEXT to_stage_id FK
    TEXT reason
    TEXT changed_by FK
    INTEGER changed_at
  }
  client_followups {
    TEXT id PK
    TEXT client_id FK
    TEXT channel
    TEXT pic_user_id FK
    TEXT due_on
    INTEGER done_at
    TEXT summary
    TEXT next_action
    TEXT no_next_reason
    INTEGER stopped_at
    TEXT created_by FK
    INTEGER created_at
  }
  client_delegations {
    TEXT id PK
    TEXT client_id FK
    TEXT user_id FK
    TEXT project_id FK
    TEXT granted_by FK
    INTEGER granted_at
    INTEGER expires_at
    INTEGER revoked_at
    TEXT revoked_by FK
    TEXT revoke_reason
  }
  client_delegation_groups {
    TEXT delegation_id PK, FK
    TEXT field_group PK
  }
  consultation_requests {
    TEXT id PK
    TEXT member_id FK
    TEXT client_id FK
    TEXT program_id FK
    TEXT needs_text
    TEXT preferred_on
    TEXT preferred_shift_id FK
    TEXT status
    TEXT idempotency_key UK
    INTEGER created_at
    INTEGER updated_at
  }
  client_results {
    TEXT id PK
    TEXT client_id FK
    TEXT submission_id FK
    TEXT title
    TEXT summary
    TEXT file_id FK
    TEXT published_by FK
    INTEGER published_at
    INTEGER withdrawn_at
  }
```

### Programs & Workflow Configuration

```mermaid
erDiagram
  programs |o--o{ programs : replaced_by_program_id
  programs ||--o{ program_versions : program_id
  program_versions ||--o{ workflow_stages : program_version_id
  workflow_stages ||--o{ workflow_transitions : to_stage_id
  workflow_stages ||--o{ workflow_transitions : from_stage_id
  program_versions ||--o{ qa_checklist_items : program_version_id
  programs {
    TEXT id PK
    TEXT key UK
    TEXT name
    INTEGER is_requestable
    INTEGER has_assessment
    TEXT replaced_by_program_id FK
    INTEGER is_active
  }
  program_versions {
    TEXT id PK
    TEXT program_id FK, UK
    INTEGER version_no
    TEXT status
    TEXT published_by FK
    INTEGER published_at
  }
  workflow_stages {
    TEXT id PK
    TEXT program_version_id FK
    TEXT key
    TEXT name
    TEXT kind
    TEXT actor
    INTEGER default_days
    INTEGER sort_order
  }
  workflow_transitions {
    TEXT from_stage_id PK, FK
    TEXT to_stage_id PK, FK
  }
  qa_checklist_items {
    TEXT id PK
    TEXT program_version_id FK
    TEXT label
    TEXT guidance
    INTEGER is_required
    INTEGER sort_order
  }
```

### Assignments, Assessments & QA

```mermaid
erDiagram
  workflow_stages ||--o{ assignments : current_stage_id
  program_versions ||--o{ assignments : program_version_id
  projects ||--o{ assignments : project_id
  project_members ||--o{ assignment_members : project_member_id
  assignments ||--o{ assignment_members : assignment_id
  workflow_stages ||--o{ assignment_stage_history : to_stage_id
  workflow_stages |o--o{ assignment_stage_history : from_stage_id
  assignments ||--o{ assignment_stage_history : assignment_id
  users ||--o{ assessment_submissions : submitted_by
  document_versions |o--o{ assessment_submissions : template_version_id
  assignments ||--o{ assessment_submissions : assignment_id
  files ||--o{ submission_files : file_id
  assessment_submissions ||--o{ submission_files : submission_id
  users ||--o{ qa_reviews : reviewer_user_id
  assessment_submissions ||--o| qa_reviews : submission_id
  qa_checklist_items ||--o{ qa_review_items : checklist_item_id
  qa_reviews ||--o{ qa_review_items : review_id
  assignments {
    TEXT id PK
    TEXT code UK
    TEXT project_id FK
    TEXT program_version_id FK
    TEXT current_stage_id FK
    TEXT stage_due_on
    TEXT status
    TEXT created_by FK
    INTEGER created_at
    INTEGER closed_at
    INTEGER updated_at
    INTEGER version
  }
  assignment_members {
    TEXT assignment_id PK, FK, UK
    TEXT project_member_id PK, FK
    TEXT role
  }
  assignment_stage_history {
    TEXT id PK
    TEXT assignment_id FK
    TEXT from_stage_id FK
    TEXT to_stage_id FK
    TEXT note
    TEXT changed_by FK
    INTEGER changed_at
  }
  assessment_submissions {
    TEXT id PK
    TEXT assignment_id FK
    INTEGER version_no
    TEXT template_version_id FK
    TEXT note
    TEXT status
    TEXT submitted_by FK
    INTEGER submitted_at
    TEXT lead_approved_by FK
    INTEGER lead_approved_at
    TEXT idempotency_key UK
  }
  submission_files {
    TEXT submission_id PK, FK
    TEXT file_id PK, FK
  }
  qa_reviews {
    TEXT id PK
    TEXT submission_id FK, UK
    TEXT reviewer_user_id FK
    TEXT verdict
    TEXT summary
    INTEGER reviewed_at
  }
  qa_review_items {
    TEXT review_id PK, FK
    TEXT checklist_item_id PK, FK
    TEXT result
    TEXT note
  }
```

### Project Workspace

```mermaid
erDiagram
  clients ||--o{ projects : client_id
  users ||--o{ project_members : user_id
  projects ||--o{ project_members : project_id
  programs |o--o{ task_templates : program_id
  users |o--o{ project_tasks : assignee_user_id
  projects ||--o{ project_tasks : project_id
  users ||--o{ task_comments : author_user_id
  project_tasks ||--o{ task_comments : task_id
  files ||--o{ task_files : file_id
  project_tasks ||--o{ task_files : task_id
  projects {
    TEXT id PK
    TEXT code UK
    TEXT name
    TEXT client_id FK
    TEXT status
    TEXT starts_on
    TEXT target_ends_on
    INTEGER closed_at
    TEXT drive_folder_id
    TEXT idempotency_key UK
    TEXT created_by FK
    INTEGER created_at
    INTEGER updated_at
    INTEGER version
  }
  project_members {
    TEXT id PK
    TEXT project_id FK, UK
    TEXT user_id FK
    TEXT project_role
    TEXT added_by FK
    INTEGER joined_at
    INTEGER left_at
  }
  task_templates {
    TEXT id PK
    TEXT program_id FK
    TEXT title
    TEXT description
    INTEGER due_offset_days
    INTEGER sort_order
    INTEGER is_active
  }
  project_tasks {
    TEXT id PK
    TEXT project_id FK
    TEXT title
    TEXT description
    TEXT assignee_user_id FK
    TEXT status
    TEXT due_on
    INTEGER sort_order
    TEXT created_by FK
    INTEGER created_at
    INTEGER updated_at
    INTEGER completed_at
    INTEGER version
  }
  task_comments {
    TEXT id PK
    TEXT task_id FK
    TEXT author_user_id FK
    TEXT body
    INTEGER created_at
    INTEGER deleted_at
  }
  task_files {
    TEXT task_id PK, FK
    TEXT file_id PK, FK
  }
```

### Scheduling, Meetings & Minutes

```mermaid
erDiagram
  consultation_shifts ||--o{ consultant_availability : shift_id
  consultants ||--o{ consultant_availability : consultant_id
  meetings |o--o{ meetings : rescheduled_from_id
  users |o--o{ meetings : chair_user_id
  consultation_shifts |o--o{ meetings : shift_id
  consultation_requests |o--o{ meetings : request_id
  clients |o--o{ meetings : client_id
  projects |o--o{ meetings : project_id
  users |o--o{ meeting_participants : user_id
  meetings ||--o{ meeting_participants : meeting_id
  meetings ||--o{ booking_slots : meeting_id
  users |o--o{ meeting_minutes : note_taker_user_id
  meetings ||--o| meeting_minutes : meeting_id
  users |o--o{ meeting_minute_items : pic_user_id
  meeting_minutes ||--o{ meeting_minute_items : minutes_id
  files ||--o{ meeting_minute_files : file_id
  meeting_minutes ||--o{ meeting_minute_files : minutes_id
  consultation_shifts {
    TEXT id PK
    TEXT name
    INTEGER start_minute
    INTEGER end_minute
    INTEGER weekday
    INTEGER is_active
    INTEGER sort_order
  }
  consultant_availability {
    TEXT consultant_id PK, FK
    TEXT available_on PK
    TEXT shift_id PK, FK
  }
  meetings {
    TEXT id PK
    TEXT kind
    TEXT project_id FK
    TEXT client_id FK
    TEXT request_id FK
    TEXT title
    TEXT agenda
    INTEGER starts_at
    INTEGER ends_at
    TEXT shift_id FK
    TEXT venue
    TEXT location_text
    TEXT join_url
    TEXT passcode
    TEXT external_meeting_id
    TEXT calendar_event_id
    TEXT sync_status
    TEXT status
    TEXT outcome_note
    TEXT chair_user_id FK
    TEXT rescheduled_from_id FK
    TEXT created_by FK
    INTEGER created_at
    INTEGER updated_at
    INTEGER version
  }
  meeting_participants {
    TEXT id PK
    TEXT meeting_id FK
    TEXT user_id FK
    TEXT guest_name
    TEXT guest_email
    TEXT attendance
  }
  booking_slots {
    TEXT resource_key PK
    INTEGER slot_start_at PK
    TEXT meeting_id FK
  }
  meeting_minutes {
    TEXT id PK
    TEXT meeting_id FK, UK
    TEXT invitation_no UK
    TEXT category
    TEXT note_taker_user_id FK
    TEXT conclusion
    INTEGER filled_at
    TEXT updated_by FK
    INTEGER updated_at
    INTEGER version
  }
  meeting_minute_items {
    TEXT id PK
    TEXT minutes_id FK
    INTEGER sort_order
    TEXT discussion
    TEXT follow_up
    TEXT due_on
    TEXT pic_user_id FK
    TEXT pic_name
  }
  meeting_minute_files {
    TEXT minutes_id PK, FK
    TEXT file_id PK, FK
  }
```

### Project Finance

```mermaid
erDiagram
  projects ||--o| project_contracts : project_id
  files |o--o{ payment_installments : proof_file_id
  projects ||--o{ payment_installments : project_id
  files |o--o{ project_expenses : proof_file_id
  projects ||--o{ project_expenses : project_id
  projects ||--o{ compensation_plans : project_id
  project_members ||--o{ compensation_allocations : project_member_id
  compensation_plans ||--o{ compensation_allocations : plan_id
  files |o--o{ payouts : proof_file_id
  project_members ||--o{ payouts : project_member_id
  project_contracts {
    TEXT project_id PK, FK
    INTEGER contract_value_idr
    TEXT scheme_note
    TEXT updated_by FK
    INTEGER updated_at
    INTEGER version
  }
  payment_installments {
    TEXT id PK
    TEXT project_id FK
    INTEGER seq_no
    TEXT description
    INTEGER amount_idr
    TEXT due_on
    TEXT status
    TEXT paid_on
    TEXT proof_file_id FK
    TEXT updated_by FK
    INTEGER updated_at
  }
  project_expenses {
    TEXT id PK
    TEXT project_id FK
    TEXT spent_on
    TEXT description
    INTEGER amount_idr
    TEXT proof_file_id FK
    TEXT recorded_by FK
    INTEGER created_at
    INTEGER voided_at
  }
  compensation_plans {
    TEXT id PK
    TEXT project_id FK, UK
    INTEGER version_no
    TEXT status
    INTEGER basis_amount_idr
    INTEGER institution_amount_idr
    TEXT proposed_by FK
    INTEGER proposed_at
    TEXT decided_by FK
    INTEGER decided_at
  }
  compensation_allocations {
    TEXT id PK
    TEXT plan_id FK
    TEXT project_member_id FK
    INTEGER share_bps
    INTEGER amount_idr
  }
  payouts {
    TEXT id PK
    TEXT project_member_id FK
    INTEGER amount_idr
    TEXT paid_on
    TEXT proof_file_id FK
    TEXT recorded_by FK
    INTEGER created_at
    INTEGER voided_at
    TEXT void_reason
    TEXT idempotency_key UK
  }
```

### Files, Documents & Forms

```mermaid
erDiagram
  users |o--o{ files : uploaded_by
  projects |o--o{ documents : project_id
  programs |o--o{ documents : program_id
  files |o--o{ document_versions : file_id
  documents ||--o{ document_versions : document_id
  users ||--o{ document_downloads : user_id
  document_versions ||--o{ document_downloads : document_version_id
  projects ||--o{ drive_permissions : project_id
  users ||--o{ drive_permissions : user_id
  projects |o--o{ forms : project_id
  forms ||--o{ form_versions : form_id
  users |o--o{ form_responses : respondent_user_id
  form_versions ||--o{ form_responses : form_version_id
  files {
    TEXT id PK
    TEXT drive_file_id UK
    TEXT name
    TEXT mime_type
    INTEGER size_bytes
    TEXT status
    TEXT uploaded_by FK
    INTEGER created_at
  }
  documents {
    TEXT id PK
    TEXT kind
    TEXT title
    TEXT program_id FK
    TEXT project_id FK
    TEXT created_by FK
    INTEGER created_at
    INTEGER archived_at
  }
  document_versions {
    TEXT id PK
    TEXT document_id FK
    INTEGER version_no
    TEXT file_id FK
    TEXT body_markdown
    TEXT change_note
    TEXT created_by FK
    INTEGER created_at
  }
  document_downloads {
    INTEGER id PK
    TEXT document_version_id FK
    TEXT user_id FK
    INTEGER downloaded_at
  }
  drive_permissions {
    TEXT id PK
    TEXT drive_folder_id
    TEXT user_id FK
    TEXT project_id FK
    TEXT drive_permission_id
    TEXT access_role
    TEXT state
    INTEGER updated_at
  }
  forms {
    TEXT id PK
    TEXT title
    TEXT project_id FK
    TEXT public_token UK
    TEXT status
    TEXT created_by FK
    INTEGER created_at
  }
  form_versions {
    TEXT id PK
    TEXT form_id FK
    INTEGER version_no
    TEXT schema_json
    INTEGER created_at
  }
  form_responses {
    TEXT id PK
    TEXT form_version_id FK
    TEXT respondent_user_id FK
    TEXT answers_json
    INTEGER submitted_at
    TEXT idempotency_key UK
  }
```

### Notifications & Personal Productivity

```mermaid
erDiagram
  users ||--o{ notifications : user_id
  provinces ||--o{ announcement_provinces : province_code
  announcements ||--o{ announcement_provinces : announcement_id
  users ||--o{ personal_todos : user_id
  notifications {
    TEXT id PK
    TEXT user_id FK
    TEXT type
    TEXT title
    TEXT body
    TEXT link_path
    TEXT dedupe_key UK
    INTEGER read_at
    INTEGER created_at
  }
  announcements {
    TEXT id PK
    TEXT title
    TEXT body
    INTEGER published_at
    INTEGER expires_at
    TEXT created_by FK
  }
  announcement_provinces {
    TEXT announcement_id PK, FK
    TEXT province_code PK, FK
  }
  personal_todos {
    TEXT id PK
    TEXT user_id FK
    TEXT title
    TEXT due_on
    INTEGER done_at
    INTEGER created_at
  }
```

### Operations, Integrations & Reporting

```mermaid
erDiagram
  projects |o--o{ audit_logs : project_id
  users |o--o{ audit_logs : actor_user_id
  integration_jobs {
    TEXT id PK
    TEXT kind
    TEXT dedupe_key UK
    TEXT payload_json
    TEXT status
    INTEGER attempts
    INTEGER next_attempt_at
    INTEGER lease_until
    TEXT last_error
    TEXT result_json
    INTEGER created_at
    INTEGER finished_at
  }
  integration_tokens {
    TEXT provider PK
    TEXT access_token_enc
    INTEGER expires_at
  }
  import_jobs {
    TEXT id PK
    TEXT entity_type
    TEXT file_name
    TEXT duplicate_mode
    INTEGER total_rows
    INTEGER next_chunk_no
    INTEGER created_count
    INTEGER updated_count
    INTEGER skipped_count
    TEXT status
    TEXT created_by FK
    INTEGER created_at
    INTEGER finished_at
  }
  daily_metrics {
    TEXT metric_on PK
    TEXT metric_key PK
    TEXT dimension_key PK
    INTEGER value
  }
  audit_logs {
    INTEGER id PK
    INTEGER occurred_at
    TEXT actor_user_id FK
    TEXT action
    TEXT entity_type
    TEXT entity_id
    TEXT project_id FK
    TEXT metadata_json
    TEXT request_id
    TEXT ip_hash
  }
```
