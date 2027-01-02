# Security Architecture

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Prinsip

1. **Deny by default.** Route tanpa deklarasi izin gagal di CI dan mengembalikan 403.
2. **Server yang memutuskan.** Tampilan boleh menyembunyikan tombol, tetapi tidak pernah menjadi pengaman.
3. **Data minimum.** Kolom yang tidak boleh dilihat tidak dibaca dari database.
4. **Akses melekat pada pekerjaan.** Saat proyek selesai, alasan aksesnya hilang.

Data yang dilindungi, dari yang paling sensitif: token integrasi, keuangan proyek dan penghasilan, omzet dan identitas klien, kontak konsultan dan member, data operasional, data publik.

## 2. Login Google

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Worker
  participant G as Google
  participant D as D1
  B->>W: GET /auth/google/start?door=member atau internal
  W-->>B: cookie sementara (state, nonce, PKCE verifier, door), lalu redirect
  B->>G: login dan persetujuan
  G-->>B: redirect dengan code dan state
  B->>W: GET /auth/google/callback
  W->>W: cocokkan state
  W->>G: tukar code dengan PKCE verifier dan client secret
  G-->>W: ID token
  W->>W: periksa signature, iss, aud, exp, nonce, email_verified
  W->>D: cari users lewat google_sub, lalu email
  alt cocok, aktif, dan pintu benar
    W->>D: buat sesi
    W-->>B: cookie sesi dan redirect
  else
    W-->>B: halaman penjelasan tanpa sesi
  end
```

- **Scope login** hanya `openid email profile`. Scope Drive, Gmail, dan Calendar tidak pernah diminta dari pengguna.
- **Account linking.** Login pertama mencocokkan email, lalu menyimpan `google_sub`, **hanya bila Google menjamin pemilik emailnya**: `@gmail.com`, atau akun Google Workspace (`hd` terisi). `email_verified` saja tidak cukup, karena pemilik email pihak ketiga bisa sudah berganti ([panduan Google](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)). Yang lain dijawab sama dengan email tidak terdaftar; alasannya hanya ada di Riwayat Aktivitas. Tautan dipasang dengan syarat di database, jadi login bersamaan tidak bisa menimpanya. Setelah itu `google_sub` yang dipakai. Bila email cocok tetapi `google_sub` berbeda, login ditolak dan harus diperiksa Super Admin.
- **Tabrakan identitas (AUTH-02, 28 Desember 2026).** Bila ID Google cocok dengan akun A sedangkan emailnya milik akun B, login ditolak di pintu mana pun, sebelum keadaan akunnya diperiksa. Tidak ada sesi, bukti pendaftaran, penautan, atau perubahan akun. Syarat yang sama diperiksa lagi oleh database saat sesi dibuat, jadi akun yang dibuat atau ditautkan di tengah login tetap tertangkap. **Jawaban ke browser sama dengan akun tak dikenal** di pintu itu, termasuk status, tujuan, alasan, dan cookie, jadi tabrakannya tidak terbaca dari luar. Boleh tidaknya mendaftar ditentukan `mayRegister`, terpisah dari alasan yang ditampilkan. Alasan sebenarnya hanya di audit: kedua akun dicatat di Riwayat Aktivitas dengan alasan `identitas-bertabrakan`, tanpa email atau ID Google. Penyelesaiannya oleh Super Admin; aplikasi tidak menggabungkan atau memindahkan akun.
- **Dua pintu.** Pintu disimpan di cookie sementara, bukan dipercaya dari URL callback. `users.realm` harus cocok dengan pintunya.
- **Pendaftaran member.** Pengguna login Google dahulu, lalu mengisi form dengan email yang terkunci. Ini mencegah orang mendaftarkan email milik orang lain.
- **Redirect setelah login** hanya ke path internal yang ada di daftar izin.
- Cookie sementara berlaku 10 menit dan hanya bisa dipakai sekali. Namanya memakai awalan `__Host-`, sehingga subdomain lain tidak bisa menimpanya; tanda tangan tambahan tidak diperlukan.
- **Yang sudah dibuat** baru pintu internal. Pintu member dibuat bersama pendaftaran member.
- **Login lokal.** Di komputer pengembangan tersedia akun contoh. Route-nya menjawab 404 bila `APP_ENV` bukan `local` atau alamatnya bukan localhost.
- **Super Admin pertama** dibuat lewat SQL; lihat [DEPLOYMENT_STRATEGY](../04-infrastructure/DEPLOYMENT_STRATEGY.md) bagian 8.

## 3. Sesi

| Hal | Rancangan |
|---|---|
| Token | 256 bit acak; D1 hanya menyimpan hash SHA-256 |
| Cookie | `__Host-cic_session`; `HttpOnly; Secure; SameSite=Lax; Path=/` |
| Masa berlaku | Internal 12 jam tidak aktif dan 7 hari maksimum; member 24 jam dan 7 hari (Q-11, diputuskan 27 Desember 2026, belum ada di kode) |
| Perpanjangan | `last_seen_at` diperbarui paling sering tiap 15 menit agar hemat penulisan |
| Keluar semua perangkat | Mengisi `revoked_at` untuk semua sesi pengguna |
| Pencabutan paksa | Semua sesi dicabut saat akun dinonaktifkan. Perubahan peran berlaku pada request berikutnya, karena izin dibaca dari database di setiap request |

`SameSite=Lax` dipakai karena `Strict` membuat pengguna yang membuka link dari email terlihat belum login.

### Mengapa bukan KV

Dokumentasi Cloudflare menyatakan perubahan KV bisa butuh 60 detik atau lebih sampai terlihat di lokasi lain, termasuk hasil "kunci tidak ada". Akibatnya, sesi yang dicabut atau izin yang dikurangi bisa tetap berlaku sebentar. Untuk data klien dan keuangan, jeda itu tidak bisa diterima. D1 dibaca dari satu database utama, sehingga pencabutan langsung berlaku. Read replication D1 tidak dipakai untuk pemeriksaan sesi dan izin.

## 4. Otorisasi

Izin diputuskan dalam empat lapis, dan semuanya harus lolos:

1. **Permission sistem:** peran punya `clients.read` dengan scope `all`, `province`, `assigned`, atau `own`.
2. **Resource:** baris ini masuk scope itu? Misalnya proyek yang diikuti atau klien yang didelegasikan.
3. **Keadaan:** proyek masih aktif, akun aktif, delegasi berlaku?
4. **Field:** kolom mana yang boleh dibaca atau diubah?

```mermaid
flowchart LR
  A["Request"] --> B{"Sesi sah?"}
  B -- tidak --> X["401"]
  B -- ya --> C{"Punya permission?"}
  C -- tidak --> Y["403"]
  C -- ya --> D{"Resource dalam scope?"}
  D -- tidak --> Z["404"]
  D -- ya --> E{"Keadaan mengizinkan?"}
  E -- tidak --> W["403 atau 409"]
  E -- ya --> F["Baca kolom yang diizinkan"]
```

Resource di luar scope dijawab **404**, agar orang tidak bisa menebak data mana yang ada. Daftar lengkap ada di [AUTHORIZATION_MATRIX](AUTHORIZATION_MATRIX.md).

### Peran hanya diubah lewat Identity

Disetujui pemilik proyek 28 Desember 2026. Peran operasional hanya diubah lewat menu Pengguna, yang memakai penyimpanan Identity. Di sana peran, pencabutan delegasi data klien, dan catatan audit tersimpan bersama atau batal bersama. **SQL langsung untuk perubahan peran rutin tidak didukung.** Satu-satunya pengecualian adalah pembuatan Super Admin pertama, yang hanya menambah akun baru.

**Risiko yang tersisa: database tidak mencegah jalan pintas ini.** Orang yang memegang izin tulis D1 bisa menghapus baris `user_roles` langsung. Akibatnya:

- Akses data klien tertutup selama peran Konsultan hilang, tetapi delegasinya **tidak** tercabut. Bila barisnya dikembalikan, delegasi lama hidup lagi tanpa persetujuan baru.
- Tidak ada catatan di Riwayat Aktivitas.

Pengendalinya adalah prosedur, bukan database: izin tulis D1 hanya boleh dipegang pemilik akun Cloudflare dan workflow rilis, dan perbaikan darurat mengikuti [PRODUCTION_RUNBOOK bagian 12](../04-infrastructure/PRODUCTION_RUNBOOK.md#12-perbaikan-darurat-yang-menyentuh-peran). `role-removal.test.ts` hanya menjaga kode aplikasi. Tidak ada trigger tambahan, karena database tidak bisa membedakan peran yang dicabut dari peran yang ditulis ulang.

## 5. Ancaman dan kontrol

| Ancaman | Kontrol |
|---|---|
| IDOR | Setiap query resource menyertakan aktor; test negatif wajib per endpoint |
| SQL injection | Prepared statement dan Drizzle; nama kolom sort hanya dari daftar izin; tidak ada penyusunan SQL dari input |
| XSS | React melakukan escape; `dangerouslySetInnerHTML` dilarang lint; Markdown dirender tanpa HTML; CSP tanpa `unsafe-inline` untuk script |
| CSRF | SameSite=Lax, pemeriksaan header `Origin` pada semua metode tulis, dan hanya menerima JSON (kecuali endpoint unggah) |
| CORS | Tidak ada header CORS; hanya same-origin |
| Clickjacking | `frame-ancestors 'none'` |
| Pencurian sesi | HttpOnly, hash di database, daftar perangkat, HSTS |
| Penyalahgunaan endpoint publik | Turnstile, rate limit, dan token idempotensi |
| Enumerasi email | Pesan penolakan hanya muncul setelah login Google berhasil, jadi hanya pemilik email yang melihatnya |
| Formula injection di ekspor | Awalan apostrof di awal sel dan sesudah titik koma, tab, atau baris baru di dalam sel, sehingga aman juga di Excel berpemisah titik koma |
| Data bocor lewat cache | API privat memakai `Cache-Control: no-store`; Cache API hanya untuk endpoint publik |
| Data pribadi tertinggal di memori browser | Lihat "Data pribadi di browser" di bawah |
| Pilihan tersembunyi ikut terkirim | Akun yang akan ditautkan dilepas saat pencarian, cara pembuatan, atau versinya berubah, dan namanya tampil di dekat tombol Simpan. Server tetap memeriksa versi akun |

**Data pribadi di browser.** Berlaku untuk query TanStack yang berisi data pribadi, termasuk klien, konsultan, pengguna, riwayat aktivitas, dan perangkat:

- Kunci cache memuat ID pengguna dan izinnya, `staleTime` dan `gcTime` 0, serta `meta: { sensitive: true }`. Data diperiksa ulang setiap dibuka dan saat jendela kembali difokus (`/me` sendiri paling cepat 60 detik sesudah pemeriksaan terakhir), dan tidak disimpan setelah ditutup. Tidak ada polling.
- Saat `/me` menunjukkan pengguna atau izin lain, atau sesi berakhir, semua query `sensitive` dibuang dan permintaan yang berjalan dibatalkan (`apps/web/src/app/query-client.ts`).
- Jawaban 401, 403, atau 404 menghapus data lama dari cache dan memuat ulang `/me`. Kegagalan lain menyembunyikan data lama, karena hak aksesnya tidak bisa dipastikan.
- Daftar akun yang bisa ditautkan hanya tampil dari jawaban terakhir yang berhasil. Bila pemuatan ulang gagal, daftar dan pilihannya dilepas; setelah akses pulih, akun dipilih lagi dari jawaban baru. Hasil pencarian sebelumnya tidak dipertahankan selagi memuat.
- Formulir konsultan terikat pada pengguna dan izinnya (`useAuthorizationKey`). Bila salah satunya berganti, walau izinnya sama persis, atau pengguna keluar, seluruh isian dan akun terpilih dibuang, dan jawaban yang terlambat diabaikan.
- **Perlindungan ini milik semua modul,** di `apps/web/src/session/private-data.ts` dan `apps/api/src/platform/http/same-actor.ts`. Fitur baru yang memuat data pribadi memakainya, bukan membuat sendiri.
- Akun bisa berganti di tab lain tanpa diketahui tab ini. Karena itu setiap pembacaan (sejak TD-26) dan penulisan menyebut pengguna yang membuka layarnya di header `X-Expected-Actor`. Server membandingkannya dengan aktor dari request yang sama sebelum membaca atau menyimpan, dan menolak dengan 409 `ACTOR_MISMATCH` bila berbeda. Tanpa header juga ditolak. Tidak ada jeda antara pemeriksaan dan penyimpanan. Header ini bukan pengganti login atau izin.
- Saat server menolak penulisan konsultan dengan 409 `ACTOR_MISMATCH`, aplikasi membuang isian, pilihan akun, konfirmasi, dan cache privat sebelum memuat ulang `/me`. Konteks lama tetap tidak berlaku walau pengguna semula kembali. Respons yang terlambat diabaikan, penulisan tidak diulang otomatis, dan formulir hanya dibuka lagi lewat tindakan pengguna setelah sesi segar tersedia. `STALE_VERSION` tetap memakai pemulihan versi biasa. Konflik biasa (`CONFLICT`) tidak membuang apa pun.
- **Penulisan terikat sejak tombol ditekan:** pengguna, izin, isian, dan tujuannya dibawa bersama penulisan itu dan tidak pernah diganti, juga bila tertahan karena offline. Bila tab ini tahu akunnya sudah berganti atau sesinya berakhir sebelum terkirim, penulisannya dibatalkan. Server tidak bisa membedakan kasus itu, karena penanda dan sesinya akan sama-sama milik akun baru.
- **Batas satu akun:** saat akun berganti, `AccountBoundary` membuang seluruh isi dashboard, termasuk header, lalu membuatnya ulang dari halaman utama menu itu. Dialog, pilihan, isian, pencarian, dan hasil penulisan akun lama tidak tersisa, dan alasannya ditampilkan. Perpindahan halaman yang dimulai akun lama dan selesai belakangan ikut dibuang.
- **Tombol Kembali dan Maju:** pemilik setiap alamat dicatat di router saat alamatnya masuk ke riwayat (`app/history-owners.ts`), juga alamat yang tidak sempat digambar karena langsung disusul alamat lain. Alamat akun lama di tab itu berakhir di halaman utama menunya, dan isinya dibaca ulang sebagai akun yang sekarang masuk. Halaman yang dipulihkan browser dari ingatannya dimuat ulang. **Batas yang diterima pemilik proyek (24 Desember 2026):** riwayat browser sendiri tidak dihapus. Alamat akun lama tetap terlihat di daftar riwayat, dan sesudah halaman dimuat ulang penuh (misalnya keluar lalu masuk), alamat itu bisa dibuka lagi dengan hak akses akun baru.
- **Alamat tidak boleh memuat data klien yang peka:** nama, telepon, email, keuangan, catatan, dan pencarian teks bebas tentang klien (P4-05). Pencarian konsultan dan pengguna sudah telanjur di alamat; sisa risikonya dicatat di TD-13.
- Pemberitahuan singkat (toast) terikat pada akun yang memulainya, jadi jawaban yang terlambat tidak diumumkan ke akun lain. Kunci pengguna menjadi kosong begitu `/me` menjawab 401.
- **Penjagaan otomatis:** `access.integration.test.ts` memanggil setiap route, baca maupun tulis, tanpa penanda dan dengan penanda yang salah, dengan D1 yang gagal bila disentuh. Test gagal bila ada yang tetap berjalan atau sempat membaca, kecuali [daftar tertutup](#pengecualian-isolasi-akun). `app.all` baru juga ditolak karena lolos dari pemeriksaan per metode. Di web, `architecture.test.ts` memeriksa teks kode: `useMutation`, `useNavigate`, `apiGet`, `apiSearch`, `apiSend`, dan `apiDelete` hanya dipakai lewat pintu yang mengenal akun. Itu mencegah lupa, bukan bukti keamanan; yang benar-benar menolak adalah server.
- Batasnya: panel yang sedang terbuka tetap menampilkan data sampai ada permintaan berikutnya (fokus jendela, muat ulang, atau tindakan lain). Sejak T5 `/me` mengirim cakupan izin, jadi perubahan cakupan ikut membuang data lama.
- **Tab versi lama:** aplikasi sekarang selalu menyebut pembukanya, jadi GET tanpa penanda datang dari tab yang dibuka sebelum pembaruan. Server menjawab 409 `CONFLICT` dengan pesan untuk memuat ulang halaman, tanpa data. Kodenya sengaja bukan `ACTOR_MISMATCH`: terbukti di test, versi lama menjawab kode itu dengan memuat ulang identitas tanpa henti. Halaman tidak dimuat ulang otomatis.

<a id="pengecualian-isolasi-akun"></a>**Pengecualian isolasi akun.** Hanya ini, dan setiap tambahan menunggu persetujuan pemilik proyek:

| Route | Alasan |
|---|---|
| `GET /me` | Dipakai untuk mengetahui siapa yang masuk, jadi belum ada yang bisa disebut. Isinya hanya identitas dan izin pemilik sesi itu |
| `GET /regions/provinces`, `GET /regions/cities` | Data wilayah resmi, sama untuk semua pengguna, tanpa data pribadi atau izin |
| `GET /health`, `GET /auth/*`, `POST /auth/local`, `POST /auth/logout` | Publik: dipakai sebelum masuk, atau saat mengakhiri sesi |
| `GET /public/registration`, `POST /public/members` | Belum memiliki sesi. Isian privat hanya ada setelah bukti Google singkat diperiksa. Formulir terikat ke bukti cookie melalui `X-Registration-Context`. Konteks tidak dapat menggantikan cookie. Penulisan memakai bukti sekali pakai, batas percobaan, dan Turnstile; kedua respons tidak dapat di-cache |
| `GET /public/landing/consultants` | Direktori landing, sama untuk semua orang. Semua konsultan yang tidak diarsipkan dan tidak disembunyikan, tanpa persetujuan per orang (Q-04, 31 Desember 2026). Kolomnya daftar tertutup: nama, domisili, expertise, dan bidang industri. Kosong tanpa membaca database selama `PUBLIC_DIRECTORY` bukan `open`; di production masih tertutup. Dibatasi 60 permintaan per menit per jaringan. Browser tidak menyimpannya; simpanan di server terikat versi data, supaya yang diarsipkan langsung hilang |
| `GET /public/landing/services` | Layanan di halaman depan, sama untuk semua orang. Hanya kunci, nama, keterangan, dan ikon dari layanan aktif yang ditandai tampil; tanpa data pribadi. Dibatasi 60 permintaan per menit per jaringan, dihitung terpisah dari direktori. Tidak disimpan, supaya yang dimatikan langsung hilang |
| Data bocor lewat log | Log aplikasi hanya memuat kunci yang ditentukan di `platform/logging/logger.ts`: tanpa body, query string, pesan atau stack error, email, nomor WA, atau token. Cloudflare menghapus query string dari catatan pemanggilan (`observability.redact_query_string`) |

**Ukuran permintaan.** Isi JSON dibatasi 192 KB (tepat sebesar itu masih diterima) di `validate("json")`, jadi berlaku untuk semua endpoint tulis tanpa dipasang satu per satu. Login, izin, dan pengirim diperiksa lebih dulu. Byte yang benar-benar datang dihitung, pembacaan berhenti begitu lewat, dan jawabannya 413. `request-size.integration.test.ts` memeriksanya untuk setiap endpoint tulis yang terdaftar.

**Rate limiting.** Binding Rate Limiting Workers menghitung per lokasi Cloudflare dan hasilnya perkiraan. Itu cukup untuk menahan penyalahgunaan, tetapi bukan batas keras. Ketersediaannya pada Free Plan **unverified**; halaman resminya tidak menyebut plan. Cadangannya adalah satu aturan rate limiting di tingkat domain atau penghitung di D1. Kunci yang dipakai adalah ID pengguna; IP hanya untuk endpoint publik, dan untuk IPv6 hanya blok /64-nya. Dipakai pertama kali di direktori konsultan (LP-06); alamatnya tidak disimpan atau dicatat.

**Turnstile** dipasang di pendaftaran member dan formulir publik. Token diverifikasi di server. Plan gratisnya mencakup 20 widget tanpa batas challenge.

## 6. File

| Tahap | Kontrol |
|---|---|
| Sebelum unggah | Izin diperiksa; ukuran dan tipe dibatasi per tujuan: foto profil 2 MB (usulan), logo 2 MB, foto notulensi 5 MB, hasil kerja 25 MB (usulan) |
| Saat unggah | Gambar kecil lewat Worker dan diperiksa magic bytes-nya; file besar langsung ke sesi unggah Drive |
| Setelah unggah | Server membaca ulang metadata dari Drive sebelum status menjadi `ready` |
| Unduh | Lewat endpoint yang memeriksa izin; `Content-Disposition: attachment` dan `nosniff` |
| Dilarang | SVG, HTML, dan file yang bisa dijalankan. Tidak ada link "siapa saja yang punya link" |

Pemindaian malware tidak tersedia dalam rancangan ini. Google Drive memindai file saat diunduh lewat antarmukanya; untuk unduhan lewat API, perilakunya **unverified**.

## 7. Izin Google Drive

- Bawaan: konsultan **tidak** mendapat akses Drive langsung. File dibuka dan diunggah lewat dashboard, sehingga pencabutan langsung berlaku.
- Spesifikasi meminta akses subfolder untuk konsultan. Rancangan mendukungnya per proyek bila tim perlu menyunting bersama (Q-21). Setiap izin dicatat di `drive_permissions`.
- Saat proyek ditutup atau anggota keluar, izin masuk status `pending_revoke` dalam batch yang sama, lalu dicabut lewat outbox.
- Pencocokan harian membandingkan izin di Drive dengan `drive_permissions` dan melaporkan perbedaannya.
- Batasan yang harus diterima: file yang sudah diunduh tidak bisa ditarik kembali.

## 8. Secret

| Secret | Tempat |
|---|---|
| Google OAuth client secret, kunci service account, kredensial Zoom, kunci Turnstile, kunci enkripsi token | Workers Secrets, berbeda per lingkungan |
| Lokal | `.dev.vars`, masuk `.gitignore`, hanya kredensial uji |
| CI | Secret GitHub per environment; token Cloudflare dengan izin minimum |

Kunci diganti setiap 12 bulan, atau segera setelah ada orang yang keluar atau dugaan bocor. Access token layanan disimpan terenkripsi AES-GCM di `integration_tokens`.

## 9. Data keuangan

- Nominal disimpan di tabel terpisah, sehingga query proyek biasa tidak bisa ikut membacanya.
- Pengusul pembagian tidak boleh menyetujui usulannya sendiri, kecuali hanya ada satu orang berwenang dan pengecualian itu tercatat.
- Pembayaran tidak dihapus, hanya dibatalkan dengan alasan.
- Aplikasi mencatat pembayaran dan **tidak** memproses transfer atau kartu.

## 10. Audit

Dicatat: login berhasil dan gagal, perubahan peran, pembukaan data klien oleh konsultan, delegasi dan pencabutan, impor dan ekspor, perubahan tahap, keputusan QA, semua perubahan keuangan, serta perubahan setelan. Yang disimpan adalah nama kolom yang berubah. Nilai lama dan baru hanya disimpan untuk kolom yang tidak sensitif dan untuk nominal keuangan. Tidak ada endpoint untuk mengubah atau menghapus audit.

**Ekspor konsultan.** Setiap ekspor tercatat sebelum datanya dikirim, dan catatan itu hanya berlaku untuk pengguna, sesi, filter, urutan, dan hak kontak yang sama selama 15 menit. Setiap posisi halaman ditandatangani server dengan rahasia yang berbeda untuk setiap ekspor; rahasia itu tidak pernah keluar dari server, dan token sesi tidak pernah disimpan. Filter hanya dicatat bila nilainya ada di data acuan. Isi pencarian tidak dicatat. Arti setiap catatan ada di [CONSULTANT_MODULE_DESIGN](../01-architecture/CONSULTANT_MODULE_DESIGN.md) bagian 11.

## 11. UU PDP (UU 27/2022)

Bagian ini adalah pemetaan teknis, **bukan nasihat hukum**. Pasal 4, 20, 21, 22, dan 34 diperiksa pada teks undang-undang. Pasal 46 (pemberitahuan kegagalan), 56 (transfer ke luar negeri), dan 57 (sanksi) belum berhasil kami buka, jadi isinya **unverified**.

| Ketentuan | Penerapan |
|---|---|
| Data keuangan pribadi termasuk data spesifik (Pasal 4) | Omzet usaha perorangan dan penghasilan konsultan diperlakukan sebagai data sensitif |
| Dasar pemrosesan dan persetujuan eksplisit (Pasal 20) | `consent_records` per tujuan |
| Informasi sebelum persetujuan (Pasal 21) | Teks kebijakan berversi: tujuan, jenis data, retensi, hak subjek |
| Persetujuan tertulis atau terekam, tujuan lain dipisahkan (Pasal 22) | Kotak persetujuan terpisah untuk layanan, profil publik, dan pemasaran; tidak dicentang dari awal |
| Penilaian dampak untuk pemrosesan berisiko tinggi (Pasal 34) | Dikerjakan sebelum go-live karena ada data spesifik |
| Pemberitahuan kegagalan (Pasal 46, unverified) | Prosedur insiden dengan target pemberitahuan 3 x 24 jam |
| Penyimpanan di luar Indonesia (Pasal 56, unverified) | D1 tidak menyediakan jurisdiction Indonesia; perlu pendapat hukum dan pencantuman di kebijakan privasi |

## 12. Header keamanan

Ditetapkan di `_headers` untuk file statis dan di middleware untuk API: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`. File `_headers` tidak berlaku untuk response dari Worker, jadi keduanya harus diatur.

**Mesin pencari.** Development, dan production **selama rilis terbatas**, mengirim `X-Robots-Tag: noindex` di semua jawaban: file statis lewat aturan `_headers` yang terikat pada alamatnya, API lewat middleware di semua lingkungan. Pengaturannya `indexed` di `scripts/deploy-config.mjs`; test menolak `_headers` yang berbeda. `robots.txt` tidak memblokir apa pun, karena halaman yang diblokir tidak pernah dibaca tanda noindex-nya. **Ini bukan pembatas akses:** siapa pun yang tahu alamatnya tetap bisa membuka halaman publik, dan data tetap dilindungi login dan izin.

## 13. Gerbang keamanan

Setiap fase baru selesai bila test hak akses negatifnya ada dan lulus. Sebelum data nyata masuk, checklist Phase R di [IMPLEMENTATION_ROADMAP](../06-planning/IMPLEMENTATION_ROADMAP.md) harus terpenuhi.
