# Daftar Periksa Deploy Development

**Diperbarui:** 24 Desember 2026 · **Status:** kode siap; **menunggu persetujuan dan langkah pemilik**. Bagian B boleh dikerjakan sekarang karena tidak memasang apa pun. Bagian D baru boleh sesudah Bagian A lengkap.

Daftar ini untuk memasang aplikasi pertama kali di lingkungan *development*, yaitu tempat uji coba di internet. Isinya data fiktif, bukan data orang sungguhan. Production tidak dibahas di sini. Alasan dan rancangannya ada di [DEPLOYMENT_STRATEGY](DEPLOYMENT_STRATEGY.md).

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
| 3 | Putuskan Workers Builds pada `mis-cic` | 🟦 | H |
| 4 | ✅ Database `core-isec-dev` dibuat dan ID-nya diterima 24 Desember 2026 | 🟦 | B2 |
| 5 | Periksa izin token Cloudflare tanpa membuka isinya | 🟦 | B3 |
| 6 | Batasi Environment `development`, betulkan `DEVELOPMENT_URL`, pindahkan `DEPLOY_DEVELOPMENT` | 🟦 | B4 |
| 7 | Siapkan login Google dan simpan kedua nilainya di pengelola kata sandi | 🟦 | B5 |
| 8 | ✅ PR berisi Database ID disiapkan sebagai draf. **Penggabungannya memicu deploy bila sakelarnya menyala** | 🟨 | C |
| 9 | Gabungkan perubahan noindex, beri aba-aba tertulis, nyalakan deploy, lalu gabungkan PR Database ID | 🟩 🟦 sesudah 3, 5, 6, 7 | D |
| 10 | Pasang secret Google dan buat Super Admin pertama | 🟦 | D3–D5 |
| 11 | Jalankan [rencana pemeriksaan](DEVELOPMENT_VERIFICATION_PLAN.md) | semua | E |

Langkah 3 sampai 7 tidak saling menunggu. Akun GitHub yang dipakai Claude bukan admin, dan Claude tidak punya akses ke dashboard Cloudflare atau Google.

## A. Syarat sebelum mulai

- [x] 🟩 **Tinjauan ulang keamanan independen menjawab GO**, dan hasilnya dicatat di GitHub. *Rangkaian temuan dari PR #34, #38, dan #40 ditutup PR #43 dengan [GO](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) pada 23 Desember 2026.*
- [x] 🟩 **Ekspor (T6) dan impor (T7) dijawab GO** dan diterima pemilik proyek 24 Desember 2026, untuk rilis development saja: [PR #53](https://github.com/coreisecconsulting/MIS-CIC/pull/53#issuecomment-8006654848), [PR #54](https://github.com/coreisecconsulting/MIS-CIC/pull/54#issuecomment-8006655849). *Selesai sesudah kodenya digabung. Bukan tinjauan eksternal dan bukan persetujuan production.*
- [ ] 🟦 **Integrasi Cloudflare Workers Builds dimatikan** untuk Worker `mis-cic`, supaya GitHub Actions menjadi satu-satunya jalan deploy. Integrasi itu berjalan di setiap Pull Request dan saat ini gagal.
- [x] 🟩 Pemilik proyek menyetujui deploy development secara tertulis. *24 Desember 2026, untuk uji internal dengan data fiktif. `DEPLOY_DEVELOPMENT` tetap `false` sampai ada aba-aba terpisah.*
- [x] 🟩 Repository memang sengaja **publik**, disetujui pemilik proyek 24 Desember 2026. Siapa pun bisa membaca kode, dokumen, dan catatan celah keamanan yang sudah diperbaiki.
- [x] 🟩 Development tidak boleh muncul di mesin pencari, diputuskan pemilik proyek 24 Desember 2026. Diatur dengan `noindex` di semua jawaban dan diperiksa uji otomatis sesudah deploy. *Bukan pembatas akses: halaman depannya tetap bisa dibuka siapa pun yang tahu alamatnya.* Perubahannya harus digabung **sebelum** deploy pertama.
- [ ] 🟦 Punya komputer dan sudah siap dengan akun yang akan dipakai seterusnya. Sebaiknya email lembaga.

## B. Persiapan akun

Belum ada yang tampil ke publik di bagian ini.

### B1. Cloudflare 🟦

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com), masuk atau daftar, lalu verifikasi email.
2. Nyalakan verifikasi dua langkah di **My Profile → Authentication**. Simpan kode cadangan di tempat aman.
3. Pastikan paketnya **Free** di **Manage Account → Billing**. Jangan menambah langganan atau kartu pembayaran.
4. Buka **Workers & Pages**. Bila diminta memilih *subdomain*, pilih nama yang netral dan tetap, karena akan menjadi bagian alamat aplikasi. *Sudah ada: `coreisec-consulting`.* Jangan membuat Worker; itu dibuat otomatis di Bagian D.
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

Environment `development` dan kedua secret-nya sudah ada. Yang perlu dibetulkan:

1. Buka repository, lalu **Settings → Environments → development**.
2. Di **Deployment branches and tags**, pilih **Selected branches and tags → Add deployment branch or tag rule**, ketik `development`, lalu simpan.
3. Di **Environment variables**, ubah `DEVELOPMENT_URL` menjadi persis `https://dev.coreisecconsulting.my.id`, tanpa garis miring di akhir. Tanpa `https://` uji otomatis selalu gagal.
4. Masih di Environment itu, hapus variable `DEPLOY_DEVELOPMENT`. Di sana ia tidak berpengaruh dan bisa menyesatkan.
5. Buka **Settings → Secrets and variables → Actions → tab Variables → New repository variable**. Nama `DEPLOY_DEVELOPMENT`, isi `false`. Ini sakelar deploy yang sebenarnya; biarkan `false` sampai Bagian D.
6. Kembali ke **Settings → Environments**, lalu hapus Environment bernama `CLOUDFLARE_ACCOUNT_ID`. Isinya kosong dan tidak dipakai. Jangan tertukar dengan secret bernama sama di dalam `development`.
   - [ ] Selesai. Claude bisa memeriksa langkah 2 sampai 6 dari GitHub tanpa melihat isi secret.

### B5. Login Google 🟦

1. Buka [Google Cloud Console](https://console.cloud.google.com/auth/clients), lalu buat project khusus uji coba.
2. Isi layar persetujuan: jenis **External**, status **Testing**. Cakupan cukup `openid`, `email`, dan `profile`.
3. Di **Audience → Test users**, tambahkan email Super Admin pertama dan setiap orang yang akan mencoba. Yang tidak terdaftar akan ditolak Google.
4. Buat *client* jenis **Web application**, dengan **Authorized redirect URI**:
   `https://dev.coreisecconsulting.my.id/auth/google/callback`
   Jangan menambahkan alamat production di sini. Production memakai project dan *client* sendiri.
5. Simpan Client ID dan Client Secret di pengelola kata sandi untuk langkah D3.

### B6. Domain 🟦

Domain development `dev.coreisecconsulting.my.id` diatur lewat `wrangler.jsonc` dan dipasang otomatis saat deploy, beserta catatan DNS dan sertifikatnya. **Jangan menambahkannya lewat dashboard Worker.** Production nanti memakai `coreisecconsulting.my.id` dengan Worker, database, secret, dan *client* Google sendiri.

1. Tunggu sampai zona `coreisecconsulting.my.id` berstatus **Active** di Cloudflare. Selama belum aktif, deploy akan gagal di langkah pemasangan domain. Ini urusan registrar dan tidak bisa diperbaiki dari kode.
2. Di **DNS → Records**, pastikan **tidak ada** catatan bernama `dev`, jenis apa pun. Deploy otomatis menimpanya tanpa bertanya.
3. Di **SSL/TLS → Edge Certificates**, nyalakan **Always Use HTTPS**. Tanpa ini, orang yang membuka alamat `http://` tidak akan bisa masuk.
   - [ ] Zona aktif, nama `dev` kosong, dan Always Use HTTPS menyala.

Menutup aplikasi dari publik: **Workers & Pages → core-isec-dashboard-dev → Settings → Domains & Routes**, hapus `dev.coreisecconsulting.my.id`. Alamat itu terpasang lagi pada deploy berikutnya, jadi matikan juga `DEPLOY_DEVELOPMENT`.

## C. Perubahan di repository

- [ ] 🟨 Claude menyiapkan Pull Request berisi satu perubahan: Database ID dari B2 menggantikan `BELUM_DIBUAT` di `apps/api/wrangler.jsonc`.
- [ ] 🟩 Pemilik proyek meninjau PR itu, tetapi **belum** menggabungkannya. Penggabungannya memulai deploy di D2.

## D. Deploy pertama

**Boleh jalan (GO)** hanya bila semuanya terpenuhi:

- Semua Pull Request persiapan sudah digabung kecuali PR Database ID, dan CI `development` hijau.
- Bagian B3 sampai B6 selesai, dan Claude sudah memeriksa ulang bagian yang terlihat dari GitHub.
- Workers Builds sudah diputus.
- Database ID cocok dengan `core-isec-dev`, dan database itu masih kosong.
- Pemilik proyek memberi aba-aba tertulis untuk hari itu.

**Berhenti (NO-GO)** bila satu saja belum terpenuhi, zona belum aktif, atau ada data orang sungguhan yang akan dimasukkan.

Lakukan saat pemilik akun dan pemilik proyek sama-sama bisa dihubungi.

1. - [ ] 🟦 Di GitHub, buka **Settings → Secrets and variables → Actions → Variables**. Ubah variable tingkat **repository** `DEPLOY_DEVELOPMENT` menjadi `true`. Mulai saat ini, setiap penggabungan ke `development` memasang aplikasi dan menjalankan migration.
2. - [ ] 🟩 Gabungkan PR dari Bagian C. Di tab **Actions**, tunggu "Deploy ke development" berwarna hijau. Urutannya: build, migration `0001`–`0006`, pasang aplikasi, lalu uji otomatis.
3. - [ ] 🟦 Di Cloudflare, buka **Workers & Pages → core-isec-dashboard-dev → Settings → Variables and Secrets**. Tambahkan dua nilai berjenis **Secret** sekaligus, lalu simpan satu kali: `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.
   - Bila hanya satu yang terisi, API aplikasi akan gagal.
   - Jangan memakai jenis **Text**, karena bisa hilang saat deploy berikutnya.
4. - [ ] 🟩 Di komputer pengembangan, jalankan perintah ini. Perintah hanya mencetak teks SQL dan tidak mengubah apa pun:

   ```sh
   node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"
   ```

5. - [ ] 🟦 Di Cloudflare, buka **D1 → core-isec-dev → Console**, tempel teks itu, lalu jalankan **satu kali**.
6. - [ ] 🟦 Kembalikan `DEPLOY_DEVELOPMENT` menjadi `false`. Dengan begitu penggabungan berikutnya tidak langsung memasang versi baru atau menjalankan migration sebelum disetujui.

## E. Pemeriksaan sesudah deploy

**Otomatis** (bagian dari D2): halaman depan, dashboard, halaman tidak ditemukan, kesehatan API dan database, serta penolakan tanpa login.

**Manual:** ikuti [DEVELOPMENT_VERIFICATION_PLAN](DEVELOPMENT_VERIFICATION_PLAN.md), dengan data fiktif. Bila halaman masuk menampilkan daftar "Akun contoh", langsung lakukan Bagian F.

## F. Bila ada masalah

**Hentikan dulu:** 🟦 ubah `DEPLOY_DEVELOPMENT` menjadi `false`. Deploy berikutnya berhenti, sedangkan aplikasi yang sudah terpasang tetap jalan.

| Gejala | Tindakan |
|---|---|
| Deploy gagal dengan pesan izin atau *authentication* | 🟦 Periksa nama dan isi dua secret di B4. Pastikan token punya izin Workers dan D1 serta boleh membuat Worker baru, lalu jalankan ulang job |
| Migration gagal | 🟩 Jangan mengubah tabel di Console. Kirim pesan errornya ke Claude. File yang gagal dibatalkan utuh, dan file sebelumnya tetap terpasang |
| Uji otomatis gagal tepat setelah deploy pertama | Alamat dan sertifikat baru kadang butuh beberapa menit. Tunggu, lalu jalankan `pnpm smoke https://dev.coreisecconsulting.my.id` di komputer pengembangan. Aplikasinya sudah terpasang, jadi tidak perlu deploy ulang |
| Pemasangan domain gagal | 🟦 Migration dan Worker mungkin sudah terpasang, tetapi belum punya alamat. Periksa B6 dan izin **Zone · Workers Routes**, lalu jalankan ulang job. Migration yang sudah berhasil tidak diulang |
| Login Google: `redirect_uri_mismatch` | 🟦 Samakan alamat di B5 langkah 4, huruf demi huruf |
| "Login Google belum disiapkan" atau API error 500 | 🟦 Ulangi D3 dan pastikan **kedua** secret terisi |
| Aplikasi rusak setelah deploy berikutnya | 🟦 **Workers & Pages → core-isec-dashboard-dev → Deployments**, pilih versi sebelumnya, lalu **Rollback** |
| Data rusak | 🟩 🟦 Jangan mencoba dari dashboard. Ikuti [Memulihkan D1](DEPLOYMENT_STRATEGY.md#memulihkan-d1): hanya 7 hari terakhir, menimpa seluruh database, dan butuh persetujuan tertulis pemilik proyek |
| Aplikasi harus ditutup dari publik | 🟦 Di Settings Worker, nonaktifkan alamat `workers.dev` |

**Batas rollback:** mengembalikan versi aplikasi tidak mengembalikan isi database. Pada **deploy pertama** belum ada versi sebelumnya. Selama isinya baru data uji, pemulihan paling sederhana adalah menutup alamatnya, menghapus database, lalu mengulang dari B2. Migration `0001`–`0006` hanya membuat tabel baru, mengisi data acuan, dan menambah izin dan index; tidak ada data lama yang dihapus.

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

## H. Status konfigurasi, diperiksa ulang 24 Desember 2026

Menggantikan baris GitHub di Bagian G. "Terkonfirmasi" berarti dibaca langsung dari GitHub atau alamat publik. "Tidak bisa diperiksa" berarti hanya terlihat di dashboard pemilik akun, **bukan** berarti belum ada.

| Hal | Status | Keterangan |
|---|---|---|
| Environment `development` | Terkonfirmasi ada | Belum dibatasi ke branch `development` |
| Secret `CLOUDFLARE_ACCOUNT_ID` dan `CLOUDFLARE_API_TOKEN` | Terkonfirmasi ada | Isinya tidak terbaca siapa pun |
| Izin token Cloudflare | Tidak bisa diperiksa | Harus boleh membuat Worker dan mengubah D1 |
| `DEVELOPMENT_URL` | **Perlu diperbaiki** | Berisi `mis-cic.coreisec-consulting.workers.dev`: tanpa `https://`, dan menunjuk Worker lain |
| `DEPLOY_DEVELOPMENT` | Aman, letaknya keliru | Bernilai `false` di Environment. Workflow membacanya sebelum Environment dimuat, jadi hanya yang di tingkat repository yang berlaku. Yang di repository belum ada |
| Environment `CLOUDFLARE_ACCOUNT_ID` | Terkonfirmasi, tidak terpakai | Kosong; kemungkinan salah buat. Boleh dihapus |
| Worker aplikasi `core-isec-dashboard-dev` | Terkonfirmasi belum ada | Dibuat otomatis saat deploy pertama |
| Worker `mis-cic` | Terkonfirmasi aktif dan publik | Hanya menjawab "Hello world". Tidak dipakai aplikasi |
| Workers Builds untuk `mis-cic` | Terkonfirmasi masih tersambung | Berjalan di setiap push dan gagal |
| `database_id` di `wrangler.jsonc` | Menunggu PR digabung | Di `development` masih `BELUM_DIBUAT`; ID yang benar ada di PR draf |
| Database D1 `core-isec-dev` | Sudah dibuat menurut pemilik akun | ID diterima. Isi dan letaknya tidak bisa diperiksa Claude |
| Client Google OAuth | Tidak bisa diperiksa | Secret-nya baru bisa dipasang setelah Worker ada (D3) |
| Kode yang akan dipasang | Terkonfirmasi | `development` `a38f0f8` dan `main` `6d23ade` berisi kode yang sama; CI hijau, deploy dilewati karena sakelarnya mati |
| Repository | Terkonfirmasi **publik** | Disetujui pemilik proyek 24 Desember 2026 |

**Nama Worker:** aplikasi memakai `core-isec-dashboard-dev` sesuai `wrangler.jsonc` dan rancangan pemisahan lingkungan. `mis-cic` tidak diganti menjadi aplikasi, karena namanya tidak menunjukkan lingkungannya.

**Memutus Workers Builds:** di Cloudflare, **Workers & Pages → mis-cic → Settings → Builds → Disconnect**. Worker yang sudah terpasang tetap berjalan setelah diputus, jadi hapus `mis-cic` secara terpisah bila tidak diperlukan ([dokumentasi](https://developers.cloudflare.com/workers/ci-cd/builds/)).
