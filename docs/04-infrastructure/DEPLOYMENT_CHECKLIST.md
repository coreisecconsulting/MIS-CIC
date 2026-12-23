# Daftar Periksa Deploy Development

**Tanggal:** 23 Desember 2026 · **Status:** **DITAHAN.** Jangan mulai Bagian B sebelum semua syarat di Bagian A terpenuhi.

Daftar ini untuk memasang aplikasi pertama kali di lingkungan *development*, yaitu tempat uji coba di internet. Isinya data fiktif, bukan data orang sungguhan. Production tidak dibahas di sini. Alasan dan rancangannya ada di [DEPLOYMENT_STRATEGY](DEPLOYMENT_STRATEGY.md).

**Siapa mengerjakan apa**

| Tanda | Orang |
|---|---|
| 🟦 | **Pemilik akun**: pemegang akun Cloudflare, Google Cloud, dan admin repository GitHub. Tidak perlu bisa memprogram |
| 🟩 | **Pemilik proyek**: menyetujui dan menggabungkan perubahan |
| 🟨 | **Claude**: menyiapkan perubahan di repository dan memeriksa hasil |

**Aturan rahasia:** kata sandi, token, *client secret*, dan kode cadangan tidak pernah dikirim lewat chat, email, atau tangkapan layar. Tempel langsung di kolom yang disebutkan.

## A. Syarat sebelum mulai

- [x] 🟩 **Tinjauan ulang keamanan independen menjawab GO**, dan hasilnya dicatat di GitHub. *Rangkaian temuan dari PR #34, #38, dan #40 ditutup PR #43 dengan [GO](https://github.com/coreisecconsulting/MIS-CIC/pull/43#issuecomment-7996778822) pada 23 Desember 2026.*
- [ ] 🟩 **Temuan tinjauan T6 diperbaiki dan dijawab GO.** *Ekspor konsultan (PR #47) sudah digabung, tetapi [tinjauannya NO-GO](https://github.com/coreisecconsulting/MIS-CIC/pull/47#issuecomment-7999003590) per 23 Desember 2026.*
- [ ] 🟦 **Integrasi Cloudflare Workers Builds dimatikan** untuk Worker `mis-cic`, supaya GitHub Actions menjadi satu-satunya jalan deploy. Integrasi itu berjalan di setiap Pull Request dan saat ini gagal.
- [ ] 🟩 Pemilik proyek menyetujui deploy development secara tertulis.
- [ ] 🟩 Pemilik proyek memastikan repository memang sengaja **publik**. Saat ini siapa pun bisa membaca kode dan dokumennya.
- [ ] 🟦 Punya komputer dan sudah siap dengan akun yang akan dipakai seterusnya. Sebaiknya email lembaga.

## B. Persiapan akun

Belum ada yang tampil ke publik di bagian ini.

### B1. Cloudflare 🟦

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com), masuk atau daftar, lalu verifikasi email.
2. Nyalakan verifikasi dua langkah di **My Profile → Authentication**. Simpan kode cadangan di tempat aman.
3. Pastikan paketnya **Free** di **Manage Account → Billing**. Jangan menambah langganan atau kartu pembayaran.
4. Buka **Workers & Pages**. Bila diminta memilih *subdomain*, pilih nama yang netral dan tetap, karena akan menjadi bagian alamat aplikasi. *Sudah ada: `coreisec-consulting`.* Jangan membuat Worker; itu dibuat otomatis di Bagian D.
5. Catat **Account ID** yang tampil di halaman itu.
   - [x] Alamat aplikasi nanti: `https://core-isec-dashboard-dev.coreisec-consulting.workers.dev`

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

### B4. GitHub 🟦

Butuh peran **admin** di repository. Akun yang dipakai pengembangan sehari-hari bukan admin, jadi bagian ini dikerjakan pemegang akun pemilik repository.

1. Buka repository, lalu **Settings → Environments → New environment**. Nama harus persis `development`.
2. Di **Deployment branches**, pilih hanya branch `development`.
3. Di Environment itu, isi:

| Jenis | Nama persis | Isi |
|---|---|---|
| Secret | `CLOUDFLARE_API_TOKEN` | Token dari B3 |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | Account ID dari B1 |
| Variable | `DEVELOPMENT_URL` | Persis `https://core-isec-dashboard-dev.coreisec-consulting.workers.dev`. Tanpa `https://` uji otomatis selalu gagal |

   - [ ] Ketiganya terisi dengan benar. **Jangan** membuat `DEPLOY_DEVELOPMENT` dulu; itu sakelar deploy, dan letaknya di tingkat repository, bukan di Environment.

### B5. Login Google 🟦

1. Buka [Google Cloud Console](https://console.cloud.google.com/auth/clients), lalu buat project khusus uji coba.
2. Isi layar persetujuan: jenis **External**, status **Testing**. Cakupan cukup `openid`, `email`, dan `profile`.
3. Di **Audience → Test users**, tambahkan email Super Admin pertama dan setiap orang yang akan mencoba. Yang tidak terdaftar akan ditolak Google.
4. Buat *client* jenis **Web application**, dengan **Authorized redirect URI**:
   `https://core-isec-dashboard-dev.coreisec-consulting.workers.dev/auth/google/callback`
5. Simpan Client ID dan Client Secret di pengelola kata sandi untuk langkah D3.

## C. Perubahan di repository

- [ ] 🟨 Claude menyiapkan Pull Request berisi satu perubahan: Database ID dari B2 menggantikan `BELUM_DIBUAT` di `apps/api/wrangler.jsonc`.
- [ ] 🟩 Pemilik proyek meninjau PR itu, tetapi **belum** menggabungkannya. Penggabungannya memulai deploy di D2.

## D. Deploy pertama

Lakukan saat pemilik akun dan pemilik proyek sama-sama bisa dihubungi.

1. - [ ] 🟦 Di GitHub, buka **Settings → Secrets and variables → Actions → Variables**. Buat variable tingkat **repository** `DEPLOY_DEVELOPMENT` dengan isi `true`. Mulai saat ini, setiap penggabungan ke `development` memasang aplikasi dan menjalankan migration.
2. - [ ] 🟩 Gabungkan PR dari Bagian C. Di tab **Actions**, tunggu "Deploy ke development" berwarna hijau. Urutannya: build, migration `0001`–`0006`, pasang aplikasi, lalu uji otomatis.
3. - [ ] 🟦 Di Cloudflare, buka **Workers & Pages → core-isec-dashboard-dev → Settings → Variables and Secrets**. Tambahkan dua nilai berjenis **Secret** sekaligus, lalu simpan satu kali: `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.
   - Bila hanya satu yang terisi, API aplikasi akan gagal.
   - Jangan memakai jenis **Text**, karena bisa hilang saat deploy berikutnya.
4. - [ ] 🟩 Di komputer pengembangan, jalankan perintah ini. Perintah hanya mencetak teks SQL dan tidak mengubah apa pun:

   ```sh
   node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"
   ```

5. - [ ] 🟦 Di Cloudflare, buka **D1 → core-isec-dev → Console**, tempel teks itu, lalu jalankan **satu kali**.

## E. Pemeriksaan sesudah deploy

**Otomatis** (bagian dari D2): halaman depan, dashboard, halaman tidak ditemukan, kesehatan API dan database, serta penolakan tanpa login.

**Manual** 🟩, dengan data fiktif:

- [ ] Halaman masuk hanya menampilkan **Masuk dengan Google**. **Tidak ada daftar "Akun contoh"**. Bila ada, langsung lakukan Bagian F.
- [ ] Super Admin bisa masuk. Akun Google yang tidak terdaftar ditolak.
- [ ] **Kategori & Pilihan**: isi minimal satu Asal kelas, Angkatan, dan Expertise. Tanpa ini konsultan tidak bisa ditambah.
- [ ] **Konsultan**: tambah satu konsultan fiktif. Provinsi dan kota muncul (migration `0004`), dan kodenya `CIC-K-0001` (`0006`).
- [ ] **Riwayat Aktivitas** menampilkan kejadian tadi (`0005`).
- [ ] **Pengguna**: konsultan baru berstatus Nonaktif. Pengguna QA melihat konsultan itu tanpa email, WA, dan catatan.
- [ ] Tampilan rapi di HP, dan **Keluar** berfungsi.
- [ ] 🟨 Claude memeriksa log GitHub Actions dan menjalankan `pnpm smoke <alamat>` sekali lagi.

## F. Bila ada masalah

**Hentikan dulu:** 🟦 ubah `DEPLOY_DEVELOPMENT` menjadi `false`. Deploy berikutnya berhenti, sedangkan aplikasi yang sudah terpasang tetap jalan.

| Gejala | Tindakan |
|---|---|
| Deploy gagal dengan pesan izin atau *authentication* | 🟦 Periksa nama dan isi dua secret di B4. Pastikan token punya izin Workers dan D1 serta boleh membuat Worker baru, lalu jalankan ulang job |
| Migration gagal | 🟩 Jangan mengubah tabel di Console. Kirim pesan errornya ke Claude. File yang gagal dibatalkan utuh, dan file sebelumnya tetap terpasang |
| Uji otomatis gagal tepat setelah deploy pertama | Alamat baru kadang butuh beberapa menit. Tunggu, lalu jalankan ulang job |
| Login Google: `redirect_uri_mismatch` | 🟦 Samakan alamat di B5 langkah 4, huruf demi huruf |
| "Login Google belum disiapkan" atau API error 500 | 🟦 Ulangi D3 dan pastikan **kedua** secret terisi |
| Aplikasi rusak setelah deploy berikutnya | 🟦 **Workers & Pages → core-isec-dashboard-dev → Deployments**, pilih versi sebelumnya, lalu **Rollback** |
| Data rusak | 🟦 D1 menyimpan riwayat 7 hari di paket Free (Time Travel). Pemulihan menimpa data sesudah titik itu, jadi minta persetujuan pemilik proyek dulu |
| Aplikasi harus ditutup dari publik | 🟦 Di Settings Worker, nonaktifkan alamat `workers.dev` |

**Batas rollback:** mengembalikan versi aplikasi tidak mengembalikan isi database. Pada **deploy pertama** belum ada versi sebelumnya. Selama isinya baru data uji, pemulihan paling sederhana adalah menutup alamatnya, menghapus database, lalu mengulang dari B2. Migration `0001`–`0006` hanya membuat tabel baru, mengisi data acuan, dan menambah izin dan index; tidak ada data lama yang dihapus.

## G. Hasil pemeriksaan kesiapan, 23 Desember 2026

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

## H. Status konfigurasi, 23 Desember 2026 malam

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
| `database_id` di `wrangler.jsonc` | **Terkonfirmasi belum diisi** | Masih `BELUM_DIBUAT` |
| Database D1 `core-isec-dev` | Tidak bisa diperiksa | |
| Client Google OAuth | Tidak bisa diperiksa | Secret-nya baru bisa dipasang setelah Worker ada (D3) |
| Keamanan ekspor konsultan (T6) | **Menahan deploy** | Tiga temuan tinjauan PR #47 diperbaiki di PR #50 yang sudah digabung; menunggu tinjauan independen |
| Impor konsultan (T7) | **Menahan deploy** | Tinjauan PR #51 [NO-GO](https://github.com/coreisecconsulting/MIS-CIC/pull/51#issuecomment-8000240765). Perbaikan di `fix/consultant-import-integrity`, menunggu tinjauan dari sesi baru ([catatan](../03-security/REVIEW_HANDOVER_T7.md)). Ukur CPU satu potongan di development sebelum impor sungguhan |

**Nama Worker:** aplikasi memakai `core-isec-dashboard-dev` sesuai `wrangler.jsonc` dan rancangan pemisahan lingkungan. `mis-cic` tidak diganti menjadi aplikasi, karena namanya tidak menunjukkan lingkungannya.

**Memutus Workers Builds:** di Cloudflare, **Workers & Pages → mis-cic → Settings → Builds → Disconnect**. Worker yang sudah terpasang tetap berjalan setelah diputus, jadi hapus `mis-cic` secara terpisah bila tidak diperlukan ([dokumentasi](https://developers.cloudflare.com/workers/ci-cd/builds/)).
