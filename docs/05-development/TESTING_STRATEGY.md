# Testing Strategy

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Lapisan test

| Lapisan | Alat | Yang diuji | Kapan jalan |
|---|---|---|---|
| Unit | Vitest | Domain, policy, use case dengan port palsu | Setiap PR |
| Repository | Vitest dan D1 lokal | SQL, constraint, index | Setiap PR |
| API | Vitest dan plugin Cloudflare | Route sampai D1, sesi, CSRF, bentuk error | Setiap PR |
| Migration | Vitest | Semua migration dari nol, dan dari versi sebelumnya dengan data contoh | PR yang mengubah `database/` |
| Komponen | Testing Library | Form, tabel, empat keadaan halaman | Setiap PR |
| End-to-end | Batch UAT; Playwright di CI **belum ada** (2B.5B ditunda) | Alur inti di 375 px dan desktop | Per milestone |
| Performa | k6, `rows_read`, CPU | Endpoint utama | Phase R dan sebelum rilis besar |
| Keamanan | Test otorisasi, `pnpm audit`, pemeriksaan OWASP manual | - | Setiap PR dan Phase R |
| Smoke | Skrip kecil | Health, login, query baca | Setelah deploy |

Regression: setiap bug yang diperbaiki mendapat test yang gagal sebelum perbaikan.

Target cakupan bukan angka tunggal. Policy hak akses, uang, dan transisi tahap harus diuji di semua cabang. Kode tampilan sederhana tidak perlu.

## 2. Test prioritas

| Kode | Skenario | Hasil yang diharapkan |
|---|---|---|
| TC-AUTH | Pintu salah, email tidak terdaftar, state atau nonce salah, akun nonaktif, sesi dicabut | Login ditolak; sesi langsung mati |
| TC-AUTHZ | Setiap endpoint dipanggil oleh setiap peran | Sesuai AUTHORIZATION_MATRIX; dibuat dari tabel, bukan ditulis satu per satu |
| TC-DELEG | Klien tidak didelegasikan; delegasi dicabut; proyek ditutup; anggota keluar; delegasi kedaluwarsa | 404 pada request berikutnya |
| TC-FIELD | Kelompok data tidak dicentang; link rapat untuk yang tidak diundang; penghasilan anggota lain | Field tidak ada di response, bukan bernilai kosong |
| TC-BOOK | 20 permintaan bersamaan untuk slot yang sama; rapat yang tumpang tindih sebagian; batal lalu dipesan lagi | Tepat satu berhasil, sisanya 409 |
| TC-CODE | 50 proyek dibuat bersamaan; pergantian tahun WIB | Kode unik dan berurutan tanpa celah |
| TC-DUP | Request yang sama dikirim dua kali | Satu data, response kedua sama |
| TC-JOB | Cron berjalan dua kali atau berhenti di tengah | Satu notifikasi dan satu job per kejadian |
| TC-MONEY | Pembagian 3 x 33,33%; porsi berubah setelah ada pembayaran; pembayaran melebihi porsi | Total tepat; versi baru butuh persetujuan; kelebihan ditolak |
| TC-WORKFLOW | Lompat tahap; revisi berulang; program diubah saat penugasan berjalan | Transisi tidak sah ditolak; penugasan lama tidak berubah |
| TC-INTEG | Drive, Gmail, Calendar, Zoom menjawab 429, 500, timeout, 401 | Data bisnis tetap tersimpan; job dicoba ulang; error permanen terlihat |
| TC-CRM | Pindah tahap di CRM dan lewat penugasan | Portal dan papan menunjukkan tahap yang sama |
| TC-PORTAL | Member A membuka data member B; hasil belum dibagikan atau sudah ditarik | 404 |
| TC-PUBLIC | Response publik diperiksa terhadap daftar field | Tidak ada email, WA, atau konsultan tanpa persetujuan |
| TC-IMPORT | Email salah, WA ganda, provinsi tidak dikenal, potongan dikirim ulang | Baris ditandai; tidak ada data ganda |
| TC-CRUD | Pagination, filter, sort, arsip | Sesuai API_STANDARDS |
| TC-AUDIT | Tindakan sensitif | Tercatat tanpa nilai sensitif |

D1 lokal memproses query secara berurutan, sehingga test bersamaan membuktikan constraint, bukan perilaku jaringan. Satu uji ulang TC-BOOK dan TC-CODE dijalankan di lingkungan development.

## 3. Data dan layanan palsu

- Data test dibuat lewat builder, misalnya `aProject().withLead()`. Tidak ada data orang sungguhan.
- Google dan Zoom memakai adapter palsu yang bisa diperintah gagal. `fetch` keluar diblokir di semua test.
- Waktu dan ID disuntikkan, sehingga test tidak bergantung pada jam.

## 4. Pemeriksaan lokal dan CI

CI adalah penjaga utama dan menjalankan semuanya di setiap Pull Request, tanpa melewati bagian yang dianggap tidak terpengaruh.

| Job | Isi | Waktu, 26 Desember 2026 |
|---|---|---|
| Aturan branch dan migration | Tujuan, nama branch, migration lama | beberapa detik |
| Lint, tipe, batas modul | Biome, tipe, dependency-cruiser, test skrip, `pnpm audit` | sekitar 30 detik |
| Build dan test | Build, lalu seluruh test API dan web | sekitar 1,5 menit |

Di komputer sendiri cukup test yang terkait. Tingkat pemeriksaannya mengikuti [GIT_WORKFLOW bagian 7](GIT_WORKFLOW.md#7-pemeriksaan-menurut-risiko).

| Yang berubah | Test yang dijalankan |
|---|---|
| Domain atau use case | `pnpm --filter @cic/api exec vitest run --project unit <nama>` |
| Repository, route, atau migration | `pnpm --filter @cic/api exec vitest run --project integration <nama>` |
| Route atau izin | Ditambah `access` |
| Halaman atau komponen | `pnpm --filter @cic/web exec vitest run <folder fitur>` |
| Kontrak bersama | Test pemakainya di API dan web |

Test yang kadang gagal harus diperbaiki, bukan dilewati.
