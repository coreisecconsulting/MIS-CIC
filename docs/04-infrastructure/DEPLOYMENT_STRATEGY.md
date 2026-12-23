# Deployment Strategy

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Lingkungan

| Aspek | Local | Development | Production |
|---|---|---|---|
| Worker | `wrangler dev` dan Vite | `core-isec-dashboard-dev` | `core-isec-dashboard` |
| D1 | File lokal Wrangler | `core-isec-dev` | `core-isec-prod` |
| Google dan Zoom | Adapter palsu | Project dan akun uji | Akun lembaga |
| Email | Dicetak ke konsol | Dialihkan ke satu alamat | Asli |
| Data | Fiktif | Fiktif | Asli |
| Secret | `.dev.vars` | Workers Secrets | Workers Secrets |
| Sumber | Laptop | Cabang `development` | Cabang `main` |

Kuota Free berlaku per akun, jadi development dan production berbagi 100.000 request dan 5 juta rows read per hari. Bila anggaran dan pengelolaan memungkinkan, akun Cloudflare terpisah untuk production lebih aman.

## 2. Alur rilis

```mermaid
flowchart LR
  F["feature/* atau fix/*"] -->|PR dan CI| D["development"]
  D -->|deploy otomatis| E["Lingkungan development"]
  D -->|PR rilis| M["main"]
  M -->|persetujuan manual| P["Production"]
  P --> S["Smoke test"]
  S -->|gagal| R["Rollback"]
```

Langkah rilis production:

1. Build frontend dan API dari commit yang sama.
2. Catat bookmark Time Travel D1.
3. Terapkan migration yang kompatibel dengan versi lama.
4. Deploy Worker.
5. Smoke test: halaman utama, `/api/v1/health`, login, dan satu query baca.
6. Beri tag versi dan catatan rilis.

## 3. Rollback

| Masalah | Tindakan |
|---|---|
| Kode salah | `wrangler rollback` ke versi sebelumnya; tersedia 100 versi terbaru |
| Migration salah, belum ada data baru | Restore ke bookmark |
| Migration salah, sudah ada data baru | Perbaiki dengan migration maju |

Rollback Worker tidak mengembalikan isi D1. Karena itu migration selalu memakai pola expand lalu contract. Frontend memuat ulang halaman bila file bundle lama tidak ditemukan setelah rilis.

## 4. CI/CD

GitHub Actions dipakai untuk pemeriksaan dan deploy, sehingga hanya ada satu pipeline. Workers Builds (3.000 menit per bulan di Free) menjadi alternatif. Kuota menit GitHub Actions untuk repository privat **unverified**.

Deploy production memerlukan persetujuan di GitHub Environment. Token Cloudflare di CI hanya boleh mengubah Worker dan D1 milik proyek ini.

Worker Previews (100 per Worker di Free) bisa memberi URL per branch. Ini ditunda, karena URL-nya publik secara bawaan dan login Google butuh redirect URI terdaftar.

## 5. Memisahkan frontend dan backend nanti

1. Buat Worker baru khusus aset untuk `apps/web` di domain yang sama.
2. Pasang route `/api/*` dan `/auth/*` ke Worker API.
3. Hapus blok `assets` dari Worker API.

Cookie, URL, dan kode aplikasi tidak berubah. Lakukan ini hanya bila jadwal rilis keduanya memang perlu terpisah.

## 6. Hal yang disiapkan pemilik proyek

Yang dibutuhkan: repository GitHub (Phase 1), akun Cloudflare (Phase 1 untuk development), project Google Cloud uji (Phase 2), akun Google lembaga (Phase 5), akun rapat (Phase 8), dan domain (Phase R).

## 7. Menyiapkan development (sekali saja)

Untuk deploy pertama, ikuti [DEPLOYMENT_CHECKLIST](DEPLOYMENT_CHECKLIST.md), yang memakai dashboard dan membagi tugas per orang. Bagian ini dan bagian 8 adalah ringkasan teknisnya.

1. Di folder `apps/api`, masuk ke akun Cloudflare: `pnpm exec wrangler login`.
2. Buat database: `pnpm exec wrangler d1 create core-isec-dev --location apac`. Salin `database_id` ke `env.development` di `wrangler.jsonc`. ID ini bukan secret.
3. Buat API token Cloudflare dengan templat **Edit Cloudflare Workers** ditambah **D1: Edit**, hanya untuk akun ini. Token harus boleh membuat Worker baru, karena deploy pertama membuatnya.
4. Di GitHub, buat Environment `development`, lalu isi:

| Jenis | Nama | Isi |
|---|---|---|
| Secret | `CLOUDFLARE_API_TOKEN` | Token dari langkah 3 |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | ID akun Cloudflare |
| Variable | `DEVELOPMENT_URL` | Alamat Worker development |

5. Isi variable `DEPLOY_DEVELOPMENT` dengan `true` di tingkat **repository**, bukan Environment, karena dibaca sebelum job dimulai.

Setelah itu setiap push ke `development` yang lolos CI akan menerapkan migration, deploy, dan menjalankan smoke test. Jangan mengirim token lewat chat atau menyimpannya di repository.

## 8. Menyiapkan login Google (sekali per lingkungan)

Selama kredensial belum diisi, halaman login menampilkan "Login Google belum disiapkan".

1. Di [Google Cloud Console](https://console.cloud.google.com/auth/clients), buat project uji, lalu isi layar persetujuan. Scope cukup `openid`, `email`, dan `profile`.
2. Buat OAuth client jenis **Web application**. Authorized redirect URI: `https://<alamat aplikasi>/auth/google/callback`.
3. Dari folder `apps/api`, isi keduanya sebagai secret. Nilainya diketik di terminal, jangan dikirim lewat chat:

```sh
pnpm exec wrangler secret put GOOGLE_CLIENT_ID --env development
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET --env development
```

4. Buat Super Admin pertama. Perintah ini mencetak SQL untuk ditempel di konsol D1 (Cloudflare Dashboard, database `core-isec-dev`, tab Console):

```sh
node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"
```

5. Masuk dengan akun Google itu, lalu daftarkan pengguna lain dari menu **Pengguna**.
