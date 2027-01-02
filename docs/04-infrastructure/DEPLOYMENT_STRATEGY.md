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
  D -->|per sprint, atas persetujuan| E["Lingkungan development"]
  D -->|PR rilis| M["main"]
  M -->|dijalankan dengan tangan| P["Production"]
  P --> S["Smoke test"]
  S -->|gagal| R["Rollback"]
```

### Rilis production

Hanya lewat workflow **Rilis production** (`.github/workflows/deploy-production.yml`), dimulai pemilik proyek. Tidak ada push atau penggabungan yang memasang production. Workflow ini baru bisa dijalankan setelah berkasnya ada di `main`.

1. Jalankan `pnpm release run` ([di bawah](#satu-perintah-untuk-langkah-yang-berulang)). Perintah itu mengambil klaim, mengisi izin sekali pakai, dan memulai workflow. Bila perintahnya tidak bisa dipakai, ikuti [rilis darurat dengan tangan](#rilis-darurat-dengan-tangan).
2. Workflow menolak bila salah satu syarat tidak terpenuhi: izin sekali pakai dan klaim yang cocok masih berlaku; commit ada di `main` dan CI-nya di sana lulus; `wrangler.jsonc` di commit itu memisahkan kedua lingkungan; setiap lingkungan memakai ID database-nya sendiri; dan Environment `production` ada serta dibatasi hanya untuk branch `main`.
3. **Rilis langsung berjalan sesudah itu, tanpa jeda.** Semua syarat diperiksa sekali lagi di awal job pemasangan, lalu izin dan klaimnya diperiksa untuk terakhir kali tepat sebelum database disentuh. Pemeriksanya selalu dari revisi workflow di `main`, bukan dari commit yang dirilis. Untuk membatalkan, segera **batalkan run-nya** di tab Actions; mengubah sakelar saja belum tentu cukup. Sesudah langkah migration dimulai, ikuti bagian 3.
4. Build, catat titik pemulihan D1, migration, pasang Worker, periksa readiness publik, lalu jalankan smoke test production.
5. Sakelar kembali `false`, dan klaim dilepas hanya bila hasilnya terbukti.

Rilis production pertama tetap menunggu Phase R. Boleh tidaknya rilis dicatat di [PRODUCTION_READINESS](PRODUCTION_READINESS.md); langkah lengkap, login, dan penanganan gagalnya di [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md).

**Izin rilis, bukan persetujuan independen.** Pemilik proyek memutuskan pada 25 Desember 2026 untuk tidak memakai *Required reviewers*, karena pengembangnya satu orang. Mengambil klaim, memilih commit, dan mengetik konfirmasi adalah izin dari orang yang sama yang menulis atau menggabungkan kodenya; tidak ada orang kedua yang memeriksa. Akibatnya:

- Sakelar mencegah rilis yang tidak disengaja, **bukan pembatas akses**. Akun mana pun yang punya hak tulis di repository kemungkinan besar bisa membuat izin dan klaimnya sendiri lalu menjalankan rilis. Beri hak tulis hanya kepada yang dipercaya merilis.
- **Lindungi `main` sebelum rilis production pertama** (wajib lewat Pull Request dan CI, tanpa syarat peninjau; caranya di [GIT_WORKFLOW](../05-development/GIT_WORKFLOW.md#memasang-ruleset)), karena isi workflow di `main` menentukan apa yang dijalankan dengan kredensial production.
- **Jangan pernah mengisi kedua sakelar dengan `true`.** Workflow sekarang mengabaikan nilai itu, tetapi run yang dibuat **sebelum** perubahan ini memakai berkas workflow lamanya saat diulang, dan berkas itu masih menerima `true` tanpa klaim. Celah ini ditutup dengan [menghapus secret lama](#peralihan-ke-secret-baru).
- **Jangan mengulang run rilis lama** (*Re-run*). GitHub memakai commit dan konfirmasi yang lama tanpa bertanya lagi, sehingga kode lama bisa terpasang di atas database yang lebih baru. Mulai run baru, dan periksa dulu bila commit-nya lebih lama daripada yang sedang berjalan.
- Bila pengembang kedua bergabung, nyalakan lagi *Required reviewers* dan *Prevent self-review* di Environment `production`. Workflow tidak perlu diubah.

### Sebelum promosi `development` berikutnya: batalkan revert #262

**Wajib.** #262 membawa `development` ke `main` tanpa sengaja pada 2 Januari 2027, lalu dibatalkan dengan revert supaya `main` kembali setara `baf49f9`, tanpa migration 0016 dan 0017. Git menganggap isi #262 sudah pernah masuk. Jadi menggabungkan `development` begitu saja **menghapus** fitur dan migration itu dari hasilnya.

Dikerjakan sesudah rilis kandidat ini selesai dan promosinya diizinkan. Jangan merilis `main` di antara langkah 2 dan 6.

1. 🟦 Pemilik proyek membuat branch `fix/batalkan-revert-262` dari `main` di GitHub.
2. 🟨 Di branch itu, `git revert` untuk **dua commit**, dari yang terbaru: `fix(ci): allow only the #262 recovery to drop migrations`, lalu `revert: restore main to baf49f9 by reverting #262`. Yang pertama menghapus pengecualian CI beserta test dan bagian dokumen ini; yang kedua mengembalikan isi #262. Commit kebijakan pendaftaran **tetap**.
3. 🟨 Pastikan `0016` dan `0017` ada lagi, `RECOVERY_262` tidak ada lagi di `scripts/`, dan percobaan `git merge-tree --write-tree HEAD origin/development` bersih dengan hasil yang sama dengan `development`. Selisih apa pun harus bisa dijelaskan.
4. 🟦 Pull Request ke `main`, CI hijau, tinjauan Level 3, lalu digabung.
5. 🟦 Baru buka Pull Request `development` ke `main` seperti biasa.
6. 🟨 Promosinya membawa migration baru: backup dan latihan `--upgrade` berlaku lagi (PRODUCTION_RUNBOOK bagian 13).

**Jangan membawa `main` ke `development`** sebelum langkah 4 selesai, termasuk lewat tombol **Update branch** di Pull Request `development` ke `main`. Akibatnya fitur ikut terhapus dari `development`.

### Satu perintah untuk langkah yang berulang

Dijalankan pemilik proyek di PowerShell sendiri, untuk development maupun production:

```sh
pnpm release check production <SHA lengkap>                           # hanya membaca
pnpm release run production <SHA lengkap> coreisecconsulting.my.id    # memasang satu kali
pnpm release recover production <SHA lengkap> coreisecconsulting.my.id # melepas klaim yang tertinggal
```

`check` menyebut semua syarat yang kurang, versi yang sedang terpasang, dan migration yang baru. `run` memeriksa hal yang sama, memasang satu kali, mengembalikan sakelar ke `false`, lalu merangkum titik pemulihan D1, versi Worker, readiness, dan smoke test. Untuk development, ia menjalankan job **Deploy ke development** yang terlewat, jadi sakelarnya tidak perlu menyala sebelum penggabungan.

Pengamannya tidak bergantung pada komputer yang menjalankannya:

- **Izin sekali pakai.** Sakelar tidak pernah diisi `true`, melainkan izin untuk satu commit dan satu percobaan run, yang mati sendiri dalam 10 menit.
- **Klaim eksklusif.** Tag `deploy-claim/<lingkungan>` hanya bisa dibuat satu orang, dan mencatat commit serta nomor permintaannya. Klaim hanya bisa memulai pemasangan dalam 15 menit sejak diambil. GitHub Actions memeriksa izin **dan** klaim itu sebelum kredensial dibuka, lalu sekali lagi tepat sebelum database disentuh. Jalur manual melewati pemeriksaan yang sama. Workflow lama yang belum memeriksanya ditutup lewat [peralihan secret](#peralihan-ke-secret-baru).
- **Satu percobaan.** Hasil hanya dibaca dari run dan percobaan yang diizinkan. Bila run itu diulang siapa pun, pemantauan berhenti dan klaim tetap dipegang.
- **Versi terpasang wajib terbaca.** Bila `/api/v1/health` tidak bisa memastikan versinya, atau versinya bukan commit yang dikenal, pemasangan dihentikan.

Perintah ini baru berlaku untuk commit yang workflow-nya sudah memeriksa klaim; `check` menolak commit yang lebih lama.

Ini tidak menggantikan izin tertulis, pembekuan, backup, latihan migration, pemeriksaan WAF, dan SQL pascarilis di [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md).

### Klaim yang tertinggal

Rilis yang gagal, terputus, atau tidak diketahui hasilnya tetap memegang klaim, supaya tidak diulang begitu saja. Sesudah run-nya selesai, jalankan `pnpm release recover`. Perintah itu tidak pernah memasang apa pun. Ia mencocokkan klaim, commit, run, percobaan, langkah yang sudah berjalan, dan versi yang melayani, baru melepas klaim. GitHub menghapus klaim itu hanya bila pemegangnya masih sama, jadi klaim rilis berikutnya tidak bisa ikut terhapus.

`recover` tidak mengubah sakelar. Bila sakelarnya belum `false`, ia berhenti: pastikan tidak ada rilis lain yang berjalan, ubah ke `false` di GitHub, lalu ulangi.

| Hasil | Klaim |
|---|---|
| Migration dan pemasangan sama-sama belum mulai, dan versi terpasang bukan commit ini | Dilepas |
| Keduanya berhasil dan versi terpasang adalah commit ini, walau smoke test-nya gagal | Dilepas; validasinya tetap harus diselesaikan |
| Run-nya tidak pernah muncul, dan sudah lewat 30 menit sejak klaim diambil | Dilepas |
| Masih berjalan, terputus di tengah migration atau pemasangan, pernah diulang, sudah di-rollback, atau versi maupun daftar run tidak terbaca lengkap | **Tetap dipegang** |

Untuk baris terakhir, klaim hanya dilepas dengan tangan sesudah **semua** ini terpenuhi dan ditulis di catatan rilis:

1. 🟦 Semua run di tab Actions untuk lingkungan itu berstatus selesai, dan sakelarnya `false`.
2. 🟦 Keadaan database pasti: `SELECT name FROM d1_migrations ORDER BY id` di Console, hanya membaca.
3. 🟦 Versi yang melayani pasti: **Deployments** di Worker, lihat nilai `APP_VERSION`.
4. 🟩 Pemilik proyek menyetujui secara tertulis.

Baca klaimnya, pastikan isinya commit dan permintaan yang diperiksa di atas, baru jalankan baris terakhir. GitHub menolaknya bila klaim itu sudah berganti pemegang.

```powershell
$repo = "cicconsulting-tech/MIS-CIC"
$ref = "refs/tags/deploy-claim/production"
$tag = gh api "repos/$repo/git/ref/tags/deploy-claim/production" --jq .object.sha
gh api "repos/$repo/git/commits/$tag" --jq '.parents[].sha, .message'
$id = gh repo view $repo --json id --jq .id
$hapus = 'mutation($repo: ID!, $ref: GitRefname!, $tag: GitObjectID!, $nol: GitObjectID!) { updateRefs(input: {repositoryId: $repo, refUpdates: [{name: $ref, beforeOid: $tag, afterOid: $nol}]}) { clientMutationId } }'
gh api graphql -f "query=$hapus" -f "repo=$id" -f "ref=$ref" -f "tag=$tag" -f "nol=$('0' * 40)"
```

### Rilis darurat dengan tangan

Hanya bila `pnpm release run` tidak bisa dipakai, misalnya karena komputernya bermasalah. Bila versi sebelumnya masih baik, **rollback Worker di bagian 3 lebih cepat dan lebih aman**. Jalur ini memakai izin, klaim, dan pemeriksaan workflow yang sama; tidak ada pemeriksaan yang dilewati.

1. 🟩 Izin tertulis, backup, dan syarat lain di [PRODUCTION_RUNBOOK](PRODUCTION_RUNBOOK.md) tetap berlaku.
2. 🟦 Buka `/api/v1/health` dan pastikan versinya terbaca serta bukan commit yang akan dirilis. **Workflow juga memeriksanya dan menolak bila tidak terbaca**, jadi jalur ini tidak bisa dipakai saat aplikasinya mati total atau alamatnya dilepas. Pulihkan dulu dengan rollback Worker (bagian 3) atau pasang lagi alamatnya di **Domains & Routes**.
3. 🟦 Pastikan kedua sakelar `false` dan tidak ada run yang berjalan. Commit-nya harus ujung `main`.
4. 🟦 Ambil klaim di PowerShell. Bila perintah terakhir gagal, rilis lain sedang memegangnya: **berhenti**.

   ```powershell
   $repo = "cicconsulting-tech/MIS-CIC"
   $sha = "<SHA lengkap>"
   $request = [guid]::NewGuid().ToString("N")
   $waktu = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")
   $acak = [guid]::NewGuid().ToString("N")
   $tree = gh api "repos/$repo/git/commits/$sha" --jq .tree.sha
   $tag = gh api -X POST "repos/$repo/git/commits" -f "message=$request $waktu $acak" -f "tree=$tree" -f "parents[]=$sha" --jq .sha
   gh api -X POST "repos/$repo/git/refs" -f ref=refs/tags/deploy-claim/production -f "sha=$tag"
   ```

5. 🟦 Isi izinnya, lalu mulai **satu kali**. Izin mati sendiri dalam 10 menit, dan klaimnya hanya berlaku 15 menit sejak langkah 4.

   ```powershell
   $batas = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 600
   gh variable set DEPLOY_PRODUCTION -R $repo --body "permit:${sha}:${request}:$batas"
   gh workflow run deploy-production.yml -R $repo --ref main -f "commit=$sha" -f confirmation=coreisecconsulting.my.id -f "request=$request"
   ```

6. 🟦 Ikuti run yang judulnya memuat nomor `$request`. Sesudah langkah **Pastikan izin dan klaim masih aktif** lulus, atau run-nya selesai: `gh variable set DEPLOY_PRODUCTION -R $repo --body false`.
7. 🟦 Sesudah selesai, lepas klaim dengan `pnpm release recover`, atau dengan tangan sesuai bagian di atas.

Untuk development, bedanya: `production` pada nama klaim menjadi `development`, sakelarnya `DEPLOY_STAGING`, dan commit-nya ujung `development`. Nomor permintaannya `<ID run CI>-<nomor percobaan berikutnya>`, misalnya `52644897603-2`. Sebagai ganti `gh workflow run`, jalankan ulang job **Deploy ke development** di run itu, satu kali.

### Peralihan ke secret baru

Workflow baru hanya membaca `CLOUDFLARE_DEPLOY_TOKEN`, tanpa cadangan ke nama lama. Workflow lama hanya membaca `CLOUDFLARE_API_TOKEN`. Selama kedua secret ada, pemasangan yang sedang berjalan tidak terganggu; begitu yang lama dihapus, run lama yang diulang tidak lagi punya kunci. `CLOUDFLARE_ACCOUNT_ID` tidak berubah.

**Development**

1. 🟦 Tunggu UAT yang masih memakai jalur lama selesai. Pastikan kedua sakelar `false` dan tidak ada run yang berjalan.
2. 🟦 Buat token **tingkat akun** baru di Cloudflare dengan tiga izin (DEPLOYMENT_CHECKLIST B3), lalu simpan sebagai `CLOUDFLARE_DEPLOY_TOKEN` di Environment `development`. Secret lama **jangan** dihapus dulu.
3. 🟩 Gabungkan perubahan ini ke `development`. Sejak saat itu commit baru hanya bisa dipasang lewat `pnpm release run`.
4. 🟩 Jalankan `pnpm release run development` satu kali sebagai latihan.
5. 🟩 Bila berhasil, dan atas persetujuan pemilik proyek: 🟦 hapus `CLOUDFLARE_API_TOKEN` di Environment `development`, lalu cabut token lamanya di Cloudflare. Selama secret lama masih ada, jangan mengulang run lama.

Bila latihannya gagal, secret lama masih ada: batalkan perubahan ini lewat Pull Request, dan cara pemasangan lama langsung berlaku lagi.

**Production**, saat rilis berikutnya sudah diizinkan secara tertulis

1. 🟦 Buat token tingkat akun yang terpisah (PRODUCTION_RUNBOOK bagian 3), lalu simpan sebagai `CLOUDFLARE_DEPLOY_TOKEN` di Environment `production`. Pastikan WAF sudah memakai aturan operasional dan pendaftaran Member terbuka, karena smoke test terakhir memeriksanya (TD-35).
2. 🟩 Gabungkan ke `main`. **Sampai langkah ini, `main` masih memakai workflow lama**, yang menerima `true` juga untuk run baru.
3. 🟦 Langsung hapus `CLOUDFLARE_API_TOKEN` di Environment `production`, sebelum memulai rilis.
4. 🟩 Rilis lewat `pnpm release run production`. Bila token barunya salah, rilis berhenti di langkah titik pemulihan, sebelum migration.
5. 🟦 Bila berhasil, cabut token lamanya di Cloudflare. Menghapus secret di GitHub saja tidak mematikan token.

Bila token yang sama ternyata dipakai kedua lingkungan, cabut hanya sesudah peralihan production selesai.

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
| Wrangler melaporkan pemasangan berhasil, readiness gagal | Kandidat terpasang menurut Wrangler dan **belum tervalidasi**. Workflow gagal tanpa rollback otomatis. Migration yang sudah berhasil tetap berlaku. Ikuti pemeriksaan di bawah sebelum memilih tindakan pemulihan |
| Uji otomatis gagal | Versi baru **tetap berjalan**; tidak ada rollback otomatis |
| Migration salah, sudah ada data baru | Perbaiki dengan migration maju |
| Data rusak atau terhapus | Pemulihan D1, bila kehilangan data sesudah titik itu bisa diterima |

Rollback Worker bisa ditolak bila D1 yang terhubung sudah dihapus atau diubah di antara kedua versi, dan kode lama bisa gagal bila bentuk datanya sudah berbeda. Karena itu migration selalu memakai pola expand lalu contract.

**Deploy pertama.** Belum ada versi Worker sebelumnya, jadi rollback tidak tersedia. Titik database sebelum deploy adalah database kosong. Selama isinya hanya data fiktif, lebih sederhana menutup alamatnya (**Settings → Domains & Routes**, hapus alamatnya) lalu mengulang dengan database baru.

### Pergantian versi di browser

Setiap versi Worker hanya memuat asetnya sendiri. Sesudah pemasangan **atau rollback**, tab lama dan HTML yang tiba lebih dulu bisa meminta berkas yang tidak ada, dan dijawab 404.

| Berkas | Cache browser | Alasan |
|---|---|---|
| HTML | Diperiksa ulang setiap dibuka (bawaan Cloudflare) | Selalu menyebut aset versi yang berjalan |
| Aset yang disebut langsung oleh HTML build itu | Satu tahun, `immutable` | Namanya memuat sidik isi. Aturannya ditulis per berkas saat build oleh `cacheRules()` di `apps/web/vite.config.ts` |
| Potongan halaman lain | Diperiksa ulang (304 bila sama) | Batas Cloudflare 100 aturan `_headers` |
| Berkas yang tidak ada (404) | Diperiksa ulang | Tidak cocok dengan aturan mana pun |

**Jangan memakai aturan seperti `/build/*` untuk `immutable`.** `_headers` tidak membedakan 200 dan 404, jadi 404 sesaat ikut tersimpan setahun, dan halamannya kosong walau dimuat ulang. Itulah perilaku versi sampai `7cfa0ce`. Folder asetnya dipindah satu kali dari `/assets/` ke `/build/`, supaya 404 yang telanjur tersimpan tidak terpakai lagi.

Bila aset utamanya gagal dimuat, HTML menampilkan pesan dan tautan **Muat ulang** tanpa JavaScript. Bila hanya potongan halaman yang gagal, tombol **Muat ulang** tampil di layar galat. Keduanya tidak pernah memuat ulang sendiri. Dijaga `pnpm test:versions` (butuh Chrome dan hasil `pnpm build`), dan `pnpm smoke:web <alamat>` memeriksanya sesudah pemasangan.

Sesudah Wrangler melaporkan pemasangan, runner memeriksa URL publik sebelum menjalankan smoke test.
Health harus melaporkan lingkungan dan versi kandidat. Referensi JS/CSS pada HTML publik harus sama
dengan build yang dipasang, dan setiap aset harus menjawab 200 dengan MIME yang sesuai. Development
memeriksa landing dan kedua pintu masuk. Production memeriksa landing saja; kedua pintu masuknya diperiksa smoke test sesudahnya.
Dua putaran berturut-turut harus lulus dalam 120 detik. Hasil ini mengukur jalur publik yang dilihat
runner. Jika waktu habis, job gagal dengan alasan terakhir.

Jika readiness gagal, cocokkan SHA kandidat dan versi Worker di **Deployments** dengan catatan run.
Periksa hasil migration dari log, lalu periksa ulang health, referensi HTML, serta status dan MIME
aset publik dari build kandidat. Bila sudah stabil, jalankan smoke yang sesuai dengan lingkungan
secara terpisah dan catat hasilnya. Bila kegagalan menetap, pemilik proyek menentukan perbaikan
maju atau rollback Worker setelah memastikan kompatibilitas dengan migration yang berlaku.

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
| Secret | `CLOUDFLARE_DEPLOY_TOKEN` | Token dari langkah 3 |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | ID akun Cloudflare |
| Variable | `DEVELOPMENT_URL` | Alamat Worker development |

5. Isi variable `DEPLOY_STAGING` dengan `true` di tingkat **repository**, bukan Environment, karena dibaca sebelum job dimulai.

Selama nilainya `true`, setiap push ke `development` yang lolos CI menerapkan migration, deploy, dan menjalankan smoke test. Karena itu nilainya dikembalikan ke `false` sesudah setiap pemasangan; pemasangan dilakukan per sprint menurut [GIT_WORKFLOW bagian 9](../05-development/GIT_WORKFLOW.md#9-batch-uat-dan-pemasangan-development). Jangan mengirim token lewat chat atau menyimpannya di repository.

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
