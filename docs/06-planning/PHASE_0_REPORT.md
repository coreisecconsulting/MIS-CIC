# Phase 0 Report

**Tanggal:** 22 Desember 2026 · **Status:** selesai, menunggu persetujuan

## 1. Executive Summary

Dashboard bisa dibangun di Cloudflare dengan D1 sebagai database utama. Untuk 50–100 pengguna aktif harian, pemakaian diperkirakan di bawah 20% kuota Free. Rekomendasinya adalah satu aplikasi modular dengan TypeScript, Hono, React, dan D1, dibangun dalam sembilan fase sampai MVP, ditambah satu fase persiapan production.

Ketidakpastian terbesar adalah batas CPU 10 ms per request, dan ini akan diukur di Phase 1. Biaya yang perlu dianggarkan kemungkinan bukan Cloudflare, melainkan Google Workspace (sekitar US$14 per bulan) dan akun rapat.

Tidak ada dependency proyek, kode aplikasi, database Cloudflare, resource, commit, atau deployment yang dibuat. Untuk memeriksa dokumen, draft SQL dijalankan di SQLite sementara di memori dan diagram diperiksa dengan parser Mermaid, keduanya di ruang kerja terpisah di luar proyek.

## 2. Requirements Analysis Summary

Spesifikasi menghasilkan 51 functional requirements, 15 aturan bisnis, dan 9 kebutuhan nonfungsional. Kami menemukan 16 kontradiksi atau celah. Yang paling berpengaruh: tiga daftar tahap klien yang berbeda, data klien tanpa provinsi, aturan tampil konsultan di landing page yang bertentangan, shift 2 jam dengan Zoom Basic 40 menit, dan matriks hak akses yang belum mencakup beberapa modul. Lihat [REQUIREMENTS_ANALYSIS](../00-discovery/REQUIREMENTS_ANALYSIS.md).

## 3. Recommended Technology Stack

| Lapisan | Pilihan | Skor | Pesaing terdekat |
|---|---|---|---|
| Backend | TypeScript + Hono | 4,80 | TypeScript native 4,19 |
| Frontend | React + TypeScript + Vite | 4,68 | Vue 4,57 |
| Database access | Drizzle | 4,50 | Kysely 4,42 |

Selisih pada frontend dan database access tipis, sehingga Vue dan Kysely tetap layak. Lihat [TECH_STACK_ANALYSIS](../01-architecture/TECH_STACK_ANALYSIS.md).

## 4. Architecture Recommendation

Modular monolith dengan Clean Architecture pragmatis. Satu Worker menyajikan API dan file statis, karena tanpa CORS, cookie paling aman, dan request file statis gratis. Frontend dan backend bisa dipisah menjadi dua Worker di domain yang sama tanpa mengubah kode aplikasi. Lihat [SYSTEM_ARCHITECTURE](../01-architecture/SYSTEM_ARCHITECTURE.md).

## 5. Recommended Project Structure

Monorepo berisi `apps/api`, `apps/web`, `packages/contracts`, `database`, `e2e`, dan `docs`, dengan 16 modul bisnis. Batas modul diperiksa otomatis di CI. Lihat [PROJECT_STRUCTURE](../01-architecture/PROJECT_STRUCTURE.md).

## 6. Database & ERD Summary

75 tabel dalam 12 domain, dibuat bertahap. Keputusan pentingnya: satu akun per orang, delegasi klien per kelompok data, program berversi, penguncian slot untuk mencegah jadwal bentrok, uang sebagai rupiah utuh, dan file hanya sebagai metadata. Draft SQL sudah diperiksa di SQLite sementara di memori, bukan di D1. Lihat [ERD](../02-database/ERD.md).

## 7. Tools & Dependencies Summary

Alat inti dibatasi, dan satu alat per fungsi. Beberapa library populer sengaja dihindari karena sudah deprecated atau lama tidak dirilis. Lihat [TOOLS_AND_DEPENDENCIES](../05-development/TOOLS_AND_DEPENDENCIES.md).

## 8. Security Architecture Summary

Deny by default dengan empat lapis pemeriksaan: permission, resource, keadaan, dan field. Sesi dan izin dibaca dari D1, sehingga pencabutan langsung berlaku. Konsultan membuka file lewat dashboard, bukan langsung dari Drive, kecuali diputuskan lain. Tinjauan hukum UU PDP diperlukan sebelum go-live. Lihat [SECURITY_ARCHITECTURE](../03-security/SECURITY_ARCHITECTURE.md).

## 9. Cloudflare Free Plan Feasibility

| Pengguna aktif harian | Request | Rows read | Rows written | Kesimpulan |
|---|---|---|---|---|
| 50 | 5% | 9% | 4% | Cukup |
| 100 | 10% | 17% | 8% | Cukup |
| 500 | 47% | 80% | 40% | Mendekati batas |
| 1.000 | 94% | 159% | 80% | Perlu Workers Paid |

Angka ini adalah simulasi berdasarkan asumsi yang ditulis di [FREE_TIER_ANALYSIS](../04-infrastructure/FREE_TIER_ANALYSIS.md).

## 10. Estimated Infrastructure Cost

| Skenario | Per bulan, sebelum pajak dan domain |
|---|---|
| Paling hemat, dengan akun Gmail biasa | US$0 |
| Disarankan: 1 Workspace Business Standard dan Google Meet | sekitar US$14 |
| Dengan Zoom Pro | sekitar US$31 |
| Tambahan Workers Paid bila tumbuh | US$5 |

Harga Workspace dan Zoom berasal dari sumber sekunder, jadi periksa harga resmi sebelum berlangganan.

## 11. Implementation Roadmap

Foundation, Auth, Konsultan, Klien dan CRM, File dan Notifikasi, Proyek, Assessment dan QA, Jadwal, Portal dan Landing, lalu go-live MVP. Keuangan dan pelaporan menyusul. Lihat [IMPLEMENTATION_ROADMAP](IMPLEMENTATION_ROADMAP.md).

## 12. Architecture Decision Records

12 ADR. Hanya ADR-0001 (Cloudflare, D1, Google OAuth) yang berstatus accepted, karena sudah Anda tetapkan. Sebelas lainnya proposed. Lihat [daftar ADR](../01-architecture/adr/README.md).

## 13. Risks & Blockers

Risiko utama: CPU Free Plan, kebocoran data klien, kuota D1 habis pada jam kerja, akses Drive yang tertinggal, dan lingkup yang melebar. Tidak ada blocker untuk Phase 1. Lihat [RISK_REGISTER](../00-discovery/RISK_REGISTER.md).

## 14. Decisions Requiring Approval

**Sebelum Phase 1:**

1. Stack: TypeScript, Hono, React, Drizzle.
2. Arsitektur dan struktur monorepo, dengan satu Worker.
3. Arah rancangan database, termasuk penugasan selalu di dalam proyek.
4. Urutan fase dan batas MVP.
5. Izin menginstal dependency dan membuat repository.

**Sebelum fase terkait:** pertanyaan Q-01 sampai Q-10 di [OPEN_QUESTIONS](../00-discovery/OPEN_QUESTIONS.md).

## 15. Generated Documentation

README, CLAUDE.md, laporan ini, 27 dokumen yang diminta di `docs/`, serta 12 ADR beserta daftarnya.

## 16. Recommended Next Steps

1. Baca laporan ini, OPEN_QUESTIONS, dan AUTHORIZATION_MATRIX.
2. Setujui atau koreksi lima keputusan di bagian 14.
3. Setelah disetujui, Phase 1 dimulai mengikuti [BASE_PROJECT_PLAN](BASE_PROJECT_PLAN.md).

Pekerjaan berhenti di sini sampai ada persetujuan.
