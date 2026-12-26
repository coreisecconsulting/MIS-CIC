# Dashboard CORe ISEC Consulting

Platform operasional untuk lembaga konsultan bisnis syariah: database konsultan, CRM klien, IBC dan Pre-Assessment, ruang proyek, jadwal, keuangan proyek, portal klien, dan landing page.

## Teknologi

TypeScript · Hono di Cloudflare Workers · Cloudflare D1 · React dan Vite · Google OAuth, Drive, Calendar, Gmail · Zoom atau Google Meet

Status pengerjaan: [PROGRESS](docs/06-planning/PROGRESS.md).

## Menjalankan di komputer

Yang dibutuhkan: Git, Node.js 24, dan pnpm 12 (`npm install --global pnpm@12`).

```sh
pnpm install
pnpm dev
```

Buka <http://localhost:5173/app>, lalu pilih salah satu akun contoh. API berjalan di port 8787. Database lokal dan data contohnya dibuat otomatis. Akun Cloudflare atau Google belum diperlukan.

| Perintah | Fungsi |
|---|---|
| `pnpm check` | Semua pemeriksaan, sama seperti CI. [Kapan dibutuhkan](docs/05-development/GIT_WORKFLOW.md#7-pemeriksaan-menurut-risiko) |
| `pnpm format` | Merapikan kode |
| `pnpm test:unit` | Test cepat tanpa runtime Cloudflare |
| `pnpm db:migrate:local` | Menerapkan migration ke database lokal |
| `pnpm smoke <alamat>` | Memeriksa aplikasi yang sudah berjalan |

## Mulai membaca

| Anda ingin | Baca |
|---|---|
| Membuat fitur bersama Claude, tanpa latar belakang developer | [PANDUAN_PENGEMBANG_FITUR](docs/PANDUAN_PENGEMBANG_FITUR.md) |
| Mengetahui aturan branch, push, dan Pull Request | [GIT_WORKFLOW](docs/05-development/GIT_WORKFLOW.md) |
| Menambah fitur dengan pola yang sama | [FEATURE_RECIPE](docs/05-development/FEATURE_RECIPE.md) |
| Memutuskan hal yang masih terbuka | [OPEN_QUESTIONS](docs/00-discovery/OPEN_QUESTIONS.md) |
| Memahami kebutuhan | [REQUIREMENTS_ANALYSIS](docs/00-discovery/REQUIREMENTS_ANALYSIS.md) |
| Memahami arsitektur | [SYSTEM_ARCHITECTURE](docs/01-architecture/SYSTEM_ARCHITECTURE.md) dan [ADR](docs/01-architecture/adr/README.md) |
| Melihat rancangan database | [ERD](docs/02-database/ERD.md) dan [DATABASE_DESIGN](docs/02-database/DATABASE_DESIGN.md) |
| Memeriksa hak akses | [AUTHORIZATION_MATRIX](docs/03-security/AUTHORIZATION_MATRIX.md) |
| Mengetahui biaya | [FREE_TIER_ANALYSIS](docs/04-infrastructure/FREE_TIER_ANALYSIS.md) |
| Mengetahui urutan pengerjaan | [IMPLEMENTATION_ROADMAP](docs/06-planning/IMPLEMENTATION_ROADMAP.md) |
| Mengembangkan bersama Claude | [CLAUDE.md](CLAUDE.md) |

## Semua dokumen

- **Discovery:** [REQUIREMENTS_ANALYSIS](docs/00-discovery/REQUIREMENTS_ANALYSIS.md) · [REQUIREMENTS_TRACEABILITY](docs/00-discovery/REQUIREMENTS_TRACEABILITY.md) · [OPEN_QUESTIONS](docs/00-discovery/OPEN_QUESTIONS.md) · [RISK_REGISTER](docs/00-discovery/RISK_REGISTER.md)
- **Architecture:** [TECH_STACK_ANALYSIS](docs/01-architecture/TECH_STACK_ANALYSIS.md) · [SYSTEM_ARCHITECTURE](docs/01-architecture/SYSTEM_ARCHITECTURE.md) · [PROJECT_STRUCTURE](docs/01-architecture/PROJECT_STRUCTURE.md) · [MODULE_BOUNDARIES](docs/01-architecture/MODULE_BOUNDARIES.md) · [ADR](docs/01-architecture/adr/README.md)
- **Database:** [DATABASE_DESIGN](docs/02-database/DATABASE_DESIGN.md) · [ERD](docs/02-database/ERD.md) · [DATA_DICTIONARY](docs/02-database/DATA_DICTIONARY.md) · [DRAFT_SQL_SCHEMA](docs/02-database/DRAFT_SQL_SCHEMA.md) · [MIGRATION_STRATEGY](docs/02-database/MIGRATION_STRATEGY.md)
- **Security:** [SECURITY_ARCHITECTURE](docs/03-security/SECURITY_ARCHITECTURE.md) · [AUTHORIZATION_MATRIX](docs/03-security/AUTHORIZATION_MATRIX.md)
- **Infrastructure:** [CLOUDFLARE_ARCHITECTURE](docs/04-infrastructure/CLOUDFLARE_ARCHITECTURE.md) · [FREE_TIER_ANALYSIS](docs/04-infrastructure/FREE_TIER_ANALYSIS.md) · [INTEGRATION_STRATEGY](docs/04-infrastructure/INTEGRATION_STRATEGY.md) · [DEPLOYMENT_STRATEGY](docs/04-infrastructure/DEPLOYMENT_STRATEGY.md)
- **Development:** [TOOLS_AND_DEPENDENCIES](docs/05-development/TOOLS_AND_DEPENDENCIES.md) · [CODING_STANDARDS](docs/05-development/CODING_STANDARDS.md) · [API_STANDARDS](docs/05-development/API_STANDARDS.md) · [TESTING_STRATEGY](docs/05-development/TESTING_STRATEGY.md) · [GIT_WORKFLOW](docs/05-development/GIT_WORKFLOW.md) · [FEATURE_RECIPE](docs/05-development/FEATURE_RECIPE.md) · [PANDUAN_PENGEMBANG_FITUR](docs/PANDUAN_PENGEMBANG_FITUR.md)
- **Planning:** [IMPLEMENTATION_ROADMAP](docs/06-planning/IMPLEMENTATION_ROADMAP.md) · [BASE_PROJECT_PLAN](docs/06-planning/BASE_PROJECT_PLAN.md) · [PROGRESS](docs/06-planning/PROGRESS.md) · [PHASE_1_SPIKES](docs/06-planning/PHASE_1_SPIKES.md) · [PHASE_0_REPORT](docs/06-planning/PHASE_0_REPORT.md)
