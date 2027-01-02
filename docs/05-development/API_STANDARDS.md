# API Standards

**Status:** proposed · **Tanggal:** 22 Desember 2026

## 1. Konvensi

- Awalan `/api/v1`; publik memakai `/api/v1/public`; login memakai `/auth`.
- Resource memakai kata benda jamak dan kebab-case. Tindakan yang bukan CRUD memakai sub-resource, misalnya `POST /assignments/{id}/transitions`.
- `GET` tidak pernah mengubah data. `PATCH` untuk perubahan sebagian. `DELETE` berarti mengarsipkan, mencabut, atau membatalkan.
- Proyek diakses lewat kode (`/projects/CIC-PRJ-2026-0001`); resource lain lewat ID.
- JSON memakai camelCase. Waktu berupa ISO 8601 UTC. Tanggal berupa `YYYY-MM-DD`. Uang berupa integer dengan akhiran `Idr`.

## 2. Bentuk response

```json
{ "data": [], "meta": { "page": 1, "pageSize": 25, "total": 132 } }
```

```json
{
  "error": {
    "code": "SLOT_ALREADY_BOOKED",
    "message": "Konsultan sudah punya jadwal pada jam itu. Pilih shift lain.",
    "fields": { "startsAt": "Bentrok dengan jadwal lain" },
    "requestId": "0193f0c2"
  }
}
```

## 3. Status HTTP

| Kode | Arti |
|---|---|
| 200, 201, 204 | Berhasil, dibuat, berhasil tanpa isi |
| 400 | Input tidak valid |
| 401, 403, 404 | Belum login, tidak punya izin, tidak ada atau di luar scope |
| 409 | Konflik versi, slot, atau data ganda, atau akun yang masuk berganti (`ACTOR_MISMATCH`). GET tanpa `X-Expected-Actor`: `CONFLICT`, halaman perlu dimuat ulang |
| 413 | Isi permintaan terlalu besar |
| 422 | Ditolak aturan bisnis |
| 429 | Terlalu sering |
| 500, 502 | Kesalahan server, layanan luar gagal |

## 4. Daftar data

Parameter seragam: `page`, `pageSize` (10, 25, 50), `q`, `sort=name:asc`, dan filter per kolom. Beberapa nilai ditulis berulang: `province=35&province=33`. Parameter yang tidak dikenal ditolak 400. Riwayat dan notifikasi memakai `cursor` dan `limit`.

## 5. Penulisan yang aman

- Header `Idempotency-Key` wajib untuk pengajuan, proyek, submission, pembayaran, dan jawaban formulir. Kunci berlaku per pengguna.
- `version` wajib dikirim saat mengubah data yang disunting bersama. Versi lama dijawab 409 dengan kode `STALE_VERSION`.
- Header `Origin` harus sama dengan domain aplikasi.

## 6. Endpoint utama

| Modul | Endpoint |
|---|---|
| Auth | `GET /auth/options`, `GET /auth/google/start`, `GET /auth/google/callback`, `POST /auth/logout`, `POST /auth/local` (hanya di komputer pengembangan) |
| Saya | `GET /me`, `GET /me/sessions`, `DELETE /me/sessions/{id}`, `DELETE /me/sessions` (keluar dari semua perangkat), `GET, POST, PATCH /me/todos`, `GET /me/earnings`, `GET, PATCH /me/consultant-profile`, `PUT /me/consultant-profile/availability` (bagian 11) |
| Publik | `GET /public/landing`, `GET /public/landing/consultants`, `POST /public/members`, `GET, POST /public/forms/{token}` |
| Konsultan | `POST /consultants`, `POST /consultants/link`, `GET /consultants/linkable-users?q=`, `GET /consultants/form-options`, `GET /consultants`, `GET /consultants/filter-options`, `GET /consultants/{id}` (bagian 11); `PATCH /consultants/{id}`, `POST /consultants/{id}/archive`, `POST /consultants/{id}/restore`, `POST /consultants/export`, `POST /consultants/import` |
| Member | `POST /members/search`, `GET /members/filter-options`, `POST /members/{id}/disable`, `POST /members/{id}/enable`, `GET, PATCH /portal/profile`, `GET, POST /portal/requests` (bagian 17) |
| Klien | `POST /clients`, `POST /clients/search`, `GET, PATCH /clients/{id}`, `POST /clients/{id}/archive`, `POST /clients/{id}/restore`, `POST /clients/{id}/stage`, `GET, POST /clients/{id}/followups`, `POST /clients/{id}/followups/{followUpId}/complete`, `GET, POST /clients/{id}/delegations`, `DELETE /delegations/{id}` |
| Proyek | `GET, POST /projects`, `GET /projects/form-options`, `GET /projects/member-options`, `GET, PATCH /projects/{id}`, `POST /projects/{id}/status`, `POST /projects/{id}/members`, `POST /projects/{id}/members/{memberId}/remove`, `POST /projects/{id}/lead`, `PUT /projects/{id}/members/{memberId}/delegation`, `GET /projects/{id}/client` (bagian 16). Rencana: tugas |
| Penugasan | `GET, POST /assignments`, `GET /assignments/{id}`, `POST /assignments/{id}/transitions`, `POST /assignments/{id}/submissions`, `POST /submissions/{id}/lead-approval`, `POST /submissions/{id}/review` |
| Hasil | `POST /clients/{id}/results`, `DELETE /results/{id}` |
| Jadwal | `GET, PUT /availability`, `GET, POST /meetings`, `GET, PATCH /meetings/{id}`, `POST /meetings/{id}/cancel`, `GET, PUT /meetings/{id}/minutes` |
| Keuangan | `GET /projects/{code}/finance`, `PUT /projects/{code}/contract`, `POST /projects/{code}/installments`, `POST /projects/{code}/compensation-plans`, `POST /compensation-plans/{id}/decision`, `POST /payouts`, `POST /payouts/{id}/void` |
| Dokumen | `GET, POST /documents`, `POST /documents/{id}/versions`, `POST /files`, `GET /files/{id}/content` |
| Portal | `GET, POST /portal/requests`, `GET /portal/results`, `GET /portal/engagement` |
| Riwayat aktivitas | `GET /admin/audit-logs` (`audit-logs.read`; filter `action`, `actor`, `from`, `to` tanggal WIB; halaman `before`/`after` berupa posisi, tanpa total; hanya baca) |
| Wilayah | `GET /regions/provinces`, `GET /regions/cities?province=` (butuh login, tanpa izin khusus) |
| Notifikasi | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/read` |
| Admin | `/admin/users`, `/admin/roles`, `/admin/programs`, `/admin/options`, `POST /admin/options/{id}/move`, `/admin/shifts`, `/admin/landing`, `/admin/integrations`, `/admin/audit-logs` |

Endpoint tanpa awalan khusus berada di bawah `/api/v1`, kecuali `/auth`.

## 7. Caching

API privat selalu `Cache-Control: no-store`. Hanya `/public/landing` yang boleh di-cache; `/public/landing/consultants` tidak di browser, dan di server hanya selama versi datanya sama, supaya konsultan yang diarsipkan langsung hilang. Keduanya memakai DTO khusus yang tidak pernah berisi email atau nomor WA.

## 8. Perubahan versi

Menambah field boleh dilakukan di `v1`. Menghapus atau mengubah arti field dilakukan bertahap: tambah field baru, pindahkan frontend, lalu hapus field lama di rilis berikutnya.

## 9. Mengubah urutan pilihan

`POST /api/v1/admin/options/{id}/move` memerlukan `master-data.manage`. Contoh isi permintaan
`{"direction":"up","version":3,"neighbor":{"id":"o1","version":2}}`.

Arah `up` atau `down` memindahkan satu posisi dalam kelompok yang sama, termasuk pilihan
nonaktif. Antarmuka mengirim `neighbor` bila terlihat di halaman yang sama. Di batas
halaman, server menentukan tetangga langsung dari urutan lengkap. Kosongkan pencarian
dan pilih Semua status untuk menggunakan tombol urutan.

Respons 200 berisi `data` pilihan yang dipindahkan. Versi kedua pilihan bertambah
dan satu catatan audit dibuat. Muat ulang daftar setelah perubahan. Input salah
menghasilkan 400, ID tidak ditemukan 404, batas urutan atau data usang 409.

## 10. Perangkat masuk

Kedua endpoint memerlukan sesi sah tanpa izin peran tambahan. Akun ditentukan dari
sesi peminta. Respons memakai `Cache-Control: no-store`.

- `GET /api/v1/me/sessions?page=1&pageSize=10` mengikuti format daftar standar.
  Sesi ini muncul pertama. Setiap baris berisi `id`, `current`, `browser`, `os`,
  `createdAt` dan `lastSeenAt`. Waktu dalam milidetik epoch. Aktivitas mengikuti
  interval pencatatan sesi yang sudah ada (15 menit), tanpa polling.
- `DELETE /api/v1/me/sessions/{id}` mengakhiri satu sesi lain (204). ID salah,
  milik pengguna lain, kedaluwarsa atau sudah dicabut menghasilkan 404.
  Mencabut sesi peminta menghasilkan 409. Gunakan `POST /auth/logout` untuk sesi ini.
  `DELETE /api/v1/me/sessions` mengakhiri semua sesi, termasuk sesi peminta, dan mencatat
  `session.all-revoked` dalam batch yang sama.
- Gunakan ID dari daftar pada sesi peminta yang sama. ID memuat penunjuk baris dan
  tanda tangan HMAC yang terikat pada kedua sesi. ID tidak berlaku sebagai kredensial.
  Muat ulang daftar bila sesi atau penunjuk berubah. Server memeriksa kepemilikan,
  masa berlaku absolut, batas tidak aktif dan pencabutan saat membaca dan menulis.
- Nama browser dan sistem operasi berasal dari User-Agent dan dapat dipalsukan.
  Saat login, hanya nama yang dikenali disimpan dalam kolom `user_agent`.
  Nilai yang tidak diketahui dikirim sebagai `null`. Jangan gunakan informasi ini
  untuk otorisasi. Alamat IP, User-Agent mentah, token dan hash token tidak dikirim.
- Daftar memakai satu batch D1 untuk halaman dan jumlah baris. Pencabutan memakai
  satu pencarian dan satu batch untuk perubahan bersyarat, pemeriksaan jumlah baris
  dan audit `session.revoked` pada akun peminta. Pemeriksaan autentikasi tetap berlaku.

## 11. Konsultan (T2 sampai T5)

| Endpoint | Izin (semuanya scope `all`) | Jawaban |
|---|---|---|
| `GET /api/v1/consultants` | `consultants.read` | Halaman daftar tanpa kontak dan catatan, untuk semua peran. Parameter: `page`, `pageSize`, `q`, `province`, `classOrigin`, `expertise`, `availability`, `status`, `sort` |
| `GET /api/v1/consultants/filter-options` | `consultants.read` | Asal kelas dan expertise yang aktif, untuk filter daftar |
| `POST /api/v1/consultants` | `consultants.manage` dan `consultants.private.read` | 201 `{ id, code }`. Akun baru selalu nonaktif |
| `POST /api/v1/consultants/link` | `consultants.manage`; link rapat, catatan, dan pilihan landing juga butuh `consultants.private.read` | 201 `{ id, code }` |
| `GET /api/v1/consultants/linkable-users?q=` | `consultants.manage` | Paling banyak 20 akun internal tanpa profil. `email` hanya dikirim dan dicari untuk pemegang `consultants.private.read` |
| `GET /api/v1/consultants/form-options` | `consultants.manage` | Pilihan aktif empat kelompok yang dipakai formulir: `id`, `set`, `label` |
| `GET /api/v1/consultants/{id}` | `consultants.read` | Rincian. Kolom pribadi hanya ada untuk pemegang `consultants.private.read` |

- **Semua pembacaan dan penulisan setelah login, di semua modul,** wajib membawa header `X-Expected-Actor` berisi ID pengguna yang membuka layarnya. Berbeda: 409 `ACTOR_MISMATCH`, tanpa membaca atau menyimpan apa pun. Tidak ada: 409 `CONFLICT` untuk GET, dan `ACTOR_MISMATCH` untuk lainnya. Diperiksa sesudah 401 dan 403, sebelum 400. [Pengecualiannya](../03-security/SECURITY_ARCHITECTURE.md#pengecualian-isolasi-akun) hanya `/me`, data wilayah, dan route publik.
- `PATCH /consultants/{id}`: `consultants.manage`, dengan `version` dan hanya kolom yang diubah. WA, link rapat, catatan, dan pilihan landing juga butuh `consultants.private.read`. Email, kode, dan akun tidak bisa diubah. Pilihan nonaktif yang sudah dipakai boleh tetap; yang baru harus aktif.
- `POST /consultants/{id}/archive` dan `/restore`: `consultants.manage`, dengan `version`. Akun masuk tidak disentuh.
- Ketiganya menjawab `{ id, version }`. Versi usang 409 `STALE_VERSION`; mengubah atau mengarsipkan profil terarsip, dan memulihkan profil aktif, 422.
- Email atau WA yang sudah dipakai: 400 di isiannya, tanpa menyebut pemiliknya. Tidak ada yang tersimpan dan nomor kode tidak terpakai.
- Penautan: `userVersion` usang 409 `STALE_VERSION`; akun sudah punya profil 422; akun member dan akun yang tidak ada sama-sama 404.
- **Profil sendiri (T5)**, tanpa ID di alamat; pemiliknya selalu pengguna dari sesi:
  - `GET /api/v1/me/consultant-profile` (`consultants.read`): profil dengan kontak sendiri, atau `data: null` bila belum ada. Tidak pernah memuat catatan internal atau pilihan landing.
  - `PATCH /api/v1/me/consultant-profile` (`consultants.manage`): hanya `nickname`, `cityCode`, `currentActivity`, `phoneE164`, dan `personalMeetingUrl`, dengan `version`. Kolom lain 400.
  - `PUT /api/v1/me/consultant-profile/availability` (`consultants.manage`): `{ version, isAvailable }`.
  - Keduanya wajib membawa `X-Expected-Actor`. Tanpa profil 404, versi usang 409, profil terarsip 422.
- `GET /api/v1/me` mengirim `scopes`, cakupan terluas setiap izin pengguna itu sendiri, dan `ownPermissions`, izin yang juga diberikan dengan cakupan `own`. `roles` berisi nama peran menurut abjad. Ketiganya hanya untuk tampilan.
- Scope `own` (Konsultan): rincian dijawab 404; membuat, menautkan, dan daftar akun dijawab 403. Profil sendiri lewat alamat di atas.

## 12. Klien (P4-04 sampai P4-06)

| Endpoint | Izin (scope `all`) | Jawaban |
|---|---|---|
| `POST /api/v1/clients` | `clients.manage`, ditambah izin melihat dan mengubah kelompok data setiap isian yang dikirim | 201 `created`, atau 200 `existing` atau `same-phone` |
| `GET /api/v1/clients/form-options` | `clients.manage`, `clients.read`, dan `clients.identity.read`, sama dengan syarat membuat klien | Pilihan aktif hanya untuk isian yang boleh diisi pengguna itu, sumber, dan nama Tim Pusat yang aktif |
| `POST /api/v1/clients/search` | `clients.read` | Halaman daftar, ditambah `stageCounts`. `ownerName` hanya ada untuk pemegang `clients.identity.read` |
| `GET /api/v1/clients/filter-options` | `clients.read` | Tahap, bidang, dan sumber yang aktif, serta nama yang sekarang menjadi PIC |
| `GET /api/v1/clients/{id}` | `clients.read` | `{ id, version, groups }`. Kelompok yang tidak boleh dilihat **tidak ada**, bukan kosong |
| `PATCH /api/v1/clients/{id}` | Sama dengan `POST /clients`, menurut isian yang dikirim | `{ status: "updated", version }` atau `{ status: "same-phone", matches }` |
| `POST /api/v1/clients/{id}/archive` dan `/restore` | `clients.archive` dan `clients.read` | `{ version }` |

- `POST` wajib membawa `X-Expected-Actor` dan `requestId` (UUID, dibuat sekali per formulir). Kiriman ulang dari pengguna yang sama menjawab `{ status: "existing", id, code }` dan tidak mengubah apa pun, walau isinya berbeda.
- Nomor WA yang sudah dipakai klien lain: `{ status: "same-phone", matches }` berisi kode, nama usaha, dan penanda arsip, paling banyak lima. **Belum ada yang tersimpan.** Kirim lagi dengan `confirmSamePhone: true` untuk tetap menyimpan.
- Menyebut kolom di luar haknya, juga bila isinya `null`: 403. Kolom yang tidak dikenal, termasuk pembuat, kode, dan tahap: 400.
- Pilihan harus aktif dan dari kelompok yang benar; PIC harus akun Tim Pusat yang aktif. Keduanya diperiksa lagi di dalam batch penyimpanan.
- Nomor, klien, riwayat pertama, dan audit `client.created` tersimpan dalam satu batch. Audit hanya memuat nama kolom yang diisi. Membuka rincian tidak dicatat (Q-38).
- `POST /clients/search` hanya membaca. Dipakai POST supaya `q` tidak ada di alamat; tetap wajib membawa `X-Expected-Actor`. Isi: `page`, `pageSize`, `q`, `stage`, `status`, `qualification`, `sector`, `source`, `province`, `pic`, `archive` (`active`, `archived`), dan `sort` (`createdAt:desc`, `createdAt:asc`, `name:asc`, `name:desc`, `stage:asc`). Kolom atau urutan lain, misalnya kontak dan keuangan: 400.
- `q` dicari di nama usaha dan kode; nama pemilik dan WA hanya untuk pemegang `clients.identity.read` dengan scope `all`. `meta.total` dan `stageCounts` dihitung dari pencarian yang sama. `stageCounts` mengabaikan saringan `stage`.
- `PATCH` membawa `version` dan hanya isian yang diubah; `null` mengosongkan isian yang tidak wajib. Yang nilainya sama dengan sekarang tidak ditulis dan tidak dicatat. Versi usang: 409 `STALE_VERSION`, tanpa menyebut kolom mana yang berubah. Klien terarsip: 422.
- Pilihan, sumber, atau PIC lama yang sudah nonaktif boleh dipertahankan, tetapi tidak bisa dipilih lagi. Peringatan nomor WA hanya muncul bila nomornya diganti menjadi milik klien lain.
- Arsip dan pulihkan tidak mengubah tahap atau riwayat. Tidak ada penghapusan permanen, dan database menolaknya.
- Audit `client.updated` hanya memuat nama kolom; `client.archived` dan `client.restored` tanpa rincian.

## 13. Tahap klien dan papan CRM (P4-07 dan P4-08)

| Endpoint | Izin (scope `all`) | Jawaban |
|---|---|---|
| `GET /api/v1/clients/{id}/stages` | `clients.read` | `{ version, history, moves }`. `reason` hanya ada untuk pemegang `clients.notes.read` |
| `POST /api/v1/clients/{id}/stage` | `clients.read`, dan izin perpindahannya menurut tahap asal dan tujuan | `{ version }` |
| `GET /api/v1/crm/board` | `clients.read` | `{ columns, figures }`. Hanya klien yang tidak terarsip dan belum di tahap akhir |
| `GET /api/v1/crm/board/columns/{key}` | `clients.read` | Satu kolom, bentuknya sama dengan isi `columns` |
| `GET /api/v1/crm/settings` | `crm-stages.manage` | `{ columns, stages }` |
| `PATCH /api/v1/crm/stages/{key}` dan `/crm/columns/{key}` | `crm-stages.manage` | Pengaturan terbaru |
| `PUT /api/v1/crm/column-order` | `crm-stages.manage` | Pengaturan terbaru |

- `moves` berisi persis tujuan yang akan diterima dari pengguna itu. Tampilkan apa adanya; jangan menyalin aturannya ke layar.
- `POST .../stage` membawa `version`, `to` (kunci tahap), dan `reason` bila `needsReason`. Tahap asal, pelaku, dan waktu ditolak 400. Versi usang 409; aturan 2A, Akad, arsip, atau alasan yang kurang 422; izin yang kurang 403. Alasan yang dikirim walau tidak wajib ikut tersimpan, dan juga butuh `clients.notes.manage`.
- Versi, riwayat, dan audit `client.stage-changed` tersimpan dalam satu batch. Audit memuat kunci tahap asal dan tujuan, **tanpa alasan**. `crm_stage_id` dan `lost_reason` hanya diturunkan trigger dari riwayat.
- Pengaturan tidak bisa mengubah kunci, status, atau urutan tahap. Nama tidak boleh sama dengan tahap atau kolom lain; beda huruf besar, spasi, atau bentuk Unicode dianggap sama. Dua penyimpanan bersamaan hanya dibandingkan menurut huruf ASCII. Tahap akhir tidak punya kolom.
- Papan memuat `size` kartu terbaru per kolom (5 bawaan, 10, atau 20). `more=new:15,closing:10` menaikkan batas kolom tertentu, paling banyak 50, dan diabaikan bila lebih kecil daripada `size`; `total` adalah jumlah sebenarnya, dan `stages` merincinya per tahap. `/crm/board/columns/{key}?limit=15` membaca satu kolom **dari atas**, bukan menyambung, tanpa kolom lain dan angka utama.
- `keep` (paling banyak 20 ID) meminta klien tertentu tetap dikirim. Yang di luar batas ada di `kept` pada kolom tahapnya sekarang, tidak pernah juga di `cards`, dan sudah termasuk dalam `total`. Yang terarsip, sudah berakhir, atau tidak ada diabaikan tanpa pemberitahuan. `keep` tidak memberi hak apa pun.
- Kartu berisi kode, nama usaha, tahap, PIC, dan versi, **tanpa kontak** untuk peran mana pun. `next` adalah tujuan tombol Maju bagi pengguna itu, atau `null`; kirim ke `POST /clients/{id}/stage` bersama `version`-nya.
- `figures.agreement` dibaca dari riwayat tahap (PHASE_4_PLAN 2E): klien yang mundur atau tidak lanjut sesudah Akad tetap dihitung, yang terarsip tidak. `figures.newThisWeek` dihitung sejak Senin 00.00 WIB.

## 14. Follow up klien (P4-09)

| Endpoint | Izin (scope `all`) | Jawaban |
|---|---|---|
| `GET /api/v1/clients/{id}/followups` | `clients.read` dan `clients.notes.read` | `{ marker, today, active, history, form? }`. `form` hanya untuk yang boleh mengelola |
| `POST /api/v1/clients/{id}/followups` | Ditambah `clients.notes.manage` dan `clients.crm.manage` | 201 `{ id }` |
| `POST /api/v1/clients/{id}/followups/{followUpId}/complete` | Sama | `{ id }` yang diselesaikan |

- Menjadwalkan membawa `dueOn` (tanggal WIB, tidak sebelum hari ini) dan `picUserId` (Tim Pusat yang aktif). Sudah ada yang aktif: 409 `CONFLICT`. Klien yang selesai, tidak lanjut, atau terarsip: 422.
- Menyelesaikan membawa `channel`, `summary`, dan **tepat salah satu**: `next` (`dueOn`, `picUserId`, `action`) atau `noNextReason`. Semuanya satu batch. Yang sudah selesai atau dihentikan: 409 `STALE_VERSION`.
- `marker.status`: `never`, `scheduled`, `today`, `overdue`, atau `unscheduled`, dihitung server menurut tanggal WIB. `marker` null bila kliennya tidak sedang berjalan.
- Penanda yang sama ada di `followUp` pada kartu papan, satu kolom, dan daftar klien; dua angkanya di `figures.followUps`. **Tanpa `clients.notes.read` semuanya tidak dibaca dan tidak ada di jawaban**, bukan null.
- Audit `client.followup-created` dan `client.followup-completed` tidak memuat isinya. Siapa yang menyelesaikan hanya ada di audit.

## 15. Ringkasan Beranda (P4-15)

| Endpoint | Izin (scope `all`) | Jawaban |
|---|---|---|
| `GET /api/v1/dashboard/summary` | `clients.read` atau `consultants.read`, lalu setiap bagian menurut izinnya | `{ today, clients?, agenda?, consultants? }` |

- `clients`: `newThisWeek`, `agreement`, `stages` (semua tahap dengan `isOnBoard`), dan `followUps?`. Hitungannya memakai query papan CRM.
- `clients.followUps` hanya untuk yang punya `clients.notes.read`: `never` dan `overdue` untuk semua PIC, dan `mine` untuk pengguna yang masuk: jumlah `today` dan `overdue`, serta `next`, satu yang paling lama jatuh tempo atau null. PIC diambil dari sesi, tidak pernah dari input.
- `agenda` juga hanya untuk yang punya `clients.notes.read`: `overdue`, `today`, dan `upcoming` (sampai `until`, 10 hari ke depan, WIB), masing-masing `total` dan paling banyak 5, 10, dan 10 `items`. Setiap item punya `kind`; sekarang hanya `follow_up`, dari semua PIC. Sumber lain menambah jenisnya di `agendaItemSchema` bersama fitur dan izinnya sendiri.
- `consultants`: `total` dan `available`, tanpa profil terarsip, dan `expertise` dari konsultan yang bersedia: `assignments` (semua penetapan), `consultants` (orang yang punya sedikitnya satu), `top` (paling banyak 7, dengan `isActive`), dan `others`.
- Bagian yang tidak diizinkan **tidak ada**, bukan nol. Tanpa satu pun bagian: 403.

## 16. Proyek (P6-01)

Kontrak lengkapnya di [SPRINT_MEMBER_PROJECT bagian 4B](../06-planning/SPRINT_MEMBER_PROJECT.md).

- `GET /projects` dan `GET /projects/{id}` membutuhkan `projects.read`. Jawabannya membawa `scope`. Cakupan `assigned` hanya memuat proyek yang diikuti, tanpa klien, nama proyek, dan alasan status; di luar itu 404. `clientId` darinya 403, dan `q` hanya mencari kode.
- Semua penulisan dan pilihan formulir membutuhkan `projects.manage`, membawa `version` proyek, dan menjawab `{ version }` yang baru. Versi usang 409, proyek tertutup 422.
- `GET /projects/member-options` menerima `role`, `q`, `expertise` (ID pilihan), dan `province` (wilayah tugas, bukan domisili). Dua yang terakhir digabung dengan "dan", dan 400 untuk `role=qa`.
- `POST /projects` membawa `requestId`: 201 `created`, atau 200 `existing`. Jenis `engagement` 422 sampai P6-04.
- Klien dan calon yang tidak memenuhi syarat ditolak 400 di isiannya, dan diperiksa lagi di dalam batch penyimpanan.
- Ketua hanya bisa diganti: `/remove` untuk ketua dijawab 422.
- Audit `project.*` memuat ID, peran, status, dan nama kolom, tanpa nama proyek, klien, dan alasan.

- `PUT /projects/{id}/members/{memberId}/delegation` (P6-02) membutuhkan `clients.delegate`: `{ version, groups, reason }`. Isinya menggantikan seluruh akses orang itu; kosong berarti mencabut. Penerima QA, akun yang tidak sah, dan klien berhenti 422; isian yang tidak mengubah apa pun 400. `members[].delegation` di rincian hanya untuk pemegang izin itu.
- `GET /projects/{id}/client` (P6-03) membutuhkan `projects.read` dan delegasi milik orang itu: `{ groups }`, hanya kelompok yang didelegasikan. Selain itu 404. Pembukaannya dicatat sekali per hari per kelompok, di batch yang sama dengan pembacaannya.

## 17. Pengajuan konsultasi (2B)

Izin `portal.requests` cakupan `own`; pemiliknya selalu dari sesi. Bentuknya di `packages/contracts/src/consultation-requests.ts`.

- `GET /portal/requests`: layanan, `formVersion`, langkah (`step`), dan paling banyak 50 pengajuan miliknya, tanpa jawabannya. `formVersion` null berarti pengajuan tertutup, dan selalu begitu di production.
- `POST /portal/requests`: 201 `created`, atau 200 `existing` untuk `requestId` yang sama.
- 400 `VALIDATION_FAILED`: `fields` memakai kunci pertanyaan, atau `programKey`. Bentuk isian yang salah memakai `answers.<kunci>`.
- 409 `CONFLICT`: versi formulir berganti. 422 `BUSINESS_RULE`: pengajuan tertutup, profil dasar belum lengkap, atau tanpa persetujuan data yang berlaku.
- Pengajuan pertama membuat satu klien di Lead masuk dengan nama usaha, pemilik, WA, dan kota saja. Audit `consultation-request.created` hanya memuat layanannya.

**Daftar untuk Tim Pusat (bagian 2D yang tidak menunggu Q-63):** `POST /consultation-requests/search` membutuhkan `consultation-requests.read` **dan** `clients.read`, keduanya cakupan `all`. Izin pertama sementara hanya untuk Super Admin dan Operasional ([matriks](../03-security/AUTHORIZATION_MATRIX.md)).

- Badan: `{ page, pageSize, q, status, program, sort }`. `q` mencari nama usaha dan kode klien saja. Isian lain ditolak 400.
- Jawaban: layanan, status, waktu, serta kode, nama usaha, tahap, dan tanda arsip kliennya. Jawaban formulir, kontak, dan nama pemilik tidak dibaca dari database.
- Belum ada endpoint untuk membaca jawaban atau mengubah status (Q-63).

**Jadwal konsultan dan setelan penjadwalan (T2):** kontraknya di `scheduling-availability.ts` dan `scheduling-responses.ts`; daftar endpoint dan izinnya di [rancangan sprint bagian 7](../06-planning/SPRINT_MATCHING_SCHEDULING.md).

- `/me/availability`: pemiliknya selalu dari sesi. Tanpa profil yang aktif, dan untuk catatan milik orang lain, jawabannya 404. Tanggal diperiksa menurut WIB dan tidak boleh lampau.
- `GET /scheduling/settings` memuat setelan **dan** semua shift. Jam shift tidak bisa diubah.
- Jadwal mingguan, shift, dan lama tawaran memakai `version`; yang kalah cepat dijawab 409 `STALE_VERSION`.
- `HAS_BOOKED_SESSION` untuk cuti di atas sesi menyusul di T3, bersama tabel sesinya.
