# Daftar Periksa Deploy Development

**Diperbarui:** 26 Desember 2026 · **Status:** **development sudah terpasang** 25 Desember 2026 lewat [STAGING_RUNBOOK](STAGING_RUNBOOK.md); pemeriksaan manualnya belum selesai ([hasil sejauh ini](DEVELOPMENT_VERIFICATION_PLAN.md#7-hasil)). Bagian G dan H adalah catatan sebelum pemasangan.

Daftar ini untuk memasang aplikasi pertama kali di lingkungan *development*, yaitu tempat uji coba di internet. Isinya data fiktif, bukan data orang sungguhan. Production ada di [PRODUCTION_READINESS](PRODUCTION_READINESS.md) dan [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md). Alasan dan rancangannya ada di [DEPLOYMENT_STRATEGY](DEPLOYMENT_STRATEGY.md).

**Siapa mengerjakan apa**

| Tanda | Orang |
|---|---|
| 🟦 | **Pemilik akun**: pemegang akun Cloudflare, Google Cloud, dan admin repository GitHub. Tidak perlu bisa memprogram |
| 🟩 | **Pemilik proyek**: menyetujui dan menggabungkan perubahan |
| 🟨 | **Claude**: menyiapkan perubahan di repository dan memeriksa hasil |

**Aturan rahasia:** kata sandi, token, *client secret*, dan kode cadangan tidak pernah dikirim lewat chat, email, atau tangkapan layar. Tempel langsung di kolom yang disebutkan.

## Langkah tersisa

| # | Langkah | Siapa | Rincian |
|---|---|---|---|
| 1 | ✅ Repository **publik**, disetujui pemilik proyek 24 Desember 2026 | 🟩 | A |
| 2 | ✅ Deploy development disetujui 24 Desember 2026, untuk uji internal dengan data fiktif. **Aba-aba menyalakan deploy masih terpisah** (langkah 9) | 🟩 | A |
| 3 | ✅ Workers Builds pada `mis-cic` diputus, menurut pemilik akun 25 Desember 2026 | 🟦 | H |
| 4 | Database `core-isec-dev` dibuat dan kosong. **Cocokkan ID-nya** dengan `wrangler.jsonc` | 🟦 | B2 |
| 5 | ✅ Izin token Cloudflare diperiksa, menurut pemilik akun 25 Desember 2026 | 🟦 | B3 |
| 6 | ✅ Sakelar, Environment, alamat, dan secret GitHub diperiksa 25 Desember 2026 | 🟦 | B4, H |
| 7 | ✅ Login Google disiapkan, menurut pemilik akun 25 Desember 2026 | 🟦 | B5 |
| 8 | ✅ ID `core-isec-dev` dan `core-isec-prod` diterima 25 Desember 2026 dan ada di `wrangler.jsonc` | 🟦 | H |
| 9 | ✅ Terpasang 25 Desember 2026 atas aba-aba tertulis pemilik proyek | 🟩 🟦 | [Runbook](STAGING_RUNBOOK.md) |
| 10 | ✅ Secret Google terisi (teruji); login berfungsi menurut pemilik proyek, 26 Desember 2026 | 🟦 | Runbook 3 |
| 11 | **Belum selesai:** jalankan [rencana pemeriksaan](DEVELOPMENT_VERIFICATION_PLAN.md) | semua | E |

Langkah 3 sampai 7 tidak saling menunggu. Akun GitHub yang dipakai Claude bukan admin, dan Claude tidak punya akses ke dashboard Cloudflare atau Google.

## A. Syarat sebelum mulai

- [x] 🟩 **Tinjauan ulang keamanan independen menjawab GO**, dan hasilnya dicatat di GitHub. *Rangkaian temuan dari PR #34, #38, dan #40 ditutup PR #43 dengan [GO](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) pada 23 Desember 2026.*
- [x] 🟩 **Ekspor (T6) dan impor (T7) dijawab GO** dan diterima pemilik proyek 24 Desember 2026, untuk rilis development saja: [PR #53](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848), [PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849). *Selesai sesudah kodenya digabung. Bukan tinjauan eksternal dan bukan persetujuan production.*
- [x] 🟦 **Integrasi Cloudflare Workers Builds dimatikan** untuk Worker `mis-cic`, supaya GitHub Actions menjadi satu-satunya jalan deploy. *Diputus menurut pemilik akun, 25 Desember 2026.*
- [x] 🟩 Pemilik proyek menyetujui deploy development secara tertulis. *24 Desember 2026, untuk uji internal dengan data fiktif. `DEPLOY_STAGING` tetap `false` sampai ada aba-aba terpisah.*
- [x] 🟩 Repository memang sengaja **publik**, disetujui pemilik proyek 24 Desember 2026. Siapa pun bisa membaca kode, dokumen, dan catatan celah keamanan yang sudah diperbaiki.
- [x] 🟩 Development tidak boleh muncul di mesin pencari, diputuskan pemilik proyek 24 Desember 2026. Diatur dengan `noindex` di semua jawaban dan diperiksa uji otomatis sesudah deploy. *Bukan pembatas akses: halaman depannya tetap bisa dibuka siapa pun yang tahu alamatnya.* Perubahannya harus digabung **sebelum** deploy pertama.
- [ ] 🟦 Punya komputer dan sudah siap dengan akun yang akan dipakai seterusnya. Sebaiknya email lembaga.

## B. Persiapan akun

Belum ada yang tampil ke publik di bagian ini.

### B1. Cloudflare 🟦

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com), masuk atau daftar, lalu verifikasi email.
2. Nyalakan verifikasi dua langkah di **My Profile → Authentication**. Simpan kode cadangan di tempat aman.
3. Pastikan paketnya **Free** di **Manage Account → Billing**. Jangan menambah langganan atau kartu pembayaran.
4. Buka **Workers & Pages**. Bila diminta memilih *subdomain*, pilih nama yang netral dan tetap, karena akan menjadi bagian alamat aplikasi. *Sudah ada: `coreisec-consulting`.* Jangan membuat Worker; itu dibuat otomatis saat pemasangan.
5. Catat **Account ID** yang tampil di halaman itu.
   - [x] Alamat aplikasi nanti: `https://dev.coreisecconsulting.my.id` (B6). Alamat `workers.dev` dimatikan.

### B2. Database D1 🟦

1. Di Cloudflare, buka menu **D1** (di bagian Storage & Databases), lalu **Create database**.
2. Nama harus persis `core-isec-dev`. Bila ada pilihan lokasi, pilih **Asia-Pacific**.
3. Salin **Database ID**, lalu kirim ke pemilik proyek. ID ini bukan rahasia.
   - [ ] Database ada dan masih kosong. Jangan membuat tabel sendiri.

### B3. Token untuk GitHub 🟦

Token adalah kunci yang dipakai GitHub untuk memasang aplikasi ke Cloudflare.

1. Buka **Manage Account → Account API Tokens → Create Token**.
2. Pilih templat **Edit Cloudflare Workers**, lalu tambahkan izin **D1: Edit**. Batasi hanya untuk akun ini. Beri masa berlaku bila tersedia, dan catat tanggalnya.
3. Token hanya tampil sekali. Biarkan halamannya terbuka, lalu langsung kerjakan B4.

**Tokennya sudah ada di GitHub (23 Desember 2026), jadi cukup diperiksa:** di **Manage Account → Account API Tokens** (atau **My Profile → API Tokens** bila dibuat di sana), buka token itu dan lihat ringkasannya. Yang harus ada: **Account · Workers Scripts · Edit**, **Account · D1 · Edit**, dan **Zone · Workers Routes · Edit** khusus zona `coreisecconsulting.my.id` (untuk memasang domain). Hanya untuk akun ini dan belum kedaluwarsa. Isi tokennya tidak ditampilkan lagi dan tidak perlu dibuka. Bila izinnya kurang, ubah izinnya di sana; nilai tokennya tetap sama. Bila ragu token yang mana, buat baru dan ganti secret di GitHub.

### B4. GitHub 🟦

Butuh peran **admin** di repository. Akun yang dipakai pengembangan sehari-hari bukan admin, jadi bagian ini dikerjakan pemegang akun pemilik repository.

**Selesai 25 Desember 2026** (Bagian H). Langkah ini disimpan bila perlu diulang:

1. Buka repository, lalu **Settings → Environments → development**.
2. Di **Deployment branches and tags**, pilih **Selected branches and tags → Add deployment branch or tag rule**, ketik `development`, lalu simpan.
3. Di **Environment variables**, ubah `DEVELOPMENT_URL` menjadi persis `https://dev.coreisecconsulting.my.id`, tanpa garis miring di akhir. Tanpa `https://` uji otomatis selalu gagal.
4. Masih di Environment itu, hapus variable `DEPLOY_DEVELOPMENT`. Di sana ia tidak berpengaruh dan bisa menyesatkan.
5. Buka **Settings → Secrets and variables → Actions → tab Variables → New repository variable**. Nama `DEPLOY_STAGING`, isi `false`. Ini sakelar deploy yang sebenarnya; biarkan `false` sampai hari pemasangan. Buat juga `DEPLOY_PRODUCTION`, isi `false`. Kedua sakelar hanya di tingkat ini, **jangan** disalin ke dalam Environment `production` atau `development`. **Jangan** membuat `DEPLOY_DEVELOPMENT` di tingkat ini: run CI lama yang diulang masih membacanya dan bisa menyentuh database aplikasi lama.
6. Di **Settings → Environments**, hanya boleh ada `development` dan `production`. Environment `CLOUDFLARE_ACCOUNT_ID` yang tidak terpakai sudah dihapus.
   - [x] Selesai. Claude bisa memeriksa langkah 2 sampai 6 dari GitHub tanpa melihat isi secret.

### B5. Login Google 🟦

1. Buka [Google Cloud Console](https://console.cloud.google.com/auth/clients), lalu buat project khusus uji coba.
2. Isi layar persetujuan: jenis **External**, status **Testing**. Cakupan cukup `openid`, `email`, dan `profile`.
3. Di **Audience → Test users**, tambahkan email Super Admin pertama dan setiap orang yang akan mencoba. Yang tidak terdaftar akan ditolak Google.
4. Buat *client* jenis **Web application**, dengan **Authorized redirect URI**:
   `https://dev.coreisecconsulting.my.id/auth/google/callback`
   Jangan menambahkan alamat production di sini. Production memakai project dan *client* sendiri.
5. Simpan Client ID dan Client Secret di pengelola kata sandi untuk runbook bagian 3.

### B6. Domain 🟦

Domain development `dev.coreisecconsulting.my.id` diatur lewat `wrangler.jsonc` dan dipasang otomatis saat deploy, beserta catatan DNS dan sertifikatnya. **Jangan menambahkannya lewat dashboard Worker.** Production nanti memakai `coreisecconsulting.my.id` dengan Worker, database, secret, dan *client* Google sendiri.

1. Tunggu sampai zona `coreisecconsulting.my.id` berstatus **Active** di Cloudflare. Selama belum aktif, deploy akan gagal di langkah pemasangan domain. Ini urusan registrar dan tidak bisa diperbaiki dari kode.
2. Di **DNS → Records**, pastikan **tidak ada** catatan bernama `dev`, jenis apa pun. Deploy otomatis menimpanya tanpa bertanya.
3. Di **SSL/TLS → Edge Certificates**, nyalakan **Always Use HTTPS**. Tanpa ini, orang yang membuka alamat `http://` tidak akan bisa masuk.
   - [ ] Zona aktif, nama `dev` kosong, dan Always Use HTTPS menyala.

Menutup aplikasi dari publik: **Workers & Pages → core-isec-dashboard-dev → Settings → Domains & Routes**, hapus `dev.coreisecconsulting.my.id`. Alamat itu terpasang lagi pada deploy berikutnya, jadi matikan juga `DEPLOY_STAGING`.

## C dan D. Memasang

Syarat, urutan, dan pemulihannya ada di [STAGING_RUNBOOK](STAGING_RUNBOOK.md), supaya hanya ada satu urutan yang diikuti pada hari itu.

## E. Pemeriksaan sesudah deploy

**Otomatis** (bagian dari pemasangan): halaman depan, dashboard, halaman tidak ditemukan, kesehatan API dan database, serta penolakan tanpa login.

**Manual:** ikuti [DEVELOPMENT_VERIFICATION_PLAN](DEVELOPMENT_VERIFICATION_PLAN.md), dengan data fiktif. Bila halaman masuk menampilkan daftar "Akun contoh", langsung lakukan Bagian F.

## F. Bila ada masalah

**Hentikan dulu:** 🟦 ubah `DEPLOY_STAGING` menjadi `false`. Deploy berikutnya berhenti, sedangkan aplikasi yang sudah terpasang tetap jalan.

| Gejala | Tindakan |
|---|---|
| Deploy gagal dengan pesan izin atau *authentication* | 🟦 Periksa nama dan isi dua secret di B4. Pastikan token punya izin Workers dan D1 serta boleh membuat Worker baru, lalu jalankan ulang job |
| Migration gagal | 🟩 Jangan mengubah tabel di Console. Kirim pesan errornya ke Claude. File yang gagal dibatalkan utuh, dan file sebelumnya tetap terpasang |
| Uji otomatis gagal tepat setelah deploy pertama | Alamat dan sertifikat baru kadang butuh beberapa menit. Tunggu, lalu jalankan `pnpm smoke https://dev.coreisecconsulting.my.id` di komputer pengembangan. Aplikasinya sudah terpasang, jadi tidak perlu deploy ulang |
| Pemasangan domain gagal | 🟦 Migration dan Worker mungkin sudah terpasang, tetapi belum punya alamat. Periksa B6 dan izin **Zone · Workers Routes**, lalu jalankan ulang job. Migration yang sudah berhasil tidak diulang |
| Login Google: `redirect_uri_mismatch` | 🟦 Samakan alamat di B5 langkah 4, huruf demi huruf |
| "Login Google belum disiapkan" atau API error 500 | 🟦 Ulangi runbook bagian 3 dan pastikan **kedua** secret terisi |
| Aplikasi rusak setelah deploy berikutnya | 🟦 **Workers & Pages → core-isec-dashboard-dev → Deployments**, pilih versi sebelumnya, lalu **Rollback** |
| Data rusak | 🟩 🟦 Jangan mencoba dari dashboard. Ikuti [Memulihkan D1](DEPLOYMENT_STRATEGY.md#memulihkan-d1): hanya 7 hari terakhir, menimpa seluruh database, dan butuh persetujuan tertulis pemilik proyek |
| Aplikasi harus ditutup dari publik | 🟦 Di Settings Worker, **Domains & Routes**, hapus `dev.coreisecconsulting.my.id` (B6) |

**Batas rollback:** mengembalikan versi aplikasi tidak mengembalikan isi database. Pada **deploy pertama** belum ada versi sebelumnya. Selama isinya baru data uji, pemulihan paling sederhana adalah menutup alamatnya, menghapus database, lalu mengulang dari B2. Migration `0001`–`0009` hanya membuat tabel baru, mengisi data acuan, dan menambah izin, index, dan trigger; tidak ada data lama yang dihapus.

## G. Hasil pemeriksaan kesiapan, 23 Desember 2026

Catatan saat itu; status terbaru ada di Bagian H.

Hanya memeriksa yang berubah sejak penilaian 2B.5D (commit `aebaf8a`).

| Hal | Hasil |
|---|---|
| Workflow, Wrangler, skrip, dependency, kode login Google | Tidak berubah |
| Migration `0004` wilayah, `0005` riwayat, `0006` konsultan | Baru. CI menerapkan `0001`–`0006` dari nol dan semua test lulus. Belum pernah dijalankan di D1 Cloudflare |
| Penggabungan branch | T1, T2, T3, dan perbaikan keamanan ada di `development` (`b0fe479`), CI hijau. `main` belum memuat T3; tidak berpengaruh pada deploy development |
| Secret, variable, dan Environment GitHub | Lihat Bagian H; sudah ada, sebagian perlu diperbaiki |
| Database D1 | **Belum dibuat**; `database_id` masih `BELUM_DIBUAT` |
| Google OAuth | Kode siap; *client* dan secret belum dibuat |
| Uji otomatis | 7 pemeriksaan, masih sesuai. Halaman konsultan diperiksa manual di Bagian E |
| Batas paket Free | Sejak 1 September 2026, query D1 gagal bila kuota harian habis, sampai pukul 07.00 WIB. Pemakaian development jauh di bawahnya |

**Belum diperiksa:** percobaan `wrangler deploy --dry-run`, karena pagar repository melarang Claude menjalankan perintah deploy dan migration. Karena itu deploy selalu lewat GitHub Actions atau pemilik akun. Nama menu Cloudflare, Google, dan GitHub bisa sedikit berbeda dari yang tertulis.

Sumber: [batas D1](https://developers.cloudflare.com/d1/platform/limits/), [penegakan kuota D1](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/), [token untuk GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/), [izin Workers](https://developers.cloudflare.com/workers/authorization/workers/), [pengguna uji Google](https://support.google.com/cloud/answer/15549945?hl=en), [Environment GitHub](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

## H. Status konfigurasi, diperiksa ulang 25 Desember 2026

"Terkonfirmasi" berarti dibaca langsung dari GitHub atau alamat publik. "Menurut pemilik" berarti hanya terlihat di dashboard pemilik akun.

| Hal | Status | Keterangan |
|---|---|---|
| Domain `coreisecconsulting.my.id` | Terkonfirmasi | DNS publik menjawab dua nameserver Cloudflare. Nama `dev` belum ada di DNS publik |
| Zona dan sertifikat di Cloudflare | Menurut pemilik, aktif | Universal SSL mencakup `*.coreisecconsulting.my.id`, berlaku sampai 25 Maret 2027. *Advanced Certificate* yang masih *Pending* tidak menahan dan tidak perlu dibeli |
| Catatan `dev` dan **Always Use HTTPS** di dashboard | Belum dikonfirmasi | B6 |
| Alamat utama `coreisecconsulting.my.id` | Terkonfirmasi, perlu diperiksa pemilik | Menampilkan "Hello world" bawaan Worker Cloudflare di semua alamat, bukan aplikasi ini. Tidak menahan development selama tidak ada *route* yang mencakup `dev`. Harus dilepas sebelum rilis production |
| Token GitHub untuk zona baru | Perlu dipastikan | Dipasang 23 Desember 2026, sebelum zona ini aktif (runbook syarat 9) |
| `DEVELOPMENT_URL` | Terkonfirmasi benar | `https://dev.coreisecconsulting.my.id` |
| Environment `development` | Terkonfirmasi | Hanya branch `development`; kedua secret ada |
| ID database development dan production | Menurut pemilik, diterima 25 Desember 2026 | Keduanya di `wrangler.jsonc` dan dikunci di `scripts/deploy-config.mjs`; ID yang tertukar, sama, atau milik `cic_database` (`eab4423b-…`) ditolak. Belum dicocokkan dengan dashboard oleh Claude, karena tidak punya akses (runbook syarat 5) |
| `DEPLOY_STAGING` dan `DEPLOY_PRODUCTION` | Terkonfirmasi `false` | Di tingkat repository. `DEPLOY_DEVELOPMENT`, nama lamanya, tidak ada |
| Environment `production` | Terkonfirmasi | Hanya branch `main`; `PRODUCTION_URL` benar; kedua secret ada. Tanpa *Required reviewers*, atas keputusan pemilik proyek |
| Perlindungan branch `main` dan `development` | **Belum ada** | Disarankan, lihat [Rilis production](DEPLOYMENT_STRATEGY.md#rilis-production) |
| Izin token, Workers Builds, dan Google OAuth | Menurut pemilik, selesai | - |
| Repository | Terkonfirmasi **publik** | Disetujui pemilik proyek 24 Desember 2026 |

**Nama Environment penting.** Bila workflow menyebut nama yang tidak ada, GitHub membuatnya sendiri **tanpa** perlindungan. Karena itu rilis production memeriksa lebih dulu bahwa `production` ada dan hanya menerima branch `main`. **Allow administrators to bypass configured protection rules** masih menyala di kedua Environment; sebaiknya dimatikan.
