# Authorization Matrix

**Status:** proposed · **Tanggal:** 22 Desember 2026

**Kode:** P = lihat, tambah, ubah, arsipkan · L = lihat · T = terbatas pada miliknya atau yang ditugaskan · A = menyetujui · – = tidak ada akses.
**Penanda:** tanpa tanda berarti sesuai bab 2.2. `*` = usulan kami karena spesifikasi belum mengaturnya. `!` = usulan yang **berbeda** dari spesifikasi dan butuh keputusan; nilai spesifikasi tetap berlaku sampai disetujui.

**Yang sudah ada di kode:** `users.manage` dan `master-data.manage`, keduanya hanya untuk Super Admin. Izin lain ditambahkan bersama fiturnya.

**Izin konsultan (disetujui pemilik proyek 23 Desember 2026, di kode sejak migration 0006; dipakai endpoint sejak T2):** `consultants.read` (Super Admin, Manajemen, Operasional, QA, Marketing: all; Konsultan: own), `consultants.manage` (Super Admin, Operasional: all; Konsultan: own), `consultants.export` (Super Admin, Manajemen, Operasional). Member tidak punya akses. Kontak dan catatan internal lintas profil hanya untuk Super Admin, Manajemen, dan Operasional (Q-34); ditegakkan lewat izin kolom `consultants.private.read` (disetujui, scope all, hanya Super Admin, Manajemen, Operasional), yang tidak pernah diturunkan dari izin kelola atau ekspor. Konsultan melihat kontaknya sendiri tanpa izin ini dan tidak pernah melihat catatan internal; catatan internal tidak ikut ekspor CSV. Izin per kolom ada di [CONSULTANT_MODULE_DESIGN](../01-architecture/CONSULTANT_MODULE_DESIGN.md) bagian 10; `consultants.read` saja tidak membuka kontak dan catatan internal.

**Keputusan T2 (disetujui pemilik proyek 23 Desember 2026), ditegakkan di server:**

| Tindakan | Izin yang wajib |
|---|---|
| Membuat konsultan dengan akun baru | `consultants.manage` scope all **dan** `consultants.private.read` scope all, karena isinya memuat kontak |
| Mengubah WA, link rapat, catatan, atau pilihan landing (T4) | `consultants.manage` scope all **dan** `consultants.private.read` scope all; kolom lain cukup `consultants.manage` scope all |
| Mengarsipkan dan memulihkan (T4) | `consultants.manage` scope all |
| Pilihan formulir (`GET /consultants/form-options`) | `consultants.manage` scope all; hanya pilihan aktif empat kelompok yang dipakai formulir |
| Pilihan filter daftar (`GET /consultants/filter-options`) | `consultants.read` scope all; hanya `id`, kelompok, dan nama dari asal kelas dan expertise yang aktif |

**Keputusan T3 (pemilik proyek, 23 Desember 2026):** `/me` boleh mengirim cakupan setiap izin milik pengguna itu sendiri, dikerjakan di T5. **Sudah dibuat di T5:** `/me` mengirim `scopes`, menu Konsultan hanya untuk cakupan `all`, dan menu Profil hanya untuk `consultants.manage` cakupan `own`. Server tetap memeriksa semuanya sendiri.

**Peran gabungan (disetujui pemilik proyek 23 Desember 2026):** orang yang berperan pengelola sekaligus Konsultan mendapat Database Konsultan **dan** Profil Saya. Otorisasi tetap memakai cakupan terluas; `/me` juga mengirim `ownPermissions`, izin yang diberikan salah satu perannya dengan cakupan `own`, hanya untuk menampilkan menu.

| Akun | Database Konsultan | Profil Saya |
|---|---|---|
| Konsultan | – | ya |
| Pengelola (Super Admin, Operasional) | ya | – |
| Pengelola sekaligus Konsultan | ya, sesuai peran pengelolanya | ya |
| QA, Marketing, atau Manajemen sekaligus Konsultan | lihat saja | ya |
| Member | – | – |

**Profil sendiri (T5):** pemilik ditentukan dari sesi, tidak pernah dari input. Konsultan mengubah panggilan, domisili, aktivitas, WA, link rapat, dan ketersediaannya; tidak pernah menerima catatan internal. Cakupan `all` tidak membuka profil orang lain lewat alamat ini.

**Publikasi di landing page (Q-04, diputuskan 31 Desember 2026):** semua konsultan yang tidak diarsipkan tampil otomatis, hanya nama, keahlian, kota/kabupaten, dan provinsi. Aturan dan gerbang daruratnya di [CONSULTANT_MODULE_DESIGN bagian 10A](../01-architecture/CONSULTANT_MODULE_DESIGN.md#10a-publikasi-di-landing-page). Sebelum tanggal itu publikasinya nonaktif dan mensyaratkan persetujuan.

**Route yang cukup login (tanpa izin khusus).** Daftarnya dijaga `ANY_SIGNED_IN` di `apps/api/test/access.integration.test.ts`; setiap tambahan butuh persetujuan pemilik proyek.

| Route | Alasan | Disetujui |
|---|---|---|
| `GET /api/v1/me`, `DELETE /api/v1/me/sessions`, `DELETE /api/v1/me/sessions/{id}` | Data dan sesi milik sendiri | Phase 2 |
| `GET /api/v1/regions/provinces`, `GET /api/v1/regions/cities` | Data acuan wilayah resmi untuk isian semua peran | Pemilik proyek, 23 Desember 2026 (C1, PR #23) |

Syarat persetujuan data wilayah: tanpa login tetap ditolak (401); kedua endpoint hanya membaca; jawabannya hanya kode dan nama wilayah, tanpa data bisnis atau data pribadi; definisi peran dan izin tidak berubah. Perubahan yang melanggar salah satu syarat ini butuh persetujuan baru.

**Klien, CRM, dan member (24 Desember 2026):** pemilik proyek memutuskan hak paling kecil: QA tanpa kontak pemilik dan data keuangan, Marketing tanpa omzet dan modal serta tanpa arsip, pemulihan, dan ekspor, dan konsultan tanpa akses sampai modul delegasi ada. Matriks lengkapnya **disetujui sementara** di [PHASE_4_PLAN](../06-planning/PHASE_4_PLAN.md) bagian 2B. Bila berbeda dengan tabel di bawah, yang lebih ketat yang berlaku.

**Ringkasan Beranda (P4-15, 27 Desember 2026):** `GET /dashboard/summary` tanpa izin baru. Bagian klien membutuhkan `clients.read`, follow up ditambah `clients.notes.read`, dan konsultan `consultants.read`, semuanya cakupan `all`. Route-nya terbuka bila punya `clients.read` **atau** `consultants.read` dengan cakupan `all`, jadi bagian konsultan bisa berdiri sendiri. Yang tidak dimiliki tidak dibaca dan tidak ada di jawaban. Konsultan dan Member ditolak 403. Pengguna yang membuka layarnya harus sama dengan yang masuk (`sameActor`).

**Proyek (P6-01, 27 Desember 2026):** `projects.read` untuk Super Admin, Manajemen, Operasional, dan Marketing (all), serta QA dan Konsultan (assigned). `projects.manage` dan `clients.delegate` hanya Super Admin dan Operasional (Q-49). Menjadi anggota atau ketua tidak memberi hak mengelola maupun melihat data klien. Rinciannya di [SPRINT_MEMBER_PROJECT bagian 5](../06-planning/SPRINT_MEMBER_PROJECT.md).

**Lead Consultant (29 Desember 2026):** disetujui sebagai peran baru, tanpa menggantikan peran mana pun. Izinnya **belum disepakati** (Q-60), jadi belum ada di tabel di bawah dan tidak boleh diberi akses data.

## 1. System-level permissions

| Permission | Super Admin | Manajemen | Operasional | QA | Marketing | Konsultan | Member |
|---|---|---|---|---|---|---|---|
| Kelola pengguna dan peran | P | – | – | – | – | – | – |
| Kelola master data, program, shift, setelan | P | – | – | – | – | – | – |
| Lihat seluruh audit log (`audit-logs.read`, di kode sejak migration 0005; disetujui hanya Super Admin pada MVP) | L | – | – | – | – | – | – |
| Ekspor data konsultan | ya | ya | ya | – | – | – | – |
| Ekspor data klien | ya | ya* | ya | – | –* | – | – |
| Kelola landing page | P | P* | P* | – | P* | – | – |
| Kirim pengumuman | P* | P* | P* | – | – | – | – |

## 2. Module-level permissions

| Modul | Super Admin | Manajemen | Operasional | QA | Marketing | Koord. Wilayah (ditunda) | Konsultan | Member |
|---|---|---|---|---|---|---|---|---|
| Dashboard Pusat | P | P | P | L | L | – | – | – |
| Dashboard Konsultan | L | L | L | – | – | T | T | – |
| Database Konsultan | P | L | P | L | L | T | T (profil sendiri) | – |
| Database Member | P* | L* | P* | – | P* | – | – | T (profil sendiri) |
| Data Klien | P | P | P | L | P | T | T (delegasi) | T (usahanya) |
| CRM dan follow up | P* | P* | P* | –* | P* | – | – | – |
| Delegasi klien | P* | P* | P* | – | – | – | – | – |
| Pengajuan konsultasi | P* | L* | P* | – | P* | – | – | T |
| Progres Verifikasi | P | L | P | P (QA) | L | T | T (tugasnya) | T (tahap saja) |
| Persetujuan QA | –* | –* | –* | A | – | – | – | – |
| Ruang Proyek | P | P | P | T | L | T | T (diikuti) | T (progres saja) |
| Keuangan proyek | P* | P, A* | L* | –* | –* | – | T (bagiannya) | T (terminnya) |
| Jadwal dan rapat | P | L | P | L | P | T | T | T (yang mengundangnya) |
| Notulensi | P | P | P | L* | L* | – | T (proyeknya) | – |
| Dokumen dan template | P* | L* | P* | P* (standar QA) | L* | – | L* | – |
| Panduan imbalan | P | P | L | L | L | L | L | – |
| Formulir proyek | P | L | P | – | P | – | T* | T* (mengisi) |
| Laporan | L* | L* | L* | L* (QA) | L* (CRM) | – | – | – |
| Pengaturan | P | – | – | – | – | – | – | – |
| To-do pribadi | T | T | T | T | T | T | T | – |

**Pemisahan tugas:** orang yang mengerjakan submission tidak boleh memeriksanya sendiri, walaupun punya peran QA*.

## 3. Project-level permissions

Anggota proyek harus aktif dan proyek belum ditutup, kecuali untuk membaca arsip.

| Tindakan | Ketua | PIC Pusat | Konsultan anggota | QA proyek | Tim Pusat bukan anggota | Bukan anggota |
|---|---|---|---|---|---|---|
| Membuka Ruang Proyek | ya | ya | ya | ya | sesuai matriks modul | – |
| Mengubah data proyek | – | ya | – | – | Super Admin, Manajemen, Operasional | – |
| Menambah atau mengeluarkan anggota | – | ya | – | – | Super Admin, Manajemen, Operasional | – |
| Mengganti ketua | – | ya* | – | – | Super Admin, Manajemen, Operasional | – |
| Membuat dan membagi tugas | ya | ya | –* | – | Operasional | – |
| Mengubah status tugas | semua | semua | tugasnya sendiri | – | Operasional | – |
| Mengirim hasil | ya | – | bila anggota penugasan | – | – | – |
| Menyetujui hasil sebelum QA | ya | – | – | – | – | – |
| Memutuskan QA | – | – | – | ya | peran QA | – |
| Membuat rapat | ya | ya | – | – | Operasional, Marketing (konsultasi) | – |
| Menulis notulensi | ya | ya | bila ketua rapat atau notulen | – | ya | – |
| Membagikan hasil ke klien | – | ya | – | – | Operasional | – |
| Menutup proyek | – | ya* | – | – | Super Admin, Manajemen, Operasional | – |

Setelah proyek ditutup, anggota tetap bisa membaca arsip pekerjaannya, tetapi data klien yang didelegasikan tertutup*. Spesifikasi meminta proyek "tetap bisa dibaca" sekaligus "akses berakhir otomatis"; pembagian ini memenuhi keduanya.

## 4. Resource ownership

| Resource | Pemilik | Aturan |
|---|---|---|
| Profil konsultan | Konsultan | Bisa mengubah panggilan, WA, domisili, aktivitas, foto, ketersediaan, link rapat*. Email, kode, angkatan hanya Tim Pusat |
| Profil member | Member | Bisa mengubah semua kecuali email |
| Pengajuan | Member | Lihat miliknya; bisa membatalkan sebelum dijadwalkan* |
| Klien | Lembaga | Member melihat lewat portal; konsultan lewat delegasi |
| To-do pribadi, notifikasi, filter | Pengguna | Tidak bisa dilihat siapa pun, termasuk Super Admin |
| Ketersediaan shift | Konsultan | Operasional bisa melihat; mengubah hanya pemilik* |
| Komentar | Penulis | Penulis dan PIC bisa menghapus* |

## 5. Field-level permissions

### Data klien

| Kelompok | Kolom | Super Admin, Manajemen, Operasional | QA | Marketing | Konsultan | Member pemilik |
|---|---|---|---|---|---|---|
| Ringkasan penugasan | nama usaha, bidang usaha | ya | ya | ya | bila ditugaskan | ya |
| identity | nama owner, WA, email, jabatan | ya | – | ya | bila dicentang | ya |
| business | profil usaha dan lokasi | ya | ya | ya | bila dicentang | ya |
| operations | SDM dan operasional | ya | ya | – | bila dicentang | ya |
| performance | model bisnis, omzet, modal | ya | – | – | bila dicentang | ya |
| system | kelayakan, sumber, PIC, alasan tidak lanjut | ya | L | ya | – | – |
| Catatan follow up | semua | ya | – | ya | – | – |

### Keuangan

| Data | Super Admin, Manajemen | Operasional | QA, Marketing | Ketua proyek | Anggota | Klien |
|---|---|---|---|---|---|---|
| Nilai kontrak | ya | L | L, usulan –! | L | – | L (miliknya) |
| Termin | P | L | – | L | – | L (miliknya) |
| Biaya proyek | P | L | – | L | – | – |
| Porsi lembaga | P | L | – | L | – | – |
| Penghasilan semua anggota | P | L | – | L | – | – |
| Penghasilan sendiri | ya | ya | ya | ya | L | – |

### Data lain

| Data | Yang boleh melihat |
|---|---|
| Catatan internal konsultan | Tim Pusat saja; konsultan yang bersangkutan tidak melihatnya |
| WA dan email konsultan | Tim Pusat, dan anggota proyek yang sama* |
| Link dan kode sandi rapat | Peserta yang diundang dan pengelola rapat |
| Catatan QA | Tim Pusat, ketua, dan anggota penugasan |
| Profil publik konsultan | Nama, kota, provinsi, foto, expertise; hanya bila menyetujui |

## 6. Jaminan wajib

Tiga jaminan ini diminta langsung di prompt dan selalu diuji di CI:

1. Konsultan tidak bisa membaca seluruh database klien. Endpoint daftar klien mengembalikan 403 untuk konsultan; klien yang didelegasikan muncul lewat proyeknya.
2. Anggota proyek tidak bisa melihat penghasilan anggota lain. Query penghasilan anggota selalu dibatasi `project_members.user_id`.
3. Member hanya melihat usahanya sendiri dan hasil dengan `published_at` terisi dan `withdrawn_at` kosong.

## 7. Konflik yang perlu dikonfirmasi

| Hal | Pertanyaan |
|---|---|
| QA dan Marketing melihat omzet, kontak, dan nilai kontrak | Q-03 |
| Arti persetujuan akhir Manajemen | Q-02 |
| Pemegang keuangan selama Tim Keuangan belum ada | Q-01 |
| Marketing boleh menghapus dan mengekspor data klien | Q-22 |
| Koordinator Wilayah | Q-23 |
| Semua sel bertanda `*` | Disetujui bersama dokumen ini |
