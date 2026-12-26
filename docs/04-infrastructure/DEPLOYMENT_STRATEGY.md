# Deployment Strategy

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Lingkungan

| Aspek | Local | Development | Production |
|---|---|---|---|
| Worker | `wrangler dev` dan Vite | `core-isec-dashboard-dev` | `core-isec-dashboard-prod` |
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
  D -->|per milestone, atas persetujuan| E["Lingkungan development"]
  D -->|PR rilis| M["main"]
  M -->|dijalankan dengan tangan| P["Production"]
  P --> S["Smoke test"]
  S -->|gagal| R["Rollback"]
```

### Rilis production

Hanya lewat workflow **Rilis production** (`.github/workflows/deploy-production.yml`), dijalankan pemilik proyek dengan tangan. Tidak ada push atau penggabungan yang memasang production. Workflow ini baru bisa dijalankan setelah berkasnya ada di `main`.

1. Ubah `DEPLOY_PRODUCTION` di tingkat repository menjadi `true`.
2. **Actions → Rilis production → Run workflow**, dari branch `main`. Isi commit lengkap (40 karakter) dan ketik `coreisecconsulting.my.id`.
3. Workflow menolak bila salah satu syarat tidak terpenuhi: commit ada di `main` dan CI-nya di sana lulus; `wrangler.jsonc` di commit itu memisahkan kedua lingkungan; setiap lingkungan memakai ID database-nya sendiri; dan Environment `production` ada serta dibatasi hanya untuk branch `main`.
4. **Rilis langsung berjalan sesudah itu, tanpa jeda.** Semua syarat diperiksa sekali lagi sebelum database disentuh. Untuk membatalkan, segera **batalkan run-nya** di tab Actions; mengubah sakelar saja belum tentu cukup. Sesudah langkah migration dimulai, ikuti bagian 3.
5. Build, catat titik pemulihan D1, migration, pasang Worker, lalu smoke test yang memastikan `production` yang menjawab.
6. Kembalikan `DEPLOY_PRODUCTION` menjadi `false`.

Rilis production pertama tetap menunggu Phase R. Boleh tidaknya rilis dicatat di [PRODUCTION_READINESS](PRODUCTION_READINESS.md); langkah lengkap, login, dan penanganan gagalnya di [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md).

**Izin rilis, bukan persetujuan independen.** Pemilik proyek memutuskan pada 25 Desember 2026 untuk tidak memakai *Required reviewers*, karena pengembangnya satu orang. Menyalakan sakelar, memilih commit, dan mengetik konfirmasi adalah izin dari orang yang sama yang menulis atau menggabungkan kodenya; tidak ada orang kedua yang memeriksa. Akibatnya:

- Sakelar mencegah rilis yang tidak disengaja, **bukan pembatas akses**. Akun mana pun yang punya hak tulis di repository kemungkinan besar bisa menyalakannya sendiri lalu menjalankan rilis. Beri hak tulis hanya kepada yang dipercaya merilis, nyalakan sakelar sesaat sebelum rilis, dan matikan segera sesudahnya.
- **Lindungi `main` sebelum rilis production pertama** (wajib lewat Pull Request dan CI, tanpa syarat peninjau; caranya di [GIT_WORKFLOW](../05-development/GIT_WORKFLOW.md#memasang-ruleset)), karena isi workflow di `main` menentukan apa yang dijalankan dengan kredensial production.
- **Jangan mengulang run rilis lama** (*Re-run*). GitHub memakai commit dan konfirmasi yang lama tanpa bertanya lagi, sehingga kode lama bisa terpasang di atas database yang lebih baru. Mulai run baru, dan periksa dulu bila commit-nya lebih lama daripada yang sedang berjalan.
- Bila pengembang kedua bergabung, nyalakan lagi *Required reviewers* dan *Prevent self-review* di Environment `production`. Workflow tidak perlu diubah.

## 3. Rollback dan pemulihan

Mengembalikan **aplikasi** dan memulihkan **database** adalah dua tindakan terpisah. Yang satu tidak pernah ikut menjalankan yang lain.

| | Rollback Worker | Pemulihan D1 |
|---|---|---|
| Yang kembali | Kode API dan halaman | Seluruh isi database |
| Yang tidak berubah | Isi database, secret, dan akun Google | Kode aplikasi |
| Data yang hilang | Tidak ada | **Semua perubahan sesudah titik pemulihan**, dari semua pengguna |
| Caranya | Dashboard: **Workers & Pages → core-isec-dashboard-dev → Deployments**, tiga titik di versi tujuan, **Rollback** | Hanya lewat perintah; tidak ada cara dashboard yang didokumentasikan |
| Persetujuan | Pemilik proyek | **Pemilik proyek, tertulis, sebelum setiap pemulihan** |

| Masalah | Tindakan |
|---|---|
| Kode salah | Rollback Worker; tersedia 100 versi terbaru |
| Migration gagal di tengah | Jangan memulihkan. File yang gagal dibatalkan utuh dan Worker tidak dipasang; perbaiki dengan file migration baru. *Terbukti di D1 lokal, belum di Cloudflare* |
| Migration berhasil, pemasangan Worker gagal | Database lebih baru daripada aplikasi. Aman bila mengikuti pola expand lalu contract; perbaiki lalu pasang lagi |
| Uji otomatis gagal | Versi baru **tetap berjalan**; tidak ada rollback otomatis |
| Migration salah, sudah ada data baru | Perbaiki dengan migration maju |
| Data rusak atau terhapus | Pemulihan D1, bila kehilangan data sesudah titik itu bisa diterima |

Rollback Worker bisa ditolak bila D1 yang terhubung sudah dihapus atau diubah di antara kedua versi, dan kode lama bisa gagal bila bentuk datanya sudah berbeda. Karena itu migration selalu memakai pola expand lalu contract.

**Deploy pertama.** Belum ada versi Worker sebelumnya, jadi rollback tidak tersedia. Titik database sebelum deploy adalah database kosong. Selama isinya hanya data fiktif, lebih sederhana menutup alamatnya (**Settings → Domains & Routes**, hapus alamatnya) lalu mengulang dengan database baru.

### Memulihkan D1

Dijalankan **pemilik akun Cloudflare**, bukan Claude dan bukan CI. D1 menyimpan riwayat otomatis (*Time Travel*) selama **7 hari** di paket Free. Titik yang lebih lama tidak bisa dipulihkan. Contohnya untuk development; untuk production, ganti `core-isec-dev` dengan `core-isec-prod` **dan** `--env development` dengan `--env production` di setiap perintah, lalu matikan `DEPLOY_PRODUCTION` juga. Perintah di bawah selalu bekerja pada database sungguhan, dan dijalankan dari folder `apps/api` sesudah `pnpm exec wrangler login`.

1. **Hentikan perubahan.** Pastikan `DEPLOY_STAGING` bernilai `false`, dan minta semua orang berhenti memakai aplikasi. Permintaan yang sedang berjalan akan dibatalkan.
2. **Pastikan databasenya benar.** ID yang tampil harus sama dengan `env.development` di `wrangler.jsonc`, dan keterangan versinya `production`:

   ```sh
   pnpm exec wrangler d1 info core-isec-dev --env development
   ```

3. **Catat titik sekarang**, untuk membatalkan pemulihan bila perlu:

   ```sh
   pnpm exec wrangler d1 time-travel info core-isec-dev --env development
   ```

4. **Tentukan titik tujuan:** tepat sebelum kejadian yang merusak. Waktunya bisa dilihat di Riwayat Aktivitas (WIB) atau di log deploy (UTC). Tulis zona waktunya, misalnya `+07:00` untuk WIB:

   ```sh
   pnpm exec wrangler d1 time-travel info core-isec-dev --env development --timestamp "2026-12-24T09:30:00+07:00"
   ```

5. **Minta persetujuan tertulis** pemilik proyek. Sebutkan nama dan ID database, titik tujuan, alasannya, dan data yang akan hilang.
6. **Pulihkan.** Perintah ini **menimpa seluruh database**. Baca nama database di pertanyaannya sebelum menjawab `y`:

   ```sh
   pnpm exec wrangler d1 time-travel restore core-isec-dev --env development --bookmark "<bookmark dari langkah 4>"
   ```

7. **Simpan bookmark sebelumnya** yang dicetak perintah itu. Untuk membatalkan, jalankan langkah 6 lagi dengan bookmark itu.
8. **Periksa** dengan `pnpm smoke <alamat>` dari folder utama. Sesi, peran, dan daftar migration ikut kembali ke titik itu, jadi periksa juga siapa yang masih punya akses.

D1 belum bisa memulihkan ke salinan terpisah; pemulihan selalu menimpa database yang sama. Langkah ini dicocokkan dengan dokumentasi dan bantuan Wrangler yang terpasang, tetapi **belum pernah dijalankan**.

Sumber: [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [perintah D1](https://developers.cloudflare.com/d1/wrangler-commands/), [rollback Worker](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/).

## 4. CI/CD

GitHub Actions dipakai untuk pemeriksaan dan deploy, sehingga hanya ada satu pipeline. Workers Builds (3.000 menit per bulan di Free) menjadi alternatif. Kuota menit GitHub Actions untuk repository privat **unverified**.

Deploy production dijalankan dengan tangan dan memakai GitHub Environment yang dibatasi ke `main`. Token Cloudflare di CI hanya boleh mengubah Worker dan D1 milik proyek ini. Pemisahan lingkungan di `wrangler.jsonc` dan kedua workflow diperiksa `scripts/deploy.test.mjs` di setiap CI. Job yang memegang kredensial dibandingkan baris demi baris di sana. Setiap action dikunci ke commit penuh; Pull Request Dependabot yang menaikkannya akan ditolak test itu sampai daftarnya ikut diubah dengan sengaja.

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

5. Isi variable `DEPLOY_STAGING` dengan `true` di tingkat **repository**, bukan Environment, karena dibaca sebelum job dimulai.

Selama nilainya `true`, setiap push ke `development` yang lolos CI menerapkan migration, deploy, dan menjalankan smoke test. Karena itu nilainya dikembalikan ke `false` sesudah setiap pemasangan; pemasangan dilakukan per milestone menurut [GIT_WORKFLOW bagian 9](../05-development/GIT_WORKFLOW.md#9-batch-uat-dan-pemasangan-development). Jangan mengirim token lewat chat atau menyimpannya di repository.

## 8. Menyiapkan login Google (sekali per lingkungan)

Selama kredensial belum diisi, halaman login menampilkan "Login Google belum disiapkan".

1. Di [Google Cloud Console](https://console.cloud.google.com/auth/clients), buat project uji, lalu isi layar persetujuan. Scope cukup `openid`, `email`, dan `profile`.
2. Buat OAuth client jenis **Web application**. Authorized redirect URI: `https://<alamat aplikasi>/auth/google/callback`.
3. Cara yang dianjurkan: isi keduanya sekaligus lewat dashboard, karena API menjawab 500 selama hanya satu yang terisi. Lewat terminal, dari folder `apps/api`, isi berurutan tanpa jeda. Nilainya diketik di terminal, jangan dikirim lewat chat:

```sh
pnpm exec wrangler secret put GOOGLE_CLIENT_ID --env development
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET --env development
```

4. Buat Super Admin pertama. Perintah ini mencetak SQL untuk ditempel di konsol D1 (Cloudflare Dashboard, database `core-isec-dev`, tab Console):

```sh
node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"
```

5. Masuk dengan akun Google itu, lalu daftarkan pengguna lain dari menu **Pengguna**.
