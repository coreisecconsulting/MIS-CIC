# Module Boundaries

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal:** 22 Desember 2026

## 1. Daftar modul

| Modul | Tanggung jawab | Tabel yang dimiliki | Tingkat |
|---|---|---|---|
| identity | Login, sesi, pengguna, peran, persetujuan data | users, members, roles, role_permissions, user_roles, sessions, consent_records | Penuh |
| audit | Mencatat dan menampilkan riwayat | audit_logs | Ringan |
| master-data | Wilayah, pilihan, setelan, kolom tambahan, filter tersimpan, nomor urut | provinces, cities, master_options, app_settings, custom_field_definitions, saved_filters, number_sequences | Ringan |
| notifications | Lonceng, pengumuman, to-do | notifications, announcements, announcement_provinces, personal_todos | Ringan |
| documents | File, dokumen, template, formulir, izin Drive | files, documents, document_versions, document_downloads, drive_permissions, forms, form_versions, form_responses | Penuh |
| consultants | Profil dan ketersediaan umum konsultan | consultants, consultant_options, consultant_service_areas | Penuh |
| programs | Program, versi alur, checklist | programs, program_versions, workflow_stages, workflow_transitions, qa_checklist_items | Penuh |
| client-access | Delegasi klien | client_delegations, client_delegation_groups | Penuh |
| clients | Klien, CRM, follow up, pengajuan | clients, crm_stages, client_stage_history, client_followups, intake_sources, consultation_requests, pipelines, pipeline_stages, service_cases, service_case_history | Penuh |
| projects | Ruang Proyek, anggota, tugas | projects, project_members, project_tasks, task_comments, task_files, task_templates | Penuh |
| assignments | Penugasan, submit, QA, hasil untuk klien | assignments, assignment_members, assignment_stage_history, assessment_submissions, submission_files, qa_reviews, qa_review_items, client_results | Penuh |
| scheduling | Shift, ketersediaan, rapat, notulensi | consultation_shifts, consultant_schedules, consultant_weekly_shifts, consultant_date_exceptions, scheduling_closed_dates, scheduling_settings, meetings, meeting_participants, booking_slots, meeting_minutes, meeting_minute_items, meeting_minute_files | Penuh |
| finance | Kontrak, termin, biaya, pembagian, pembayaran | project_contracts, payment_installments, project_expenses, compensation_plans, compensation_allocations, payouts | Penuh |
| portal | Tampilan gabungan untuk member | tidak ada | Ringan, hanya baca |
| landing | Halaman publik dan pengaturannya | tidak ada; memakai app_settings | Ringan |
| reporting | Dashboard, tren, laporan | daily_metrics | Ringan, hanya baca |
| platform/outbox | Job integrasi dan impor | integration_jobs, integration_tokens, import_jobs | Infrastruktur |

## 2. Arah dependency antarmodul

```mermaid
flowchart BT
  identity
  audit
  master[master-data] --> identity
  notifications --> identity
  documents --> identity
  consultants --> master
  consultants --> documents
  programs --> master
  access[client-access] --> identity
  clients --> access
  clients --> master
  clients --> programs
  projects --> clients
  projects --> consultants
  projects --> access
  projects --> notifications
  assignments --> projects
  assignments --> programs
  assignments --> documents
  scheduling --> projects
  scheduling --> clients
  scheduling --> consultants
  finance --> projects
  portal --> clients
  portal --> assignments
  portal --> scheduling
  portal --> finance
  landing --> consultants
  landing --> master
  reporting --> projects
  reporting --> assignments
  reporting --> scheduling
  reporting --> finance
```

Panah berarti "bergantung pada". Tidak ada siklus. Semua modul juga boleh memakai identity (untuk `Actor`) dan audit; panah itu tidak digambar agar terbaca.

## 3. Cara modul berkomunikasi

| Kebutuhan | Cara | Contoh |
|---|---|---|
| Membaca data modul lain | Memanggil fungsi di `public.ts` | assignments memanggil `projects.getProjectAccess()` |
| Menulis di beberapa modul sekaligus | Fungsi publik mengembalikan perintah tulis untuk `UnitOfWork` yang sama | Membuat proyek juga membuat delegasi dan notifikasi |
| Reaksi dari modul di bawah ke modul di atas | Composition root mendaftarkan handler, dipanggil sebelum commit | `projects` ditutup; `scheduling` memeriksa rapat yang belum selesai |
| Efek ke layanan luar | Baris di `integration_jobs` | Membuat folder Drive |

Tidak ada event bus atau message broker. Handler hanyalah fungsi biasa yang dipanggil dalam proses yang sama.

**Sinkron tahap CRM.** Saat penugasan mencapai tahap tertentu, modul assignments memanggil `clients.proposeStageChange()`. Tahap hanya boleh maju otomatis; langkah mundur atau Tidak Lanjut dilakukan manusia.

## 4. Aturan kepemilikan tabel

1. Hanya modul pemilik yang boleh `INSERT`, `UPDATE`, atau `DELETE` pada tabelnya.
2. Modul lain membaca lewat `public.ts`.
3. **Pengecualian terbatas:** query daftar, `reporting`, `portal`, dan pemeriksaan di `client-access` boleh melakukan `JOIN` baca ke tabel modul lain demi menghindari N+1. Query itu ditempatkan di `infrastructure/*-query.ts` dan tidak mengembalikan entity.
4. Foreign key antarmodul diizinkan, karena integritas data lebih penting daripada kemurnian batas dalam satu database.

## 5. Isi `public.ts`

`public.ts` hanya mengekspor fungsi dan tipe yang benar-benar dipakai modul lain. Repository, tabel Drizzle, dan entity tidak boleh diekspor. Perubahan pada file ini perlu diperiksa lebih teliti saat review karena berdampak ke modul lain.
