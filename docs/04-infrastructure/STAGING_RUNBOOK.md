# Panduan Hari-H: Deploy Staging Pertama

**Status:** **sudah dijalankan** 25 Desember 2026, disimpan sebagai rujukan; jangan dijalankan ulang sebagai pemasangan pertama. Hasilnya di [rencana pemeriksaan bagian 7](DEVELOPMENT_VERIFICATION_PLAN.md#7-hasil) · **Diperbarui:** 26 Desember 2026

Urutan kerja untuk memasang aplikasi pertama kali di `https://dev.coreisecconsulting.my.id`, dengan data fiktif. Persiapan akun ada di [DEPLOYMENT_CHECKLIST](DEPLOYMENT_CHECKLIST.md), dan uji sesudahnya di [DEVELOPMENT_VERIFICATION_PLAN](DEVELOPMENT_VERIFICATION_PLAN.md). "Staging" dan "development" adalah lingkungan yang sama.

🟦 pemilik akun · 🟩 pemilik proyek · 🟨 Claude

Jangan mengirim token, *client secret*, atau kata sandi lewat chat.

## 1. Syarat boleh jalan

Semua harus terpenuhi pada hari itu. Bila satu saja belum, berhenti.

| # | Syarat | Cara memeriksa | Siapa |
|---|---|---|---|
| 1 | Domain dikenal publik | `nslookup -type=NS coreisecconsulting.my.id 1.1.1.1` menjawab dua nameserver Cloudflare, bukan `Non-existent domain` | 🟨 |
| 2 | Zona berstatus **Active** di Cloudflare | Halaman depan zona | 🟦 |
| 3 | Tidak ada catatan DNS bernama `dev` atau `*`, dan tidak ada *route* Worker yang mencakup `dev` | **DNS → Records**, lalu **Workers Routes** di zona itu. Deploy menimpa catatan `dev` tanpa bertanya, dan *route* seperti `*.coreisecconsulting.my.id/*` bisa mendahului alamat aplikasi | 🟦 |
| 4 | **Always Use HTTPS** menyala | **SSL/TLS → Edge Certificates** | 🟦 |
| 5 | ID database cocok | ID di **D1 → core-isec-dev** sama dengan `env.development` di `apps/api/wrangler.jsonc`, dan **bukan** `eab4423b-…` (itu `cic_database` milik aplikasi lama). `node scripts/check-target.mjs development` menjawab benar | 🟦 🟨 |
| 6 | Database kosong | **Console**: `SELECT name FROM sqlite_master WHERE type = 'table'` tidak menampilkan `users` atau `d1_migrations` | 🟦 |
| 7 | GitHub siap | `DEVELOPMENT_URL` persis `https://dev.coreisecconsulting.my.id`; `DEPLOY_STAGING` ada di tingkat **repository** | 🟨 |
| 8 | CI `development` hijau pada commit terbaru | Tab **Actions** | 🟨 |
| 9 | Token GitHub mencakup zona baru | Token dipasang 23 Desember 2026, sebelum zona ini aktif. Ringkasannya harus memuat **Workers Scripts · Edit**, **D1 · Edit**, dan **Workers Routes · Edit** untuk `coreisecconsulting.my.id` | 🟦 |
| 10 | Tidak ada Pull Request lain yang akan digabung ke `development`, dan tidak ada run `development` yang masih berjalan | Tab **Pull requests** dan **Actions** | 🟨 🟩 |
| 11 | Aba-aba tertulis untuk hari itu | Pesan pemilik proyek | 🟩 |

**Jangan membuka `dev.coreisecconsulting.my.id` sebelum aplikasinya terpasang.** Jawaban "alamat tidak ada" bisa tersimpan di jaringan Anda sampai 30 menit.

## 2. Memasang

1. 🟨 Siapkan satu Pull Request kecil ke `development` sebagai pemicu, dengan CI hijau. **Jangan digabung dulu.**
2. 🟦 Ubah `DEPLOY_STAGING` di tingkat repository menjadi `true`. **Sejak saat ini setiap penggabungan ke `development` memasang aplikasi.**
3. 🟩 Gabungkan Pull Request itu saja. Commit penggabungannya adalah yang dipasang.
4. 🟨 Pastikan run **CI** yang benar: kejadian *push*, branch `development`, dan commit yang sama dengan langkah 3.
5. 🟨 Tunggu dua job pemeriksaan selesai, sekitar 2 menit, sampai **Deploy ke development** berstatus **In progress**. Bila berstatus *Skipped*, sakelarnya belum terbaca `true` dan belum ada yang berubah.
6. 🟦 **Baru sesudah job itu berjalan**, kembalikan `DEPLOY_STAGING` menjadi `false`. Job yang sudah berjalan tidak membacanya lagi. Bila dikembalikan lebih awal, job bisa terlewat.
7. 🟨 Ikuti job sampai selesai: periksa tujuan, build, migration, pasang aplikasi dan alamatnya, lalu 8 uji otomatis.

**Yang diterapkan ke database**, berurutan dan masing-masing utuh atau batal:

| Migration | Isi |
|---|---|
| `0001`–`0003` | Nomor urut, pengguna, peran, sesi, riwayat aktivitas, daftar pilihan |
| `0004` | 38 provinsi dan 514 kabupaten/kota |
| `0005`–`0006` | Izin riwayat, konsultan |
| `0007` | Tahap, klien, riwayat tahap, follow up, 45 pilihan, izin klien |
| `0008`–`0009` | Izin catatan klien, penjagaan integritas |

Semuanya hanya menambah: 19 tabel dan 19 trigger (ditambah tabel catatan migration milik Wrangler). Akun contoh dari komputer pengembangan tidak ikut.

## 3. Menyalakan login

1. 🟦 **Workers & Pages → core-isec-dashboard-dev → Settings → Variables and Secrets**: tambahkan `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` sekaligus, berjenis **Secret**, lalu simpan satu kali. Bila hanya satu yang terisi, API gagal.
2. 🟨 Jalankan `node scripts/create-super-admin.mjs email@contoh.com "Nama Lengkap"` dengan email Google pemilik. Perintah ini hanya mencetak teks SQL.
3. 🟦 Tempel teks itu di **D1 → core-isec-dev → Console** dan jalankan **satu kali**. Pastikan nama databasenya benar.
4. 🟩 Masuk lewat `https://dev.coreisecconsulting.my.id/app/masuk`. Halaman itu tidak boleh menampilkan "Akun contoh".

## 4. Sesudahnya

- 🟨 Sepuluh menit kemudian: `pnpm smoke https://dev.coreisecconsulting.my.id development`.
- Lanjutkan [DEVELOPMENT_VERIFICATION_PLAN](DEVELOPMENT_VERIFICATION_PLAN.md) bagian 1 sampai 6.
- Data konsultan dan klien sungguhan tetap dilarang sampai rencana itu lulus.

## 5. Bila gagal

Pastikan `DEPLOY_STAGING` sudah `false` dulu, lalu cari penyebabnya. Jangan menghapus database atau mengubah tabel.

**"Jalankan ulang job"** di bawah berarti: 🟦 ubah `DEPLOY_STAGING` menjadi `true`, buka run dari hari pemasangan, pilih **Re-run failed jobs**, tunggu sampai job berstatus *In progress*, lalu kembalikan ke `false`. Tanpa langkah pertama job bisa terlewat. GitHub memakai commit yang sama dengan semula, jadi perbaikan kode atau migration butuh Pull Request baru, bukan pengulangan.

**Jangan pernah mengulang run CI yang lebih lama**: isinya memasang kode lama, dan sebagian konfigurasinya menunjuk database aplikasi lama.

| Yang gagal | Keadaan | Tindakan |
|---|---|---|
| Izin atau *authentication*, di langkah migration | Belum ada yang berubah | 🟦 Periksa izin token (checklist B3), lalu jalankan ulang job |
| Izin, di langkah pemasangan aplikasi | Database sudah lengkap; aplikasi belum terpasang | 🟦 Lengkapi izin **Workers Scripts** pada token, lalu jalankan ulang job. Migration yang sudah berhasil dilewati |
| Migration | File yang gagal batal; file sebelumnya terpasang; aplikasi tidak dipasang | 🟨 Perbaiki dengan migration baru. Jangan mengubah tabel di Console |
| Pemasangan domain | Database dan Worker mungkin sudah ada, tanpa alamat | 🟦 Periksa syarat 1 sampai 3, lalu jalankan ulang job |
| Uji otomatis, tepat sesudah pemasangan pertama | Aplikasi sudah terpasang; alamat dan sertifikatnya mungkin belum siap. **Ini cukup mungkin terjadi**, karena ujinya langsung berjalan dan tidak menunggu | 🟨 Tunggu 10 menit, lalu jalankan `pnpm smoke`. Jangan memasang ulang. Bila masih gagal sesudah 30 menit, 🟦 periksa status alamat di **Settings → Domains & Routes** |
| Semua alamat menampilkan "Hello world" (**terjadi 25 Desember 2026**) | Aplikasi sudah terpasang, tetapi *route* Worker lain yang memuat `*` menangkap alamatnya | 🟦 Cari polanya di **Workers Routes**. Lepas hanya *route* itu, dan jangan menghapus Worker-nya. Tidak perlu memasang ulang |
| "Login Google belum disiapkan", atau API menjawab 500 sesudah secret diisi | Aplikasi jalan; secret kosong atau hanya satu yang terisi | 🟦 Ulangi bagian 3 langkah 1 dengan kedua secret sekaligus |
| Google menolak akun, atau aplikasi menyebut akun tidak terdaftar | Login jalan | 🟦 Pastikan emailnya ada di *Test users* Google, dan sama dengan email di langkah Super Admin |
| `redirect_uri_mismatch` | Aplikasi jalan, login belum | 🟦 Samakan alamat di Google: `https://dev.coreisecconsulting.my.id/auth/google/callback` |

**Tidak ada versi sebelumnya untuk dikembalikan pada pemasangan pertama.** Untuk menutup aplikasi, 🟦 hapus alamatnya di **Settings → Domains & Routes**; databasenya dibiarkan. Mengulang dengan database kosong hanya atas persetujuan tertulis pemilik proyek. Sesudah ada data, pemulihan mengikuti [Memulihkan D1](DEPLOYMENT_STRATEGY.md#memulihkan-d1) dan butuh persetujuan tertulis.

## 6. Yang baru terbukti sesudah deploy ini

CPU di bawah 10 ms per permintaan, trigger klien di D1 Cloudflare, login Google sungguhan, pemakaian kuota harian, dan hasil ekspor di Excel. Kuota paket Free dihitung per akun, jadi staging dan production nanti berbagi kuota yang sama.
