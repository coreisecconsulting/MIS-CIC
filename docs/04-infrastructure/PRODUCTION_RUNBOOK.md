# Panduan Rilis Production

**Status:** siap dibaca, **belum boleh dijalankan** · **Diperbarui:** 26 Desember 2026

Urutan kerja untuk memasang aplikasi di `https://coreisecconsulting.my.id`. Boleh tidaknya rilis ditentukan di [PRODUCTION_READINESS](PRODUCTION_READINESS.md), bukan di sini. Rancangan dan alasannya ada di [DEPLOYMENT_STRATEGY](DEPLOYMENT_STRATEGY.md).

🟦 pemilik akun · 🟩 pemilik proyek · 🟨 Claude

Jangan mengirim token, *client secret*, atau kata sandi lewat chat, email, atau tangkapan layar. Log GitHub Actions repository ini bisa dibaca siapa pun.

**Penanda bukti.** *Terbukti*: sudah terjadi di development. *Dokumentasi*: tertulis di dokumentasi resmi atau kode Wrangler yang terpasang, belum pernah kita alami.

## 1. Tujuan yang benar

| Hal | Production | Development, jangan disentuh |
|---|---|---|
| Worker | `core-isec-dashboard-prod` | `core-isec-dashboard-dev` |
| Alamat | `https://coreisecconsulting.my.id` | `https://dev.coreisecconsulting.my.id` |
| D1 | `core-isec-prod`, `de455af6-c391-4572-bc82-e48167c4f6c6` | `core-isec-dev`, `8c0b0e15-ef69-48bf-8cae-c539da53d784` |
| `APP_ENV` | `production` | `development` |
| Branch | `main`, dijalankan dengan tangan | `development`, otomatis bila sakelarnya menyala |
| GitHub Environment | `production` | `development` |
| Google | Project dan *client* sendiri | Project dan *client* uji |

Nama, alamat, dan ID di tabel ini dikunci di `scripts/deploy-config.mjs`. Rilis berhenti bila tertukar, atau bila menunjuk `cic_database` milik aplikasi lama (`eab4423b-…`). Yang **tidak** bisa diperiksa otomatis: isi token, isi secret Google, dan project Google yang dipakai.

**Yang tetap dipakai bersama:** akun Cloudflare, zona domain, dan kuota paket Free. Pemakaian development yang berlebihan bisa menghabiskan kuota production.

## 2. Syarat pada hari rilis

Bila satu saja belum terpenuhi, berhenti.

| # | Syarat | Cara memeriksa | Siapa |
|---|---|---|---|
| 1 | Izin rilis tertulis yang menyebut commit dan jenis rilisnya | [PRODUCTION_READINESS](PRODUCTION_READINESS.md) | 🟩 |
| 2 | Paket Cloudflare tetap **Free** | **Manage Account → Billing**: tidak ada langganan. Jangan membeli *Advanced Certificate*; sertifikat alamat aplikasi dibuat otomatis | 🟦 |
| 3 | Database benar dan kosong | ID di **D1 → core-isec-prod** sama dengan bagian 1. **Console**: `SELECT name FROM sqlite_master WHERE type = 'table'` tidak menampilkan `users` atau `d1_migrations` | 🟦 |
| 4 | Alamat utama kosong | **DNS → Records**: tidak ada catatan `A`, `AAAA`, atau `CNAME` untuk `coreisecconsulting.my.id`. Deploy dari GitHub **menimpanya tanpa bertanya** *(Dokumentasi)*. Catatan email (`MX`, `TXT`) dibiarkan | 🟦 |
| 5 | Tidak ada *route* yang menangkap alamat itu | **Workers Routes** di zona itu: tidak ada pola yang mencakup `coreisecconsulting.my.id`, termasuk yang memuat `*`. *Route* lama pernah menangkap alamat development, dan pada 26 Desember 2026 alamat utama sempat dijawab Worker development *(Terbukti)*. Periksa juga **Domains & Routes** di `core-isec-dashboard-dev` | 🟦 |
| 6 | **Always Use HTTPS** menyala | **SSL/TLS → Edge Certificates** | 🟦 |
| 7 | Token production sesuai bagian 3 | Ringkasan token di Cloudflare | 🟦 |
| 8 | *Client* Google production siap | Bagian 6 langkah 1 sampai 3 | 🟦 |
| 9 | `main` dilindungi | [Memasang ruleset](../05-development/GIT_WORKFLOW.md#memasang-ruleset) | 🟦 |
| 10 | CI hijau di `main` untuk commit yang dirilis | Tab **Actions**, kejadian *push*, branch `main` | 🟨 |
| 11 | Commit yang sama isinya sudah berjalan sehat di development | `/api/v1/health` di alamat development menyebut versinya; `git diff <versi itu> <commit rilis> -- apps packages database scripts .github` kosong | 🟨 |
| 12 | `DEPLOY_STAGING` bernilai `false`, dan tidak ada rilis lain yang berjalan | **Variables** dan **Actions** | 🟨 |

**Jangan membuka `coreisecconsulting.my.id` pada hari itu sebelum rilisnya selesai.** Jawaban "alamat tidak ada" bisa tersimpan sampai 30 menit di jaringan Anda.

## 3. Token Cloudflare dengan izin sesedikit mungkin

Token production **tersendiri**, bukan salinan token development, dan disimpan hanya di GitHub Environment `production`. Buat di **Manage Account → Account API Tokens**.

| Tingkat | Izin di dashboard (nama di API) | Cakupan | Untuk |
|---|---|---|---|
| Akun | **Workers Scripts · Edit** (*Workers Scripts Write*) | Akun ini saja | Membuat dan memperbarui Worker beserta berkas halamannya |
| Akun | **D1 · Edit** (*D1 Write*) | Akun ini saja | Titik pemulihan dan migration |
| Zona | **Workers Routes · Edit** (*Workers Routes Write*) | Zona `coreisecconsulting.my.id` saja | Memasang alamat |

Tiga izin ini berlaku untuk rilis pertama dan berikutnya. **Jangan menambah** izin Admin, DNS, Billing, KV, R2, atau zona lain. Beri masa berlaku, dan catat tanggalnya di pengelola kata sandi.

**Tiga hal yang berbeda:**

- **Peran anggota akun** (misalnya *Administrator*) mengatur orang di dashboard. GitHub tidak memakainya, dan tidak ada peran anggota yang perlu dinaikkan untuk rilis.
- **Izin token tingkat akun** mengatur Worker dan D1.
- **Izin token tingkat zona** mengatur alamat di satu domain.

**Mengapa Workers Scripts · Edit dipakai untuk membuat Worker.** Wrangler 4.173.1 memanggil alamat API ini untuk Worker yang belum ada. Referensi API Cloudflare menyebut izin yang diterima, **salah satu saja**:

| Langkah | Alamat API | Izin yang diterima |
|---|---|---|
| Berkas halaman | [`POST …/workers/scripts/{nama}/assets-upload-session`](https://developers.cloudflare.com/api/workers/assets/upload/methods/create-session/) | *Workers Scripts Write* atau *Workers Admin* |
| Membuat Worker | [`PUT …/workers/scripts/{nama}`](https://developers.cloudflare.com/api/workers/legacy/scripts/methods/update/) | *Workers Scripts Write*, *Workers Admin*, atau *Workers Editor* |
| Memasang alamat | `PUT …/workers/scripts/{nama}/domains/records` | Tidak terdokumentasi. Halaman peran meminta *Workers Routes Write* untuk zonanya |

**Yang belum pasti.** Halaman [peran Workers](https://developers.cloudflare.com/workers/authorization/workers/) menyebut pembuatan Worker butuh peran baru *Admin* tingkat produk Workers, dan memadankan *Workers Scripts Edit* dengan *Editor*, yang tidak bisa membuat Worker. Halaman yang sama menyebut izin lama tetap berfungsi. Kedua sumber resmi itu tidak sejalan, dan kita belum pernah membuat Worker dengan token sesempit ini: token development berizin lebih luas.

**Bila langkah pemasangan ditolak karena izin** saat membuat Worker:

1. Simpan pesan errornya. Database sudah lengkap dan tidak perlu disentuh.
2. Pastikan dulu ketiga izin, akun, dan zonanya benar.
3. Baru sesudah itu, dengan persetujuan 🟩, buat token sementara dengan *Workers Admin* **tingkat produk Workers** sebagai pengganti *Workers Scripts · Edit*. Itu bukan *Administrator* akun, tetapi tetap bisa mengubah dan menghapus **semua** Worker di akun, termasuk development. Beri masa berlaku satu hari.
4. Mulai run baru, lalu kembali ke tiga izin di atas dan cabut token sementaranya.

**Batas yang tersisa.** *Workers Scripts · Edit* dan *D1 · Edit* mencakup semua Worker dan database di akun, termasuk development dan `mis-cic`. Pengaman terhadap tujuan yang salah adalah pemeriksaan di bagian 1. Sesudah Worker ada, peran *Editor* khusus satu Worker lebih sempit, tetapi referensi API tidak mencantumkannya untuk unggah berkas halaman; jangan dipakai di production sebelum terbukti di development.

Sumber lain: [daftar izin token](https://developers.cloudflare.com/fundamentals/api/reference/permissions/). Diperiksa 26 Desember 2026.

## 4. Memasang

Worker **tidak dibuat di dashboard**; langkah pemasangan membuatnya. Database tidak dibuat otomatis dan harus sudah ada.

1. 🟨 Sebutkan commit lengkap (40 karakter) di `main` yang memenuhi syarat 10 dan 11.
2. 🟦 Ubah `DEPLOY_PRODUCTION` di tingkat repository menjadi `true`.
3. 🟩 **Actions → Rilis production → Run workflow**, dari branch `main`. Isi commit itu dan ketik `coreisecconsulting.my.id`. **Tidak ada jeda persetujuan sesudah ini.** Untuk membatalkan, segera batalkan run-nya.
4. 🟨 Ikuti run itu. Urutannya:

   | Langkah | Yang berubah |
   |---|---|
   | Periksa syarat rilis, dua kali | Tidak ada |
   | Build | Tidak ada |
   | Catat titik pemulihan D1 | Tidak ada; hanya membaca |
   | Migration `0001`–`0009` | Database production |
   | Pasang Worker dan alamat | Aplikasi tampil ke publik |
   | Smoke test | Tidak ada |

5. 🟨 Salin *bookmark* dari langkah **Catat titik pemulihan D1** ke catatan rilis, beserta commit, waktu (WIB), dan nomor run.
6. 🟦 Kembalikan `DEPLOY_PRODUCTION` menjadi `false` sesudah pemeriksaan syarat di job **Rilis ke production** lulus, atau paling lambat saat run selesai, berhasil ataupun gagal.
7. 🟨 Lanjutkan ke bagian 5. Hasil smoke test yang merah pada rilis pertama **belum** berarti pemasangan gagal.

**Sesudah langkah 4, halaman depan bisa dibuka siapa pun yang tahu alamatnya.** Selama rilis terbatas, production memakai `noindex` seperti development, jadi mesin pencari diminta tidak menampilkannya. Itu bukan pembatas akses. Membukanya lagi: ubah `indexed` production di `scripts/deploy-config.mjs`, hapus aturannya di `apps/web/public/_headers`, dan sesuaikan kedua test-nya, lewat Pull Request yang disetujui pemilik proyek. Semua subdomain juga diminta selalu memakai HTTPS selama setahun oleh browser yang pernah berkunjung (HSTS `includeSubDomains`).

## 5. Alamat belum bisa dibuka

Di development, smoke test pertama gagal dengan `fetch failed` di semua pemeriksaan karena berjalan kurang dari satu detik sesudah alamatnya dibuat; aplikasinya sendiri terpasang *(Terbukti)*. Kemungkinan besar terulang di production.

**Jangan mengulang rilis karena ini.** 🟨 Periksa berurutan:

| Pemeriksaan | Hasil | Artinya | Tindakan |
|---|---|---|---|
| `nslookup coreisecconsulting.my.id 1.1.1.1` | Tidak ada alamat | DNS belum menyebar, atau alamat tidak terpasang | Tunggu sampai 30 menit. Lalu 🟦 lihat **core-isec-dashboard-prod → Settings → Domains & Routes** |
| Sama | Alamat Cloudflare ada, tetapi browser tetap gagal | Jawaban lama tersimpan di komputer | `ipconfig /flushdns`, atau coba dari jaringan seluler |
| Buka alamatnya | Peringatan sertifikat | Sertifikat belum terbit | Tunggu. Bila lewat 30 menit, 🟦 lihat status alamat. Jangan membeli sertifikat |
| Buka alamatnya | "Hello world" atau halaman lain | *Route* Worker lain menangkap alamat | 🟦 Cari pola yang cocok di **Workers Routes**, catat pola dan nama Worker-nya, lalu putuskan bersama. Jangan menghapus Worker `mis-cic` |
| `/api/v1/health` | `"environment":"development"` | *Route* mengarahkan alamat production ke Worker development | 🟦 **Segera** lepas *route* itu. Jangan login dan jangan mengisi data selama jawabannya masih `development` |
| `/api/v1/health` | `"environment":"production"` dan versinya benar | Aplikasi sehat | `pnpm smoke https://coreisecconsulting.my.id production` |

## 6. Menyalakan login

Selama secret kosong, aplikasi jalan dan halaman masuk menampilkan "Login Google belum disiapkan".

1. 🟦 Buat project Google Cloud **khusus production**, terpisah dari project uji. Cakupan cukup `openid`, `email`, dan `profile`.
2. 🟦 Buat *client* jenis **Web application** dengan satu **Authorized redirect URI**, persis:
   `https://coreisecconsulting.my.id/auth/google/callback`. Jangan memasukkan alamat development.
3. 🟦 Di **Audience**, tentukan siapa yang boleh masuk dan baca syarat Google yang tampil di sana. Ini lapisan pertama saja: aplikasi tetap menolak email yang belum didaftarkan.
4. 🟦 **Workers & Pages → core-isec-dashboard-prod → Settings → Variables and Secrets**: tambahkan `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`, keduanya berjenis **Secret**, lalu simpan **satu kali untuk keduanya**. Bila hanya satu yang terisi, semua alamat API menjawab 500.
5. 🟨 Buka `https://coreisecconsulting.my.id/auth/options`: harus menjawab `"google":true` dan `"localUsers":[]`.

**Apakah secret bertahan pada rilis berikutnya?**

| Jenis di dashboard | Pada rilis berikutnya |
|---|---|
| **Secret** | Bertahan *(Dokumentasi, dan kode Wrangler 4.173.1 selalu meminta secret lama dipertahankan)* |
| **Text** | **Terhapus**, karena Wrangler menulis ulang variabel biasa dari `wrangler.jsonc` |

*Terbukti* di development pada pemasangan kedua, 26 Desember 2026. Di production tetap diperiksa: sesudah setiap rilis, ulangi langkah 5.

**Mengganti client secret:** buat secret kedua di Google, ganti nilainya di Cloudflare, coba masuk, baru nonaktifkan secret lama di Google.

Sumber: [secret Workers](https://developers.cloudflare.com/workers/configuration/secrets/), [perintah deploy](https://developers.cloudflare.com/workers/wrangler/commands/workers/), [Audience Google](https://support.google.com/cloud/answer/15549945?hl=en).

## 7. Super Admin pertama

1. 🟦 Di komputer sendiri, dari folder repository: `node scripts/create-super-admin.mjs <email Google> "<Nama Lengkap>"`. Perintah ini hanya mencetak teks SQL dan tidak tersambung ke mana pun. Karena isinya data pribadi, jangan ditempel di chat, Pull Request, atau log.
2. 🟦 Buka **D1 → core-isec-prod → Console**. Pastikan nama databasenya, lalu tempel dan jalankan **satu kali**.
3. 🟦 Periksa: `SELECT COUNT(*) AS jumlah FROM user_roles WHERE role_id = 'role-super-admin'` menjawab `1`.
   - `0`: berhenti dan jangan menempel ulang. Pengguna bisa sudah dibuat tanpa peran, dan email yang sama ditolak bila dimasukkan lagi. Kirim pesan errornya, tanpa email, ke 🟨.
4. 🟩 Masuk lewat `https://coreisecconsulting.my.id/app/masuk`.
5. 🟩 Tambah Super Admin kedua dari menu **Pengguna**, bukan lewat SQL. Dua Super Admin aktif adalah syarat Phase R.

## 8. Pemeriksaan sesudah rilis

| # | Langkah | Lulus bila | Siapa |
|---|---|---|---|
| 8.1 | `pnpm smoke https://coreisecconsulting.my.id production`, lalu sekali lagi 10 menit kemudian | 8 lulus; smoke test juga memastikan semua alamat bertanda `noindex` | 🟨 |
| 8.2 | `/api/v1/health` | `production`, versi sama dengan 7 karakter pertama commit, database `ok` | 🟨 |
| 8.3 | Console: `SELECT (SELECT COUNT(*) FROM provinces) AS provinsi, (SELECT COUNT(*) FROM cities) AS kota` | 38 dan 514 | 🟦 |
| 8.4 | Console: `SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger'` | 23 sejak migration `0010`; 19 di `7d0b29c` | 🟦 |
| 8.5 | Buka alamat `http://` | Pindah ke `https://` | 🟨 |
| 8.6 | Halaman masuk | Hanya **Masuk dengan Google**, tanpa "Akun contoh" | 🟩 |
| 8.7 | Masuk sebagai Super Admin | Menu Pengguna dan Riwayat Aktivitas ada | 🟩 |
| 8.8 | Masuk dengan akun Google yang tidak didaftarkan | Ditolak, dan tercatat di Riwayat Aktivitas | 🟩 |
| 8.9 | `https://dev.coreisecconsulting.my.id/api/v1/health` dan `pnpm smoke` ke alamat itu | Tetap `development`, versinya tidak berubah, 8 lulus | 🟨 |
| 8.10 | Kedua sakelar | `false` | 🟨 |
| 8.11 | **Observability** dan **D1 → Metrics** pada hari pertama | Tidak ada *Exceeded CPU Time Limits*; kuota jauh dari batas | 🟦 |

Uji hak akses lengkap dilakukan di development, bukan dengan membuat data uji di production.

**Selama rilis terbatas, dashboard dibiarkan kosong:** tanpa konsultan, klien, impor, atau data contoh. [Pengaturan awal data acuan](MASTER_DATA_SETUP.md) baru dikerjakan saat data nyata sudah diizinkan.

## 9. Bila gagal

**Tiga aturan:**

1. Matikan `DEPLOY_PRODUCTION`, lalu baca langkah mana yang gagal. **Jangan mengulang sebelum penyebabnya diketahui.**
2. **Jangan memakai Re-run** pada run rilis. GitHub memakai commit dan konfirmasi lama tanpa bertanya. Sesudah penyebabnya diperbaiki, mulai run baru lewat bagian 4.
3. Jangan mengubah tabel di Console, menghapus database, atau menghapus Worker.

| Langkah yang gagal | Keadaan | Tindakan |
|---|---|---|
| Periksa syarat rilis | Belum ada yang berubah | Pesannya menyebut semua syarat yang kurang. Lengkapi, lalu run baru |
| Kedua job *Skipped* | Belum ada yang berubah | Sakelar belum `true`, atau bukan dari `main` |
| Install atau build | Belum ada yang berubah | 🟨 Perbaiki lewat Pull Request; commit rilisnya ikut berganti |
| Catat titik pemulihan | Belum ada yang berubah. Langkah ini **belum pernah dijalankan** di Cloudflare | 🟦 Periksa izin D1 dan ID akun di token. Jangan melewati langkah ini |
| Migration, karena izin | Belum ada yang berubah | 🟦 Lengkapi izin D1, lalu run baru |
| Migration, karena isi SQL | File yang gagal dibatalkan; file sebelumnya terpasang; aplikasi tidak dipasang *(terbukti di lokal saja)* | 🟨 Perbaiki dengan migration **baru**. Jangan mengubah file lama atau memulihkan database |
| Pasang Worker, karena izin | Database lengkap; belum ada aplikasi | 🟦 Ikuti "Bila langkah pemasangan ditolak" di bagian 3, lalu run baru. Migration yang sudah berhasil dilewati |
| Pasang alamat | Database dan Worker mungkin sudah ada tanpa alamat | 🟦 Periksa syarat 4, 5, dan izin zona, lalu run baru |
| Smoke test: `fetch failed` di semua | Aplikasi terpasang; alamat belum siap | Bagian 5. **Tidak perlu run baru** |
| Smoke test: sebagian gagal, atau lingkungannya salah | Aplikasi terpasang dan **tetap tampil ke publik** | 🟨 Cari penyebabnya. Bila berbahaya, tutup aplikasinya (bagian 10) |
| API 500 sesudah secret diisi | Hanya satu secret yang terbaca | 🟦 Ulangi bagian 6 langkah 4 dengan keduanya |
| `redirect_uri_mismatch` | Aplikasi jalan, login belum | 🟦 Samakan alamat di Google, huruf demi huruf |
| Run terputus atau hasilnya tidak jelas | Belum diketahui | 🟦 Console, hanya membaca: `SELECT name FROM d1_migrations ORDER BY id`, lalu lihat **Deployments** di Worker. Putuskan sesudah keadaannya jelas |

## 10. Titik pemulihan dan rollback

- **Menutup aplikasi:** 🟦 **core-isec-dashboard-prod → Settings → Domains & Routes**, hapus `coreisecconsulting.my.id`. Database dan secret tetap ada. Alamatnya terpasang lagi pada rilis berikutnya.
- **Rollback Worker** (rilis kedua dan seterusnya): 🟦 **Deployments**, pilih versi sebelumnya, **Rollback**. Isi database tidak ikut kembali. **Pada rilis pertama tidak ada versi sebelumnya**, jadi satu-satunya cara cepat adalah menutup aplikasi.
- **Pemulihan D1:** butuh **persetujuan tertulis pemilik proyek setiap kali**, dijalankan pemilik akun, dan **menimpa seluruh database**. Paket Free menyimpan 7 hari. Langkahnya di [Memulihkan D1](DEPLOYMENT_STRATEGY.md#memulihkan-d1), dengan `core-isec-prod` **dan** `--env production` di setiap perintah.
- Titik sebelum rilis pertama adalah database kosong. Memulihkannya menghapus Super Admin dan semua isi.
- **Belum pernah dilatih.** Latihan pemulihan di development adalah syarat sebelum data nyata masuk.

## 11. Catatan rilis

Diisi setiap rilis.

| Waktu (WIB) | Commit | Run | Bookmark D1 sebelum rilis | Pemeriksaan bagian 8 | Izin tertulis |
|---|---|---|---|---|---|
| 26 Desember 2026, 12.11–12.12 | `7d0b29c` | [51901224220](https://github.com/coreisecconsulting/MIS-CIC/actions/runs/51901224220), percobaan 1. **Tercatat gagal** karena smoke test berjalan sebelum alamatnya siap; pemasangannya berhasil. Jangan dijalankan ulang | `00000002-00000000-0000514d-d2ca5196bd90273fd1731460863b2f35` | Lulus: smoke test ulang 8 dari 8, dan semua langkah bagian 8. Migration `0001`–`0009`; Worker `746a90c6-f8c7-45c6-9e29-87c7660239ac` | Pengecualian rilis terbatas, sampai 25 Januari 2027 |
