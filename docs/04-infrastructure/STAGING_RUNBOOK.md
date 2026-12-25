# Panduan Hari-H: Deploy Staging Pertama

**Status:** siap dipakai, **belum boleh dijalankan** · **Diperbarui:** 25 Desember 2026

Urutan kerja untuk memasang aplikasi pertama kali di `https://dev.coreisecconsulting.my.id`, dengan data fiktif. Persiapan akun ada di [DEPLOYMENT_CHECKLIST](DEPLOYMENT_CHECKLIST.md), dan uji sesudahnya di [DEVELOPMENT_VERIFICATION_PLAN](DEVELOPMENT_VERIFICATION_PLAN.md). "Staging" dan "development" adalah lingkungan yang sama.

🟦 pemilik akun · 🟩 pemilik proyek · 🟨 Claude

Jangan mengirim token, *client secret*, atau kata sandi lewat chat.

## 1. Syarat boleh jalan

Semua harus terpenuhi pada hari itu. Bila satu saja belum, berhenti.

| # | Syarat | Cara memeriksa | Siapa |
|---|---|---|---|
| 1 | Domain dikenal publik | `nslookup -type=NS coreisecconsulting.my.id 1.1.1.1` menjawab dua nameserver Cloudflare, bukan `Non-existent domain` | 🟨 |
| 2 | Zona berstatus **Active** di Cloudflare | Halaman depan zona | 🟦 |
| 3 | Tidak ada catatan DNS bernama `dev` | **DNS → Records**. Deploy menimpanya tanpa bertanya | 🟦 |
| 4 | **Always Use HTTPS** menyala | **SSL/TLS → Edge Certificates** | 🟦 |
| 5 | ID database cocok | ID di **D1 → core-isec-dev** sama dengan `env.development` di `apps/api/wrangler.jsonc`, dan **bukan** `eab4423b-…` (itu `cic_database` milik aplikasi lama). `node scripts/check-target.mjs development` menjawab benar | 🟦 🟨 |
| 6 | Database kosong | **Console**: `SELECT name FROM sqlite_master WHERE type = 'table'` tidak menampilkan `users` atau `d1_migrations` | 🟦 |
| 7 | GitHub siap | `DEVELOPMENT_URL` persis `https://dev.coreisecconsulting.my.id`; `DEPLOY_STAGING` ada di tingkat **repository** | 🟨 |
| 8 | CI `development` hijau pada commit terbaru | Tab **Actions** | 🟨 |
| 9 | Aba-aba tertulis untuk hari itu | Pesan pemilik proyek | 🟩 |

## 2. Memasang

1. 🟨 Siapkan satu Pull Request kecil ke `development` sebagai pemicu. Tunjukkan commit yang akan dipasang.
2. 🟦 Ubah `DEPLOY_STAGING` di tingkat repository menjadi `true`. **Sejak saat ini setiap penggabungan ke `development` memasang aplikasi.**
3. 🟩 Gabungkan Pull Request itu.
4. 🟨 Ikuti job **Deploy ke development**: build, migration, pasang aplikasi, lalu 8 uji otomatis.
5. 🟦 Kembalikan `DEPLOY_STAGING` menjadi `false`, apa pun hasilnya.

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

Kembalikan `DEPLOY_STAGING` ke `false` dulu.

"Jalankan ulang job" di bawah hanya berlaku untuk run terbaru dari hari pemasangan. **Jangan pernah mengulang run CI yang lebih lama**: konfigurasinya menunjuk database aplikasi lama.

| Yang gagal | Keadaan | Tindakan |
|---|---|---|
| Izin atau *authentication* | Belum ada yang berubah | 🟦 Periksa izin token (checklist B3), lalu jalankan ulang job |
| Migration | File yang gagal batal; file sebelumnya terpasang; aplikasi tidak dipasang | 🟨 Perbaiki dengan migration baru. Jangan mengubah tabel di Console |
| Pemasangan domain | Database dan Worker mungkin sudah ada, tanpa alamat | 🟦 Periksa syarat 1 sampai 3, lalu jalankan ulang job |
| Uji otomatis, tepat sesudah pemasangan pertama | Aplikasi sudah terpasang; sertifikat mungkin belum siap | 🟨 Tunggu beberapa menit, lalu jalankan `pnpm smoke` |
| `redirect_uri_mismatch` | Aplikasi jalan, login belum | 🟦 Samakan alamat di Google: `https://dev.coreisecconsulting.my.id/auth/google/callback` |

**Tidak ada versi sebelumnya untuk dikembalikan pada pemasangan pertama.** Bila perlu mengulang, hapus alamatnya di **Settings → Domains & Routes**, lalu mulai lagi dengan database kosong. Sesudah ada data, pemulihan mengikuti [Memulihkan D1](DEPLOYMENT_STRATEGY.md#memulihkan-d1) dan butuh persetujuan tertulis.

## 6. Yang baru terbukti sesudah deploy ini

CPU di bawah 10 ms per permintaan, trigger klien di D1 Cloudflare, login Google sungguhan, pemakaian kuota harian, dan hasil ekspor di Excel. Kuota paket Free dihitung per akun, jadi staging dan production nanti berbagi kuota yang sama.
