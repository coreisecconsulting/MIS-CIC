# Phase 0 — Discovery & Architecture Planning
## Dashboard CORe ISEC Consulting

Bertindaklah sebagai Senior Software Architect, Senior Full Stack Developer, Database Architect, dan DevSecOps Engineer yang berpengalaman dalam membangun aplikasi production-ready menggunakan ekosistem Cloudflare.

Saya ingin membangun project baru bernama **Dashboard CORe ISEC Consulting** berdasarkan dokumen:

`Spesifikasi Sistem — Dashboard CORe ISEC Consulting (v0.1).md`

Baca dan pahami seluruh dokumen tersebut sebelum memberikan rekomendasi atau mengambil keputusan teknis.

## 1. Project Objectives

Saya ingin membangun aplikasi yang:

- Menerapkan Clean Architecture dan Clean Code sejak awal.
- Modular, scalable, maintainable, dan testable.
- Mudah dikembangkan secara bertahap oleh developer maupun non-developer dengan bantuan Claude AI.
- Memiliki pemisahan frontend dan backend yang jelas.
- Memungkinkan frontend dan backend dikembangkan, diuji, dan jika diperlukan di-deploy secara independen.
- Menggunakan relational database.
- Mengoptimalkan penggunaan Cloudflare Free Plan.
- Meminimalkan biaya infrastruktur dan maintenance.
- Aman untuk menyimpan data pribadi, data bisnis klien, dan data keuangan proyek.
- Tidak memerlukan refactoring besar ketika jumlah fitur bertambah.

## 2. Fixed Technology Decisions

Keputusan berikut sudah ditetapkan:

- Cloudflare sebagai platform deployment.
- Cloudflare Workers sebagai backend runtime.
- Cloudflare D1 sebagai primary relational database, menggantikan Notion.
- Mengutamakan seluruh layanan yang tersedia pada free tier.
- Google OAuth sebagai metode autentikasi.
- Mempertahankan kebutuhan integrasi Google Drive, Google Calendar, Gmail, dan Zoom sesuai spesifikasi.
- Tidak menggunakan Notion sebagai database utama.
- Tidak menggunakan VPS, dedicated server, atau microservices pada tahap awal.
- Tidak menggunakan layanan berbayar tanpa persetujuan.

Cloudflare KV, Cache API, Static Assets, Pages, Turnstile, Cron Triggers, R2, Queues, dan layanan Cloudflare lainnya boleh direkomendasikan apabila memang diperlukan, kompatibel, dan sesuai dengan batasan biaya.

Jangan menambahkan teknologi hanya karena tersedia.

## 3. Requirements Analysis

Analisis seluruh kebutuhan bisnis pada dokumen spesifikasi.

Identifikasi:

- Functional requirements.
- Non-functional requirements.
- Business rules.
- User roles dan permissions.
- Data ownership.
- Hubungan antarmodul.
- External integrations.
- Security requirements.
- Performance requirements.
- Potensi bottleneck.
- Kebutuhan yang ambigu atau saling bertentangan.
- Kebutuhan yang belum memiliki keputusan bisnis.
- Fitur yang berpotensi melampaui batas Cloudflare Free Plan.

Perhatikan secara khusus modul berikut:

- Authentication & Authorization.
- User & Role Management.
- Database Konsultan.
- Database Member.
- Data Klien.
- CRM Klien.
- Progres Verifikasi IBC dan Pre-Assessment.
- Assignment Management.
- Quality Assurance.
- Ruang Proyek.
- Project Members.
- Project Tasks.
- Project Finance.
- Notulensi Proyek.
- Jadwal dan Ketersediaan Konsultan.
- Dokumen dan Template.
- Dynamic Forms dan Custom Fields.
- Notification.
- Personal To-do.
- Member dan Client Portal.
- Landing Page Management.
- Master Data.
- Audit Logs.
- Dashboard dan Reporting.
- Google dan Zoom Integrations.

Pisahkan kebutuhan yang sudah disepakati, fitur bertanda [Usulan], asumsi teknis, dan keputusan yang masih membutuhkan konfirmasi.

Jangan mengubah kebutuhan bisnis tanpa persetujuan.

## 4. Programming Language & Framework Recommendation

Lakukan analisis objektif untuk menentukan bahasa pemrograman dan framework yang paling sesuai.

### Backend

Bandingkan minimal:

- JavaScript dengan Native Cloudflare Workers.
- TypeScript dengan Native Cloudflare Workers.
- TypeScript dengan Hono.
- Alternatif lain apabila memiliki manfaat yang signifikan.

### Frontend

Bandingkan minimal:

- Vanilla JavaScript.
- React + TypeScript + Vite.
- Vue + TypeScript + Vite.
- Next.js apabila relevan dengan kebutuhan aplikasi dan kompatibilitas Cloudflare.

### Database Access

Bandingkan:

- Native D1 API dengan prepared statements.
- Drizzle ORM.
- Prisma dengan adapter Cloudflare D1 yang kompatibel.
- Alternatif lain apabila diperlukan.

Gunakan kriteria penilaian:

- Cloudflare Workers compatibility.
- Cloudflare D1 compatibility.
- Performance.
- CPU dan memory consumption.
- Bundle size.
- Developer experience.
- Learning curve.
- Type safety.
- Maintainability.
- Testability.
- Security.
- Deployment complexity.
- Dependency stability.
- Kemudahan pengembangan menggunakan Claude AI.
- Free-tier suitability.
- Long-term scalability.

Buat decision matrix dengan skor 1–5, bobot penilaian, kelebihan, kekurangan, dan alasan setiap skor.

Berikan satu rekomendasi final technology stack beserta alasannya.

Jangan memilih teknologi hanya berdasarkan popularitas.

Verifikasi kompatibilitas, versi stabil, batasan runtime, dan free-tier limits menggunakan dokumentasi resmi terbaru. Cantumkan sumber dan tanggal verifikasi. Jika tidak dapat diverifikasi, tandai sebagai unverified.

## 5. Clean Architecture & Project Structure

Rekomendasikan arsitektur yang sesuai dengan kompleksitas aplikasi.

Bandingkan:

- Traditional Layered Architecture.
- Clean Architecture.
- Feature-based Architecture.
- Modular Monolith.
- Kombinasi Modular Monolith dan Clean Architecture.

Saya mengutamakan Clean Architecture yang pragmatis, bukan arsitektur yang terlalu kompleks atau overengineering.

Evaluasi penggunaan monorepo dengan pemisahan frontend dan backend.

Contoh awal yang dapat dievaluasi:

```text
core-isec-dashboard/
├── apps/
│   ├── web/
│   └── api/
├── packages/
├── database/
├── docs/
├── scripts/
└── .github/
```

Struktur tersebut bukan keputusan final. Berikan struktur yang menurut Anda paling sesuai.

Jelaskan pembagian tanggung jawab untuk:

- Domain layer.
- Application layer.
- Infrastructure layer.
- Presentation layer.
- Dependency injection dan composition root.
- Repository interfaces.
- Repository implementations.
- Entities.
- Value objects.
- Use cases.
- Controllers.
- Middleware.
- Validation schemas.
- DTOs.
- External integration adapters.
- Shared utilities.
- Configuration.
- Error handling.
- Database migrations.
- Testing.

Pastikan:

- Domain tidak bergantung pada framework.
- Business logic tidak ditempatkan di controller.
- Business logic tidak ditempatkan di repository.
- Application layer menggunakan abstraction untuk mengakses database dan external services.
- Cloudflare-specific bindings tidak tersebar ke seluruh business logic.
- Frontend tidak mengakses D1 atau external services secara langsung.
- Tidak ada circular dependencies.
- Tidak ada god files atau god services.
- Tidak ada duplikasi business logic.
- Shared packages tidak menjadi tempat penampungan seluruh kode.
- Setiap modul memiliki boundary dan public interface yang jelas.
- Frontend dan backend memiliki build serta deployment configuration yang jelas.

Berikan:

1. High-level architecture diagram menggunakan Mermaid.
2. Dependency direction diagram.
3. Complete recommended folder structure.
4. Penjelasan tanggung jawab setiap folder.
5. Contoh struktur lengkap modul Consultants.
6. Contoh struktur lengkap modul Projects.
7. Contoh alur request dari frontend hingga database.
8. Strategi komunikasi antarmodul.
9. Aturan dependency antarlayer.
10. Strategi deployment frontend dan backend.

Bandingkan deployment satu Worker dengan Static Assets versus deployment frontend dan backend secara terpisah. Pertimbangkan biaya request, CORS, cookie authentication, domain, dan maintenance.

## 6. Database Design & ERD

Rancang relational database menggunakan Cloudflare D1 dengan mempertimbangkan karakteristik SQLite.

Jangan sekadar menyalin struktur database Notion dari dokumen spesifikasi.

Lakukan normalisasi database hingga 3NF jika sesuai, dengan denormalisasi hanya apabila memiliki alasan performa yang jelas.

Analisis seluruh kebutuhan data, termasuk:

- Users, roles, permissions, dan sessions.
- Consultants dan consultant expertise.
- Members dan clients.
- Consultation requests.
- Client follow-ups dan CRM stages.
- Client data delegation.
- Programs dan configurable workflow stages.
- Assignments dan assignment members.
- Assessment submissions dan versioning.
- QA reviews dan QA checklists.
- Projects dan project members.
- Project tasks dan task comments.
- Project meetings dan meeting participants.
- Meeting minutes dan attendance.
- Project finances, payment installments, expenses, compensation allocations, dan payouts.
- Consultant availability dan consultation schedules.
- Documents dan document versions.
- Dynamic forms dan form responses.
- Custom field definitions dan values.
- Notifications.
- Announcements.
- Personal to-do.
- Master data.
- Landing page configuration.
- Audit logs.
- Integration jobs.

Daftar tersebut merupakan area analisis, bukan daftar tabel yang wajib dibuat satu per satu. Hindari tabel yang tidak diperlukan atau memiliki fungsi redundan.

### Database design requirements

Tentukan:

- Primary keys.
- Foreign keys.
- Cardinality.
- Junction tables.
- Unique constraints.
- Check constraints.
- Nullable dan non-nullable fields.
- Default values.
- Indexes.
- Composite indexes.
- Timestamp conventions.
- Soft delete dan archiving strategy.
- Referential integrity.
- Data retention.
- Migration strategy.
- Seed data strategy.
- Backup dan recovery strategy.
- Data ownership.
- Data access boundaries.

Berikan perhatian khusus terhadap:

1. Hubungan antara user, member, consultant, dan client agar tidak terjadi duplikasi identitas.
2. Pemisahan system roles dan project roles.
3. Hak akses klien berdasarkan delegasi hingga tingkat kelompok data.
4. Pencabutan akses ketika proyek atau penugasan selesai.
5. Program IBC dan Pre-Assessment yang dapat digabung melalui konfigurasi.
6. Workflow dan QA checklist yang dapat berubah tanpa merusak data historis.
7. Hubungan antara assignment, project, dan assessment agar tidak redundan.
8. Custom fields yang dapat ditambah tanpa mengubah schema database setiap kali.
9. Pencegahan double booking pada jadwal.
10. Pencegahan duplicate project code dan race condition pada nomor urut.
11. Konsistensi pembagian penghasilan dan pembayaran proyek.
12. Penyimpanan nilai uang tanpa floating-point rounding errors.
13. Penyimpanan metadata file Google Drive, bukan binary file di D1.
14. Idempotency untuk cron jobs dan external integrations.
15. Versioning dokumen, assessment, dan hasil QA.
16. Konsistensi status CRM dengan progres pada Client Portal.

Evaluasi penggunaan EAV, JSON, dan relational tables untuk dynamic fields. Jelaskan trade-off dan rekomendasi terbaik.

### Database deliverables

Buat:

- Conceptual ERD.
- Logical ERD.
- Physical ERD yang kompatibel dengan D1.
- ERD menggunakan Mermaid.
- Data dictionary lengkap.
- Daftar tabel berdasarkan domain.
- Penjelasan hubungan setiap tabel.
- Indexing strategy.
- Draft SQL schema.
- Draft database migration plan.
- Contoh query untuk kebutuhan utama.
- Analisis potensi bottleneck database.

Pisahkan ERD per domain agar mudah dibaca, kemudian buat satu overview ERD untuk keseluruhan sistem.

Draft SQL hanya berupa dokumentasi pada fase ini. Jangan menjalankan migration.

## 7. Tools & Dependencies

Rekomendasikan tools yang benar-benar dibutuhkan untuk development dan maintenance.

Analisis kategori berikut:

- Runtime dan package manager.
- Frontend framework.
- Backend framework.
- Database access dan ORM.
- Database migrations.
- Authentication.
- Authorization.
- Input validation.
- API documentation.
- UI components.
- Styling.
- Form management.
- Server state management.
- Client state management.
- Data table.
- Charts.
- Excel dan CSV import/export.
- Unit testing.
- Integration testing.
- End-to-end testing.
- Performance testing.
- Linting.
- Formatting.
- Git hooks.
- CI/CD.
- Logging.
- Monitoring.
- Dependency security scanning.
- Local development.
- Database inspection.

Untuk setiap rekomendasi, jelaskan:

- Nama tool atau library.
- Fungsi.
- Alasan pemilihan.
- Alternatif.
- Kompatibilitas dengan Cloudflare.
- Lisensi.
- Biaya.
- Risiko penggunaan.
- Apakah wajib, opsional, atau dapat ditunda.

Hindari dependency yang memiliki fungsi tumpang tindih.

Prioritaskan tools yang ringan, stabil, open-source, dan mudah dipelajari.

## 8. Cloudflare Free Plan Optimization

Analisis cara menjalankan aplikasi dengan biaya infrastruktur serendah mungkin.

Verifikasi batasan terbaru untuk:

- Workers requests.
- Workers CPU time.
- Workers memory.
- Static Assets.
- D1 rows read.
- D1 rows written.
- D1 storage.
- D1 query limitations.
- KV reads, writes, storage, dan consistency model.
- Cron Triggers.
- Turnstile.
- R2 dan Queues apabila direkomendasikan.
- Build dan deployment limits.

Analisis juga biaya dan batasan Google Workspace, Google Drive, Gmail, Google Calendar, Zoom, serta domain.

Jangan mengasumsikan seluruh external integrations gratis hanya karena Cloudflare memiliki free tier.

Buat simulasi penggunaan untuk:

- 50 pengguna aktif harian.
- 100 pengguna aktif harian.
- 500 pengguna aktif harian.
- 1.000 pengguna aktif harian.

Gunakan asumsi yang transparan mengenai jumlah request, query, rows read, rows written, polling, dan background jobs.

Rekomendasikan strategi:

- Static assets delivery.
- Server-side pagination.
- Efficient SQL queries.
- Indexing.
- Menghindari N+1 queries.
- Cache invalidation.
- Request deduplication.
- Lazy loading.
- Notification polling.
- Background job batching.
- Rate limiting.
- Public data caching.
- Private data isolation.
- Dashboard aggregation.
- Import/export optimization.
- External API retry dan exponential backoff.

D1 harus menjadi source of truth untuk data bisnis.

Evaluasi apakah KV diperlukan untuk session, cache, dan configuration. Jangan menjadikan KV sebagai primary storage untuk data relasional atau data yang membutuhkan strong consistency.

Jelaskan risiko eventual consistency pada session revocation dan permission changes.

Berikan estimasi kapan aplikasi berpotensi membutuhkan upgrade ke layanan berbayar.

## 9. Security Architecture

Rancang security architecture sejak awal.

Analisis dan rekomendasikan:

- Google OAuth dan account linking.
- Pemisahan login Member dan Konsultan/Tim Pusat.
- Session management.
- HttpOnly, Secure, dan SameSite cookies.
- Session expiration dan logout seluruh perangkat.
- RBAC.
- Resource-based authorization.
- Field-level authorization.
- Deny-by-default authorization.
- IDOR prevention.
- SQL injection prevention.
- XSS prevention.
- CSRF protection.
- OAuth state, nonce, dan PKCE sesuai flow.
- CORS policy.
- Rate limiting.
- Cloudflare Turnstile.
- File upload validation.
- Secret management.
- Sensitive data masking.
- Audit logging.
- Data privacy dan UU PDP.
- Google Drive permission management.
- Permission revocation.
- Financial data protection.

Jangan mengandalkan frontend untuk menegakkan hak akses.

Buat authorization matrix yang mencakup:

- System-level permissions.
- Module-level permissions.
- Project-level permissions.
- Resource ownership.
- Field-level permissions.

Pastikan konsultan tidak dapat membaca seluruh database klien, anggota proyek tidak dapat melihat penghasilan anggota lain tanpa izin, dan member hanya dapat melihat data serta hasil yang secara eksplisit dibagikan kepadanya.

Identifikasi konflik atau kekurangan pada matriks hak akses dokumen asli dan ajukan pertanyaan untuk dikonfirmasi.

## 10. Development Standards

Buat standar pengembangan yang dapat diikuti oleh developer maupun Claude AI.

Standar harus mencakup:

- SOLID principles.
- Clean Code.
- Naming conventions.
- File organization.
- Module boundaries.
- Type safety.
- Error handling.
- API response standards.
- REST API conventions.
- Database query conventions.
- Migration conventions.
- Testing requirements.
- Logging conventions.
- Security requirements.
- Documentation requirements.
- Dependency management.
- Git workflow.
- Pull Request workflow.
- Code review checklist.
- Definition of Done.

Gunakan pendekatan pragmatis. Jangan membuat abstraction, interface, atau design pattern yang tidak memberikan manfaat nyata.

Rekomendasikan Git workflow yang sederhana tetapi tetap aman:

- main untuk production.
- development untuk integration.
- feature/* untuk pengembangan fitur.
- fix/* untuk perbaikan bug.

Pisahkan environment local, development, dan production, termasuk D1 database, secrets, serta external integration credentials.

## 11. Testing & CI/CD Strategy

Buat strategi pengujian yang mencakup:

- Unit testing untuk domain dan use cases.
- Repository integration testing menggunakan local D1.
- API integration testing.
- Authentication testing.
- Authorization testing.
- Database migration testing.
- Frontend component testing.
- End-to-end testing.
- Regression testing.
- Performance testing.
- Security testing.
- Smoke testing.

External integrations harus menggunakan mock atau test environment selama pengujian.

Prioritaskan pengujian untuk:

- Akses data klien yang tidak didelegasikan.
- Akses kelompok data klien yang tidak diizinkan.
- Pencabutan permission.
- Double booking.
- Concurrent project code generation.
- Duplicate submissions.
- Duplicate notifications.
- Pembagian penghasilan.
- Kegagalan Google Drive, Gmail, Calendar, dan Zoom.
- Konsistensi data ketika external integration gagal.

Rekomendasikan CI/CD yang efisien dan tidak memperlambat pengembangan fitur secara berlebihan.

## 12. Implementation Roadmap

Buat roadmap pengembangan secara incremental.

Pisahkan antara fase perencanaan, pembangunan fondasi, dan implementasi fitur.

Gunakan usulan berikut sebagai bahan evaluasi:

- Phase 0 — Discovery & Architecture Planning.
- Phase 1 — Base Project & Engineering Foundation.
- Phase 2 — Authentication, Authorization & Master Data.
- Phase 3 — Consultant Management.
- Phase 4 — Member, Client & CRM Management.
- Phase 5 — Assignment, Assessment & QA.
- Phase 6 — Project Workspace.
- Phase 7 — Scheduling & External Integrations.
- Phase 8 — Project Finance.
- Phase 9 — Client Portal & Public Landing Page.
- Phase 10 — Reporting & Notifications.
- Phase 11 — Security, Performance & Production Readiness.

Sesuaikan urutan fase berdasarkan dependency antarmodul dan kebutuhan bisnis.

Untuk setiap fase, jelaskan:

- Objective.
- Scope.
- Prerequisites.
- Tasks.
- Deliverables.
- Dependencies.
- Acceptance criteria.
- Testing requirements.
- Risks.
- Estimasi kompleksitas.
- Definition of Done.

Pisahkan fitur MVP, post-MVP, dan optional features.

Jangan membangun seluruh fitur sekaligus.

## 13. Documentation Deliverables

Setelah menyelesaikan analisis, buat dokumentasi berikut dalam format Markdown:

```text
docs/
├── 00-discovery/
│   ├── REQUIREMENTS_ANALYSIS.md
│   ├── REQUIREMENTS_TRACEABILITY.md
│   ├── OPEN_QUESTIONS.md
│   └── RISK_REGISTER.md
├── 01-architecture/
│   ├── TECH_STACK_ANALYSIS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── PROJECT_STRUCTURE.md
│   ├── MODULE_BOUNDARIES.md
│   └── adr/
├── 02-database/
│   ├── DATABASE_DESIGN.md
│   ├── ERD.md
│   ├── DATA_DICTIONARY.md
│   ├── DRAFT_SQL_SCHEMA.md
│   └── MIGRATION_STRATEGY.md
├── 03-security/
│   ├── SECURITY_ARCHITECTURE.md
│   └── AUTHORIZATION_MATRIX.md
├── 04-infrastructure/
│   ├── CLOUDFLARE_ARCHITECTURE.md
│   ├── FREE_TIER_ANALYSIS.md
│   ├── INTEGRATION_STRATEGY.md
│   └── DEPLOYMENT_STRATEGY.md
├── 05-development/
│   ├── TOOLS_AND_DEPENDENCIES.md
│   ├── CODING_STANDARDS.md
│   ├── API_STANDARDS.md
│   ├── TESTING_STRATEGY.md
│   └── GIT_WORKFLOW.md
└── 06-planning/
    ├── IMPLEMENTATION_ROADMAP.md
    ├── BASE_PROJECT_PLAN.md
    └── PROGRESS.md
```

Buat juga draft:

- `README.md`
- `CLAUDE.md`

CLAUDE.md harus menjadi panduan utama untuk seluruh sesi pengembangan Claude berikutnya, mencakup keputusan arsitektur, aturan dependency, security constraints, coding standards, testing requirements, dan workflow pengembangan.

Tandai keputusan yang belum disetujui sebagai proposed, bukan accepted.

Pertahankan dokumen spesifikasi asli tanpa perubahan.

## 14. Execution Rules

Pada fase ini, lakukan discovery, analysis, dan architecture planning saja.

Diperbolehkan:

- Membaca dokumen spesifikasi.
- Memeriksa kondisi workspace secara read-only.
- Memeriksa environment development secara read-only.
- Melakukan riset dokumentasi resmi.
- Membandingkan teknologi.
- Membuat diagram.
- Merancang ERD.
- Membuat draft SQL.
- Membuat dokumentasi Markdown.

Dilarang sebelum mendapatkan persetujuan:

- Menginisialisasi aplikasi.
- Menginstal dependencies.
- Membuat source code aplikasi.
- Membuat database Cloudflare D1.
- Membuat KV namespace.
- Menjalankan database migrations.
- Membuat Cloudflare resources.
- Melakukan deployment.
- Mengubah konfigurasi sistem.
- Mengakses production credentials.
- Membuat commit atau push.
- Mengubah dokumen spesifikasi asli.
- Mengaktifkan layanan berbayar.

Jangan langsung melanjutkan ke Phase 1.

## 15. Final Report

Setelah Phase 0 selesai, berikan laporan dengan format:

1. Executive Summary.
2. Requirements Analysis Summary.
3. Recommended Technology Stack.
4. Architecture Recommendation.
5. Recommended Project Structure.
6. Database & ERD Summary.
7. Tools & Dependencies Summary.
8. Security Architecture Summary.
9. Cloudflare Free Plan Feasibility.
10. Estimated Infrastructure Cost.
11. Implementation Roadmap.
12. Architecture Decision Records.
13. Risks & Blockers.
14. Decisions Requiring Approval.
15. Generated Documentation.
16. Recommended Next Steps.

Jelaskan alasan di balik setiap keputusan teknis utama.

Apabila terdapat kebutuhan bisnis yang belum jelas, jangan mengarang keputusan. Dokumentasikan pertanyaan, alternatif, dampak, dan rekomendasi sementara.

Setelah menyampaikan laporan, berhenti dan tunggu persetujuan saya sebelum memulai Phase 1 — Base Project & Engineering Foundation.

Gunakan bahasa Indonesia untuk penjelasan dan dokumentasi, serta bahasa Inggris untuk penamaan teknis, folder, file, database tables, dan code identifiers.