# Rencana Phase 4 — Member, Klien, dan CRM

**Status:** P4-01, P4-02, dan P4-03 **selesai di lokal**. P4-04 digabung beserta perbaikan hasil tinjauannya, P4-05 digabung dengan tinjauan GO, P4-06 digabung dengan tinjauan GO, P4-07 digabung dengan tinjauan akhir GO, dan P4-08 digabung (PR #98 dan #100) dengan perbaikan terakhir di PR #101; verdict akhirnya **GO dengan catatan yang tidak menahan** (25 Desember 2026). Keputusan bisnis untuk P4-09 **lengkap** (24 Desember 2026). P4-10 ditunda. Pendaftaran member tidak bisa dibuka sebelum teks persetujuannya disahkan.

Merinci Phase 4 di [IMPLEMENTATION_ROADMAP](IMPLEMENTATION_ROADMAP.md) menjadi tugas kecil yang bisa ditinjau sendiri-sendiri. Cakupan, tabel, dan hak akses mengikuti dokumen yang sudah ada; yang baru di sini hanya pemecahan, urutan, dan keputusan yang diminta. **Belum ada kode yang ditulis.** P4-01 dimulai setelah dokumen ini digabung; P4-02 tidak dimulai otomatis.

## 1. Tujuan dan cakupan

Calon klien masuk, dikualifikasi, dan ditindaklanjuti sampai akad, dengan satu sumber data.

| Termasuk | Tidak termasuk (fasenya) |
|---|---|
| Data Klien dengan empat kelompok data (FR-CLI-01) | Delegasi klien ke konsultan (6) |
| Tahap, papan CRM, follow up, penanda terlambat (FR-CRM-01) | Pengingat otomatis dan email (5) |
| Pendaftaran member dan Database Member (FR-MEM-01, 02) | Logo usaha dan folder Drive (5) |
| Pengajuan konsultasi dari portal | Jadwal dan shift (8), hasil dan progres portal (9) |
| Kartu angka dasar di Beranda | Peta dan tren (11), formulir per sumber (FR-CLI-04, 11), Pendampingan Lanjutan rutin (FR-CRM-02, 11) |

**Acceptance criteria roadmap:** pengajuan pertama membuat satu klien; papan dan portal menunjukkan tahap yang sama; konsultan tidak bisa membuka daftar klien.

## 2. Keputusan pemilik proyek

Asal setiap ketentuan di Bagian 2 ditandai: **[S]** dari spesifikasi asli, **[K]** keputusan pemilik proyek yang lebih baru dan mengalahkan spesifikasi, **[U]** usulan sementara yang dipakai sampai diputuskan lain.

| # | Hal | Keputusan 24 Desember 2026 | Status |
|---|---|---|---|
| Q-05, Q-28, ADR-0008 | Tahap klien | Satu daftar terpusat yang bisa diatur. Klien selesai keluar dari papan aktif. Riwayat perpindahan selalu disimpan. Tahap akhir **bukan** arsip | Disetujui sementara (2A) |
| Q-06 | Kota klien | Lokasi usaha di Profil Usaha, memakai data provinsi dan kota yang ada | Disetujui |
| Q-03 | QA dan Marketing | Hak paling kecil. QA tanpa kontak pemilik; Marketing tanpa omzet dan modal. QA melihat data keuangan hanya bila dibutuhkan assessment. Ditegakkan di server | Disetujui; wujudnya di 2B |
| Hak akses | Matriks lengkap | Disajikan dulu sebelum disetujui. Konsultan tanpa akses sampai modul delegasi ada | Disetujui sementara (2B) |
| Q-22 | Marketing | Mengelola CRM dan follow up. **Tidak** mengarsipkan, memulihkan, atau mengekspor. Calon klien yang gagal memakai tahap, bukan arsip | Disetujui |
| Q-07 | Pengajuan konsultasi | Wajib akun member yang masuk. Tim Pusat tetap bisa memasukkan calon klien sendiri | Disetujui |
| Q-18 | Email konsultan dan member | Harus berbeda | **Sementara**, boleh ditinjau ulang |
| Q-37 | Layanan yang bisa diajukan | Konsultasi Awal, Initial Business Check, dan Pre-Assessment, disimpan sebagai data yang bisa diatur dan **terpisah dari tahap CRM** | Disetujui |
| Q-38 | Catatan pembukaan data | Pembukaan biasa tidak dicatat. Yang dicatat ada di 2C | Disetujui |
| Q-36 | Teks persetujuan UU PDP | Butuh persetujuan pemilik proyek. Rancangan boleh disiapkan nanti. Pendaftaran publik **tetap tertutup** | Terbuka |
| Q-14 | Isi 9 daftar pilihan profil klien | 8 daftar mengikuti spesifikasi; rentang omzet di 2E | Disetujui; rentang omzet sementara |
| – | Manajemen | Melihat dan mengekspor klien dan CRM. Tidak menambah, mengubah, mengarsipkan, atau memindahkan tahap. Persetujuan bisnis di fase berikutnya memakai izin tersendiri | Disetujui |
| – | Profil usaha | Dilengkapi bertahap (2E) | Disetujui |
| – | Isian wajib klien | Nama usaha, nama pemilik, dan WA (2E) | Disetujui |
| – | Konversi Lead ke Akad | Rumus di 2E. Bukan "Win Rate" | Disetujui |
| – | Impor dan ekspor klien | Ditunda sampai uji Excel, CPU Worker, dan kuota D1 konsultan lulus | Disetujui |

**Spesifikasi asli** disimpan di luar repository dan tidak disalin ke sini. Hasil perbandingannya ada di 2D.

Turnstile (penangkal robot, gratis) untuk P4-12 butuh dua kunci dari akun Cloudflare. Untuk uji lokal dipakai kunci uji resmi.

## 2A. Tahap klien — disetujui sementara

Daftar dari Q-05, tidak diubah:

| # | Kunci | Nama | Status klien | Kolom papan | Langkah di portal |
|---|---|---|---|---|---|
| 1 | `lead_in` | Lead masuk | Calon Klien | Klien Baru | Pengajuan |
| 2 | `qualification` | Kualifikasi | Calon Klien | Klien Baru | Pengajuan |
| 3 | `follow_up` | Follow up | Calon Klien | Follow Up | Follow up |
| 4 | `initial_consultation` | Konsultasi awal | Calon Klien | Konsultasi | Konsultasi awal |
| 5 | `assessment` | IBC / Pre-Assessment | Klien | Konsultasi | Assessment |
| 6 | `result_presentation` | Presentasi hasil | Klien | Presentasi | Presentasi hasil |
| 7 | `agreement` | Akad proyek | Klien | Closing / Akad | Akad |
| 8 | `engagement` | Pendampingan | Klien Aktif | Pendampingan | Pendampingan |
| 9 | `extended_engagement` | Pendampingan lanjutan | Klien Aktif | Pendampingan Lanjutan | Pendampingan lanjutan |
| 10 | `completed` | Selesai (tahap akhir) | Klien Selesai | tidak tampil | Selesai |
| 11 | `lost` | Tidak lanjut (tahap akhir) | Tidak Lanjut | tidak tampil | tidak ditampilkan |

**Aturan perpindahan [U], disetujui sementara:**

| Dari | Ke | Syarat |
|---|---|---|
| 1–7 | Satu tahap berikutnya | Tanpa alasan. Ini yang dilakukan tombol **Maju** |
| 1–5 | Melompat maju, paling jauh ke 7 | Alasan wajib. **Akad tidak bisa dilompati:** tahap 8 hanya dari 7, atau mundur dari 9 |
| 2–9 | Tahap mana pun sebelumnya | Alasan wajib |
| 8 | 9 | Tanpa alasan. Tahap 9 **pilihan**, bukan langkah wajib; hanya bisa dicapai dari 8 atau 10 |
| 8 atau 9 | 10 Selesai | Konfirmasi. Tidak bisa langsung dari 1–7 |
| 1–9 | 11 Tidak lanjut | Alasan wajib |
| 10 | 9 | Membuka kembali: izin `clients.reopen` dan alasan wajib |
| 11 | 1, 2, atau 3 | Membuka kembali: izin `clients.reopen` dan alasan wajib |
| Lainnya, termasuk 10 ke 11 dan sebaliknya | – | Ditolak |

- **Siapa:** Super Admin dan Operasional untuk semua perpindahan. Marketing hanya di antara tahap 1–7 dan dari sana ke 11. Setiap perpindahan yang berasal dari atau menuju tahap 8–10 butuh `clients.engagement.manage`, termasuk dari 7 ke 8 dan dari 9 ke 11.
- **Membuka kembali** klien Selesai atau Tidak Lanjut selalu butuh `clients.reopen`, yang tidak dimiliki Marketing. Karena itu Tidak Lanjut tidak bisa dipakai sebagai jalan memutar ke tahap lain.
- **Akad adalah syarat wajib [K]** sebelum tahap 8, 9, dan 10. Tidak bisa dilewati lewat loncatan, tarik-lepas, permintaan API langsung, atau membuka kembali. Klien yang dibuka kembali dari Tidak Lanjut masuk ke tahap 1–3 dan harus melewati Akad lagi; melanjutkan pendampingan yang pernah disepakati ditunda (Q-39).
- **Tidak lanjut** adalah akhir alternatif, bukan urutan ke-11 yang harus dilewati. Tersedia sebelum maupun sesudah Akad, sesuai izin pelakunya.
- Semua aturan diperiksa di server. Tombol, pemilih tahap, atau tarik-lepas di layar hanya memanggil endpoint yang sama, dan tidak punya jalan lain.
- **Kunci tahap tidak pernah berubah** dan terpisah dari namanya. Kode hanya memakai kunci; test memastikan mengganti nama tidak mengubah perilaku.
- **Riwayat** hanya bertambah: tahap asal, tujuan, pelaku, waktu, dan alasan. Tidak bisa diubah atau dihapus. Tahap dan riwayatnya disimpan dalam satu batch.
- **Tahap akhir bukan arsip.** Klien Selesai dan Tidak Lanjut tetap ada di daftar klien dan pencarian, hanya tidak di papan aktif. Arsip adalah tindakan terpisah untuk data salah atau ganda, dan tidak mengubah tahap. Klien terarsip harus dipulihkan dulu sebelum tahapnya bisa diubah.
- **Yang bisa diatur Super Admin:** nama tahap, nama dan urutan kolom papan, dan letak tahap di kolom. **Yang tetap di kode:** kunci, status klien, dan aturan perpindahan, karena portal dan modul proyek bergantung padanya. Menambah tahap baru butuh perubahan kode. Layar pengaturannya dikerjakan bersama P4-07.
- **Perpindahan otomatis** dari assessment (Phase 7) hanya boleh maju dan memakai aturan yang sama.

## 2B. Matriks izin — disetujui sementara

Yang tidak disebut berarti ditolak. Setiap peran mendapat izinnya sendiri; tidak ada peran yang mewarisi peran lain.

**Izin**

| Izin | Untuk | Super Admin | Manajemen | Operasional | QA | Marketing | Konsultan | Member |
|---|---|---|---|---|---|---|---|---|
| `clients.read` | Daftar, rincian, dan papan | ya | ya | ya | ya | ya | – | – |
| `clients.manage` | Menambah, dan mengubah ringkasan, identitas, profil usaha, dan data sistem | ya | – | ya | – | ya | – | – |
| `clients.staffing.read` | Melihat SDM | ya | ya | ya | ya | ya | – | – |
| `clients.staffing.manage` | Mengubah SDM | ya | – | ya | – | – | – | – |
| `clients.operations.read` | Melihat operasional | ya | ya | ya | ya | – | – | – |
| `clients.operations.manage` | Mengubah operasional | ya | – | ya | – | – | – | – |
| `clients.financial.read` | Melihat keuangan | ya | ya | ya | – | – | – | – |
| `clients.financial.manage` | Mengubah keuangan | ya | – | ya | – | – | – | – |
| `clients.archive` | Mengarsipkan dan memulihkan | ya | **–** | ya | – | – | – | – |
| `clients.export` | Mengekspor | ya | ya | ya | – | – | – | – |
| `clients.identity.read` | Kolom kontak pemilik | ya | ya | ya | – | ya | – | – |
| `clients.notes.read` | Melihat catatan bebas: alasan pindah tahap, alasan tidak lanjut, dan follow up | ya | ya | ya | **–** | ya | – | – |
| `clients.notes.manage` | Menulis catatan bebas, di dalam pekerjaan CRM yang memang boleh ia lakukan | ya | – | ya | **–** | ya | – | – |
| `clients.performance.read` | Melihat kinerja | ya | ya | ya | – | – | – | – |
| `clients.performance.manage` | Mengubah kinerja | ya | – | ya | – | – | – | – |
| `clients.crm.manage` | Tahap 1–7, ke tahap 11, dan follow up | ya | – | ya | – | ya | – | – |
| `clients.engagement.manage` | Tahap 8–10 | ya | – | ya | – | – | – | – |
| `clients.reopen` | Membuka kembali klien Selesai atau Tidak Lanjut | ya | – | ya | – | – | – | – |
| `crm-stages.manage` | Mengatur nama tahap dan kolom papan | ya | – | – | – | – | – | – |
| `members.read` | Database Member | ya | ya | ya | – | ya, kolom terbatas | – | – |
| `members.contact.read` | Email dan alamat member | ya | ya | ya | – | – | – | – |
| `members.manage` | Menonaktifkan dan mengaktifkan | ya | – | ya | – | – | – | – |
| `portal.profile` (`own`) | Melihat dan mengubah profilnya sendiri | – | – | – | – | – | – | ya |
| `portal.requests` (`own`) | Mengajukan, melihat, dan melihat tahap usahanya | – | – | – | – | – | – | ya |

**Kelompok data klien**

| Kelompok | Kolom | Super Admin, Operasional | Manajemen | QA | Marketing | Konsultan | Member |
|---|---|---|---|---|---|---|---|
| Ringkasan | Kode, nama usaha, bidang, tahap | lihat, ubah | lihat | lihat | lihat, ubah | – | usahanya |
| Identitas pemilik | Nama, WA, jabatan | lihat, ubah | lihat | – | lihat, ubah | – | usahanya |
| Profil usaha | Kepemilikan, bentuk, masa usaha, lokasi, karyawan, cabang | lihat, ubah | lihat | lihat | lihat, ubah | – | – |
| SDM | Skema imbalan, kejelasan tugas | lihat, ubah | lihat | lihat | lihat | – | – |
| Operasional | Pengelola harian | lihat, ubah | lihat | lihat | – | – | – |
| Keuangan | Rentang omzet, sumber modal | lihat, ubah | lihat | – | – | – | – |
| Kinerja | Model bisnis, fase usaha | lihat, ubah | lihat | – | – | – | – |
| Data sistem | Kelayakan, sumber, PIC, alasan tidak lanjut | lihat, ubah | lihat | lihat, tanpa alasan | lihat, ubah | – | – |
| Follow up | Kanal, hasil, tindak lanjut | lihat, ubah | lihat | – | lihat, ubah | – | – |
| Riwayat tahap | Tahap, pelaku, waktu, alasan | lihat | lihat | lihat, tanpa alasan | lihat | – | – |

**Empat kelompok yang dipisahkan [K]:** SDM, operasional, keuangan, dan kinerja punya izin lihat dan ubah masing-masing. Membuka satu kelompok untuk kebutuhan assessment nanti tidak ikut membuka yang lain. Spesifikasi asli menggabungkannya menjadi dua kelompok delegasi; di Phase 6, satu centang delegasi bisa memuat dua kelompok ini.

**Skema imbalan [K]:** Marketing dan QA hanya melihat jenisnya. Besaran, persentase bagi hasil, isi kontrak, dan data keuangan perorangan karyawan tidak termasuk kelompok ini dan tidak disimpan di Phase 4. **Marketing tidak punya akses ke kelompok operasional [K].**

**Aturan penegakan di server**

1. Kolom yang tidak diizinkan tidak di-`SELECT`, di semua endpoint: daftar, rincian, papan, pencarian, saringan, urutan, ekspor, angka gabungan, dan pesan kesalahan. Angka gabungan tidak boleh dipecah menurut kolom yang tidak boleh dilihat.
2. Orang tidak bisa mengisi kolom yang tidak boleh ia lihat. Isian itu ditolak, bukan diabaikan.
3. QA tidak bisa mencari, menyaring, atau mengurutkan menurut nama pemilik dan WA. QA dan Marketing tidak bisa melakukannya menurut kolom keuangan dan kinerja, dan Marketing juga tidak menurut operasional. Permintaan seperti itu ditolak, bukan dijawab tanpa saringan.
4. **QA dan data keuangan:** ditolak di seluruh Phase 4. Di Phase 7, QA hanya melihat kelompok yang dibutuhkan assessment itu, dari klien pada penugasan yang sedang ia periksa, bukan lewat daftar klien, dan pembukaannya dicatat.
5. **Konsultan:** 403 di semua endpoint klien, member, dan CRM. Tidak ada pengecualian sampai modul delegasi di Phase 6.
6. Member tidak pernah bisa memakai endpoint internal, dan sebaliknya.
7. Orang dengan beberapa peran mendapat gabungan izinnya, seperti sekarang.
8. Riwayat Aktivitas hanya mencatat nama kolom keuangan yang berubah, tanpa nilai lama atau baru, dan hanya bisa dibuka Super Admin.
9. **Catatan bebas [K]** (alasan tahap, alasan tidak lanjut, dan follow up) punya izin sendiri, terpisah dari kontak pemilik. Izin itu tidak memberi hak memindahkan tahap atau mengelola follow up, dan sebaliknya. Omzet, modal, kinerja, dan hasil assessment **tidak boleh** ditulis di sana: layarnya wajib mengingatkan (P4-07, P4-09), dan aplikasi tidak pernah menyalin kolom tersebut ke catatan. Server tidak bisa mengenali isi tulisan bebas, jadi ini tetap bergantung pada pengisinya. Catatan assessment (Phase 7) memakai izin lain.

Marketing melihat member untuk ditindaklanjuti: nama, WA, usaha, jenis bisnis, kota, dan status; tanpa email, kecamatan, dan alamat.

**Lebih ketat dari spesifikasi asli, atas keputusan pemilik proyek:** QA dan Marketing tidak lagi melihat semua data klien; Marketing tanpa arsip, pulihkan, ekspor, dan nonaktifkan member; Manajemen hanya melihat dan mengekspor; arsip hanya Super Admin dan Operasional.

## 2C. Catatan Riwayat Aktivitas

| Dicatat | Tidak dicatat |
|---|---|
| Menambah dan mengubah klien (nama kolom saja, tanpa nilainya) | Membuka daftar, rincian, dan papan |
| Setiap perpindahan tahap; alasannya hanya di riwayat klien | Mencari dan menyaring |
| Arsip dan pulihkan; ekspor; perubahan izin | |
| Follow up dibuat dan diselesaikan, tanpa isinya | |
| Member mendaftar, dinonaktifkan, dan diaktifkan | |

**Akses sensitif yang mungkin butuh catatan tambahan**, diputuskan pada fasenya: konsultan membuka klien lewat delegasi (Phase 6, wajib menurut SECURITY_ARCHITECTURE), QA membuka data kinerja untuk assessment (Phase 7), dan nilai kontrak (Phase 10). Untuk Phase 4 belum ada akses yang perlu ditambah, karena data sensitif hanya terbuka untuk tiga peran pengelola dan kontak untuk Marketing.

## 2D. Perbandingan dengan spesifikasi asli

Dibandingkan 24 Desember 2026. Teknologi di dalamnya sudah digantikan dan tidak diikuti. Keputusan yang lebih baru tetap berlaku.

**Yang belum ada di rencana dan sekarang ditambahkan**

| Kebutuhan | Tugas |
|---|---|
| Saringan klien: status, tahap, kelayakan, bidang usaha, sumber, provinsi, dan PIC, serta urutan | P4-05 |
| Angka utama CRM termasuk persentase sampai closing | P4-08 |
| Tampilan corong perjalanan klien | P4-15 |
| Follow up jatuh tempo tampil di Beranda PIC-nya. To-do menyusul di Phase 6 | P4-15 |
| Pesan yang mengarahkan ke pintu yang benar bila akun salah pintu | P4-11 |
| Batas jumlah pendaftaran, selain penangkal robot | P4-12 |
| Sakelar buka dan tutup pendaftaran member di dashboard | P4-12 |
| Status member: belum mengajukan, mengajukan, klien, nonaktif; pencarian usaha, kota, dan kecamatan | P4-13 |
| Data usaha dan domisili member terisi otomatis di pengajuan pertama | P4-14 |

**Yang berbeda, dan mana yang berlaku**

| Hal | Berlaku |
|---|---|
| Manajemen boleh mengubah semua data klien | **[K]** Hanya melihat dan mengekspor |
| Dokumen asli punya tiga daftar tahap yang tidak sama | Daftar 2A |
| Hak QA, Marketing, dan Manajemen lebih luas di dokumen asli | Matriks 2B |
| Formulir calon klien publik tanpa akun | Keputusan baru: wajib akun member. Tim Pusat memasukkan sisanya sendiri |
| Layanan yang bisa diajukan lebih banyak | **[K]** Tiga layanan. Pendampingan lanjutan tidak diajukan dari portal, karena hanya untuk klien yang sudah didampingi |
| Email pemilik tidak ada di data klien asli, tetapi ada di rancangan tabel | Tidak dibuat, supaya data yang dikumpulkan sesedikit mungkin |
| Hak "penuh" mencakup menghapus | Arsip, tanpa penghapusan permanen |

Email yang sama untuk konsultan dan member memang ditolak di dokumen asli, jadi Q-18 sejalan dengannya.

**Daftar pilihan (Q-14).** Nilai awal 8 dari 9 kelompok sudah ada di dokumen asli dan akan diisikan lewat migration. Rentang omzet ditetapkan pemilik proyek (2E).

**Fase berikutnya, tidak dikerjakan sekarang:** delegasi dan konsultan yang ditugaskan (6); folder Drive, logo, email konfirmasi, dan notifikasi (5); To-do (6); shift di pengajuan (8); hasil dan garis progres lengkap (9); tagihan (10); kolom tambahan, link sumber per orang atau acara, follow up rutin otomatis, dan peta (11).

**Yang masih terbuka**

| Hal | Menahan |
|---|---|
| Teks persetujuan UU PDP (Q-36) | Membuka pendaftaran member (P4-12), bukan membuatnya |
| Dua kunci Turnstile dari akun Cloudflare | Sama |
| Alamat email pengirim (Q-25) | Email konfirmasi (Phase 5) |
| Peninjauan ulang email terpisah untuk konsultan dan member (Q-18) | Tidak menahan |

Tidak ada pertentangan bisnis yang tersisa untuk P4-03 sampai P4-09.

## 2E. Ketentuan data klien

**Isian wajib saat menambah klien [K]:** nama usaha, nama pemilik, dan WA. Lainnya boleh kosong. Sistem mengisi sendiri kode klien, tahap Lead masuk, waktu dibuat, dan pembuatnya. Pembuat selalu diambil dari pengguna yang masuk di server; permintaan yang mencoba mengisinya ditolak.

**Dilengkapi bertahap [K]:**

| Siapa | Mengisi |
|---|---|
| Member | Data dasar dari pendaftaran dan kebutuhannya di pengajuan |
| Marketing | Identitas pemilik, profil usaha, kelayakan, sumber, dan PIC |
| Operasional | SDM, operasional, keuangan, dan kinerja |

Member belum bisa melengkapi profil usahanya sendiri dari portal; itu dipertimbangkan di Phase 9 **[U]**.

**WA [K]:** memakai pemeriksaan yang sama dengan konsultan. Nomor yang sama boleh dipakai beberapa usaha. Saat menyimpan, klien lain dengan nomor itu ditampilkan sebagai peringatan (kode dan nama usahanya), lalu pengguna memutuskan. Data tidak pernah digabung otomatis.

**Rentang omzet per bulan [K], sementara.** Pengelompokan internal, **bukan** penggolongan resmi UMKM. Pemilik proyek bisa mengubahnya. Batas bawah termasuk, batas atas tidak.

| Kode tetap | Label |
|---|---|
| `lt-5m` | Di bawah Rp5 juta |
| `5m-10m` | Rp5 juta sampai di bawah Rp10 juta |
| `10m-25m` | Rp10 juta sampai di bawah Rp25 juta |
| `25m-50m` | Rp25 juta sampai di bawah Rp50 juta |
| `50m-100m` | Rp50 juta sampai di bawah Rp100 juta |
| `100m-250m` | Rp100 juta sampai di bawah Rp250 juta |
| `250m-500m` | Rp250 juta sampai di bawah Rp500 juta |
| `500m-1b` | Rp500 juta sampai di bawah Rp1 miliar |
| `gte-1b` | Rp1 miliar atau lebih |
| `unknown` | Belum diketahui |
| `undisclosed` | Tidak ingin menyebutkan |

Mengubah batas sebuah rentang dilakukan dengan menonaktifkan yang lama dan menambah yang baru, bukan mengganti labelnya, supaya arti data lama tidak berubah **[U]**.

**Layanan [K]:** Konsultasi Awal, Initial Business Check, dan Pre-Assessment, di tabel `programs` dengan tanda bisa diajukan. Layanan menyatakan apa yang diminta; tahap CRM menyatakan sejauh mana prosesnya. Keduanya tidak saling menentukan.

**Konversi Lead ke Akad [K]:**

```text
klien tidak terarsip yang pernah mencapai tahap Akad
---------------------------------------------------- x 100%
semua klien tidak terarsip
```

- "Pernah mencapai" dibaca dari riwayat tahap, jadi klien yang mundur atau tidak lanjut sesudah akad tetap dihitung.
- Karena Akad tidak bisa dilompati, setiap klien di tahap 8 sampai 10 pasti punya riwayat Akad.
- Tanpa klien sama sekali, tampil "–", bukan 0%.
- **Phase 4 hanya memakai riwayat tahap yang sah.** Setiap klien yang dibuat di aplikasi punya riwayat sejak awal, jadi tidak ada penanganan khusus yang dibuat sekarang.
- **Bila kelak ada data lama yang diimpor [K]:** konversi yang terbukti dari riwayat dibedakan dari yang diperkirakan. Klien tanpa riwayat di tahap 7 sampai 10 hanya *diperkirakan* pernah mencapai Akad; di tahap lain statusnya *tidak diketahui*, bukan "tidak berhasil". Aturan hitungnya ditetapkan bersama P4-10.
- Tidak disebut Win Rate. Win Rate tidak dibuat tanpa persetujuan tersendiri.

## 3. Rancangan bersama

**Modul.** Semuanya di modul `clients` baru, kecuali login member dan `consent_records` (identity), layanan (`programs`, bentuk ringan), dan kartu Beranda (`reporting`, hanya baca). `clients` memakai `identity`, `master-data`, dan `programs` lewat `public.ts`. Konsultan tidak bergantung pada modul ini.

**Izin baru** dan pembagian kolomnya ada di Bagian 2B. Member memakai peran sistem tersendiri dengan cakupan `own`.

**Database.** Tabel mengikuti [DRAFT_SQL_SCHEMA](../02-database/DRAFT_SQL_SCHEMA.md) bagian 4, dalam lima migration yang hanya menambah:

| Migration | Isi | Tugas |
|---|---|---|
| `0007_clients.sql` | crm_stages dan isinya, intake_sources, clients, client_stage_history, client_followups, izin klien | P4-03 |
| `0008_client_notes_permissions.sql` | izin `clients.notes.read` dan `clients.notes.manage` | sesudah P4-03 |
| `0009_client_integrity.sql` | trigger tambahan untuk klien, riwayat, dan daftar tahap | sesudah P4-03 |
| `0010_client_followup_rules.sql` | alasan tanpa jadwal, waktu dihentikan, satu follow up aktif per klien, dan empat trigger | P4-09 |
| `0011_members.sql` | members, consent_records, peran dan izin member | P4-11, P4-12 |
| `0012_consultation_requests.sql` | programs, consultation_requests, `clients.member_id` | P4-14 |

Berbeda dari rancangan tabel: ditambah `clients.created_by`, dan tanpa `owner_email`. `drive_folder_id`, `custom_fields_json`, `logo_file_id`, dan shift pilihan ditunda sampai fasenya. Kelompok pilihan baru hanya menambah nilai `set_key`.

**Dipakai ulang dari Phase 1–3:** DataTable, Toolbar, Dialog (termasuk panel samping), SearchField, FormField, StatusBadge, EmptyState; `useListParams`; `D1UnitOfWork` dan penjaga versi; `number_sequences`; `audit_logs`; wilayah; normalisasi email dan WA; pola daftar bercursor; ekspor bertanda tangan dan pelindung rumus.

**Batas paket gratis.** Papan memakai paling banyak 50 kartu per kolom, dibaca dalam satu batch lewat `ix_clients_stage`, dengan jumlah sebenarnya per kolom. Perkiraan tulis: 10 sampai 20 baris per klien baru; diukur di P4-04. Batas CPU 10 ms belum bisa dibuktikan sebelum deploy.

## 4. Tugas

Ukuran: **S** 5–10 menit, **M** 10–20 menit, **L** 20–35 menit waktu kerja Claude, termasuk test dan pemeriksaan di browser. Perkiraan dari laju tugas Phase 3; belum termasuk waktu tinjauan dan keputusan pemilik. Seluruhnya sekitar 3 sampai 5 jam.

Berlaku untuk semua tugas: test berhasil, input salah, tanpa login, peran salah, dan data di luar hak; `access.integration.test.ts` mencakup semua route baru; Chrome di 1280 dan 375 px; data fiktif; satu tugas satu Pull Request.

### P4-01 Perlindungan data pribadi untuk semua modul · M · **bisa dimulai tanpa keputusan**

- **Tujuan:** perlindungan yang dibangun dan ditinjau di Phase 3 berlaku juga untuk klien, tanpa disalin. Mencegah data satu akun tersimpan atau terlihat oleh akun lain.
- **Status:** **selesai.** Digabung lewat PR #64, #67, #71, #74, dan #77. Tinjauan terakhir (PR #77) menjawab GO tanpa temuan pemisahan akun yang terbuka.
- **Cakupan:** memindahkan, bukan menulis ulang, dan tanpa abstraksi umum baru. API: `sameActor` ke `platform/http`. Web: `useAuthorizationKey`, kunci pemulihan, `usePrivateRead`, `PRIVATE_DATA`, dan `useConsultantWrite` (menjadi `useGuardedWrite`) dari `features/consultants/api.ts` ke `session/`.
- **Database:** tidak ada. **Komponen baru:** tidak ada.
- **Test:** test konsultan tetap memeriksa perilaku lengkapnya; ditambah test untuk bagian bersama di tempat barunya: akun berganti di tab lain, jawaban lama yang datang belakangan, izin dicabut, dan penulisan tanpa penanda pengguna.
- **Selesai bila:** perilaku konsultan sama persis; semua test yang ada lulus tanpa diubah isinya, selain alamat impor; modul lain bisa memakainya tanpa mengimpor `consultants`.
- **Keamanan:** menyentuh `platform/` dan `session/`, jadi butuh tinjauan konteks baru. Login, sesi, dan pemeriksaan izin tidak berubah.
- **Tergantung:** tidak ada. **Branch:** `feature/shared-private-data`.

### P4-02 Papan dan kartu angka · S · **bisa dimulai tanpa keputusan**

- **Tujuan:** komponen tampilan untuk papan CRM dan Beranda.
- **Cakupan:** memakai `KanbanBoard` yang sudah ada di `feature/kanban-board`, ditambah `StatCard` sesuai [COMPONENT_INVENTORY](../07-prototype/COMPONENT_INVENTORY.md).
- **Database, API, izin:** tidak ada.
- **Selesai bila:** bisa dipakai dengan papan ketik; rapi di 375 px; tidak mengenal nama tahap.
- **Status:** digabung (PR #69). Latar kolom sama dengan latar halaman, jadi batas kolom tidak terlihat; P4-08 menentukan apakah papannya diletakkan di dalam `Panel`.
- **Tergantung:** tidak ada, tetapi sebaiknya digabung tepat sebelum P4-08 supaya tidak ada komponen tanpa pemakai. **Branch:** `feature/kanban-stat-card`.

### P4-03 Fondasi klien · M

- **Tujuan:** tabel, tahap, dan aturan dasar yang dipakai semua layar klien.
- **Database:** migration `0007`.
- **Backend:** aturan tahap (urutan, kolom papan, status turunan), kelompok data, dan pembagian kolom per izin; 9 kelompok pilihan baru di Kategori. Belum ada endpoint klien.
- **Frontend:** kelompok baru di menu Kategori.
- **Selesai bila:** migration berjalan dari nol dan di atas data Phase 3; setiap tahap punya kolom papan dan langkah portal sesuai 2A; semua pasangan perpindahan diuji, yang boleh dan yang ditolak; tahap 8, 9, dan 10 tidak pernah tercapai tanpa riwayat Akad, juga sesudah dibuka kembali; keempat kelompok data terpisah untuk setiap peran; rentang omzet terisi dengan kode tetap; pembagian izin diuji untuk ketujuh peran.
- **Test:** semua pasangan tahap; semua peran terhadap semua kelompok data.
- **Status:** **selesai di lokal.** Digabung lewat PR #76, #78 (izin catatan), dan #80 (integritas, migration `0009`). Tinjauan terakhir menjawab [GO](https://github.com/coreisecconsulting/MIS-CIC/pull/80) tanpa temuan integritas data yang terbuka. Belum dibuktikan di D1 jarak jauh.
- **Berbeda dari rancangan tabel:** ditambah `crm_board_columns`, karena nama dan urutan kolom papan harus bisa diatur; tanpa `business_address` (Q-06 hanya menyebut kota) dan `crm_stages.is_active`. Perubahan tahap berjalan lewat riwayatnya, dijaga trigger.
- **Catatan bebas [K]:** semula memakai `clients.identity.read`; pemilik proyek memutuskan izin tersendiri, ditambahkan di migration `0008`.
- **Untuk P4-04:** definisi Drizzle dibuat bersama repository pertamanya. Nama rentang omzet masih bisa diganti lewat layar Kategori; larangan mengganti artinya (2E) baru berupa aturan kerja.
- **Yang tidak boleh terlupa di P4-04 dan sesudahnya** (hasil tinjauan):
  - Nomor klien, baris klien, riwayat pertama (`NULL` ke Lead masuk), dan audit disimpan dalam satu batch. Database menerima klien tanpa riwayat.
  - Tahap hanya dipindahkan dengan menambah riwayat. `version` dan `updated_at` tidak ikut naik, jadi diubah lewat `addVersioned` di batch yang sama.
  - Jangan memakai `OR REPLACE` atau `OR IGNORE`: yang pertama ditolak, yang kedua bisa melewatkan perpindahan tanpa galat.
  - `meta.changes` sesudah menambah riwayat bernilai 2, jadi bukan ukuran keberhasilan.
  - `id`, `code`, `created_by`, dan `created_at` tidak boleh ada di `UPDATE` mana pun, walau nilainya sama.
  - "Pernah Akad" dihitung sejak terakhir dibuka dari Tidak lanjut, menurut `rowid`, bukan `changed_at`.
  - Database tidak memeriksa bahwa sebuah pilihan berasal dari kelompok yang benar, atau bahwa `due_on` tanggal yang ada; use case yang memeriksanya.
  - ID selalu teks UUIDv7 dari aplikasi. Kolom `id` di `0007` tidak menolak NULL atau nilai biner.
  - Sebelum data klien lama diimpor, periksa dulu apakah datanya sudah melanggar aturan `0009`; migration itu tidak melaporkannya.

### P4-04 Tambah dan rincian klien · L

- **Tujuan:** Tim Pusat memasukkan calon klien dan melihat datanya di satu tempat.
- **Backend:** `POST /clients`, `GET /clients/{id}`, `GET /clients/form-options`. Kode `CIC-C-0001`, riwayat tahap pertama, dan audit dalam satu batch.
- **Frontend:** `ClientForm`, `ClientDetail` (panel samping), `FieldGroupSection`.
- **Keamanan:** kelompok data yang tidak diizinkan tidak ada di jawaban, bukan kosong. Konsultan mendapat 403.
- **Selesai bila:** mengirim ulang permintaan yang sama tidak membuat klien ganda; klien tersimpan hanya dengan tiga isian wajib; WA yang sudah ada diperingatkan, tidak ditolak, karena satu pemilik bisa punya beberapa usaha; Marketing yang mengirim SDM, operasional, keuangan, atau kinerja ditolak; pembuat klien tidak bisa dipalsukan.
- **Status:** digabung (PR #83), dengan perbaikan hasil tinjauan. Endpoint dan aturannya ada di [API_STANDARDS](../05-development/API_STANDARDS.md) bagian 12.
- **Yang perlu diketahui:**
  - Kiriman ulang dikenali dari `requestId` yang dibuat sekali saat formulir dibuka. Server menurunkan ID riwayat pertama dari pengguna dan `requestId` itu, dan database menolak ID riwayat yang sama, jadi tidak ada tabel baru.
  - Peringatan nomor WA diperiksa sebelum menyimpan. Dua orang yang menyimpan nomor sama pada saat bersamaan bisa sama-sama lolos tanpa peringatan; keduanya tersimpan sebagai klien terpisah.
- **Tergantung:** P4-01, P4-03. **Branch:** `feature/client-create-detail`.

### P4-05 Daftar klien · M

- **Tujuan:** menemukan klien dengan cepat.
- **Backend:** `GET /clients` dengan cari; saring status, tahap, kelayakan, bidang usaha, sumber, provinsi, PIC, dan arsip; serta urutan. Pencarian nama pemilik dan WA hanya untuk yang boleh melihatnya.
- **Frontend:** halaman Data Klien dengan jumlah per tahap, menu **Klien**.
- **Selesai bila:** halaman, urutan, dan saringan pilihan bertahan di alamat; **kata pencarian tidak pernah ada di alamat halaman maupun alamat API [K]**, karena bisa berupa nama, telepon, atau email, begitu juga data keuangan dan catatan; pencarian hilang saat akun berganti dan tidak kembali lewat tombol Kembali; QA tidak bisa menebak kontak lewat pencarian; rencana query memakai index.
- **Status:** digabung (PR #91). Endpoint dan aturannya ada di [API_STANDARDS](../05-development/API_STANDARDS.md) bagian 12.
- **Yang perlu diketahui:**
  - Daftar dibaca lewat `POST /clients/search`, bukan `GET /clients`, supaya kata pencarian tidak pernah ada di alamat. Halaman, urutan, dan saringan pilihan tetap ada di alamat halaman; `q` yang diketik orang di sana diabaikan.
  - QA mencari hanya di nama usaha dan kode. Jumlah hasil dan jumlah per tahap memakai pencarian yang sama, jadi tidak memberi petunjuk tentang kontak.
  - Daftar memuat nama pemilik untuk yang berhak, tanpa nomor WA. Nomornya ada di rincian.
  - **Pemakaian D1:** jumlah per tahap, pilihan PIC, pencarian teks, urutan nama dan tahap, serta arsip membaca semua klien. Dengan 3.000 klien, sekali membuka daftar membaca sekitar 6.300 baris, atau kira-kira 790 kali buka sampai kuota harian 5 juta baris habis. Bila jumlah klien atau pemakainya mendekati itu, tambahkan index lewat migration baru.
- **Tergantung:** P4-04. **Branch:** `feature/client-list`.

### P4-06 Ubah, arsip, dan PIC · M

- **Tujuan:** data klien tetap benar dan punya penanggung jawab.
- **Backend:** `PATCH /clients/{id}`, arsip, pulihkan; PIC hanya akun Tim Pusat aktif.
- **Selesai bila:** dua orang menyimpan bersamaan tidak saling menimpa; isian yang tidak terlihat tidak ikut berubah atau terhapus; audit mencatat nama kolom saja.
- **Keamanan:** Manajemen dan Marketing mendapat 403 untuk arsip dan pulihkan.
- **Status:** digabung (PR #94), tinjauan akhir GO. Rincian dan keputusannya di [P4-06_IMPLEMENTATION_PLAN](P4-06_IMPLEMENTATION_PLAN.md); endpointnya di [API_STANDARDS](../05-development/API_STANDARDS.md) bagian 12.
- **Tergantung:** P4-05. **Branch:** `feature/client-edit-archive`.

### P4-07 Pindah tahap · M

- **Tujuan:** satu tahap yang sama untuk papan, portal, dan laporan.
- **Backend:** `POST /clients/{id}/stage` dengan riwayat. Aturan perpindahan dan pembatasan Marketing mengikuti 2A. `proposeStageChange()` di `public.ts` ditunda sampai Phase 7 memakainya.
- **Frontend:** pemilih tahap yang hanya menampilkan tujuan yang boleh, riwayatnya di rincian, dan layar Super Admin untuk nama tahap dan kolom papan.
- **Selesai bila:** dua perpindahan bersamaan hanya satu yang berhasil; riwayat dan tahap tidak pernah berbeda.
- **Status:** digabung (PR #95 dan #97), tinjauan akhir GO. Rinciannya di [P4-07_IMPLEMENTATION_PLAN](P4-07_IMPLEMENTATION_PLAN.md); endpointnya di [API_STANDARDS](../05-development/API_STANDARDS.md) bagian 13.
- **Tergantung:** P4-06. **Branch:** `feature/client-stage`.

### P4-08 Papan CRM · M

- **Tujuan:** melihat semua klien berjalan dan memajukannya.
- **Backend:** `GET /crm/board`, paling banyak 50 kartu per kolom dengan jumlah sebenarnya. Sejak P4-08A dimulai dari 5.
- **Frontend:** halaman CRM dengan `KanbanBoard`, empat `StatCard` (salah satunya Konversi Lead ke Akad, 2E), dan tombol **Maju** di kartu. Manajemen dan QA melihat papan tanpa tombol. Tidak memakai tarik-lepas, sesuai prototipe.
- **Selesai bila:** kartu tidak memuat kontak bagi yang tidak berhak; papan kosong dan kolom lebih dari 50 tampil benar.
- **Status:** digabung (PR #98 dan #100). Perbaikan terakhirnya di PR #101. **Verdict akhir: GO dengan catatan yang tidak menahan**, diterima pemilik proyek 25 Desember 2026. Endpointnya di [API_STANDARDS](../05-development/API_STANDARDS.md) bagian 13.
- **Yang perlu diketahui:**
  - **Baru dua dari empat angka utama yang tampil:** klien baru dan Konversi Lead ke Akad. "Belum di-follow up" dan "follow up terlambat" menyusul bersama P4-09, karena datanya belum ada dan angka yang tampil sekarang akan menyesatkan.
  - "Klien baru minggu ini" mengikuti ketentuan di P4-15 (Q-42). Angkanya berbeda dari jumlah klien di tahap atau kolom Klien Baru.
  - Kartu tidak memuat kontak untuk peran mana pun. Nama pemilik dan WA tetap di rincian.
  - Tombol **Maju** hanya dari tahap 1 sampai 7, sesuai 2A. Pindah ke Pendampingan lanjutan, Selesai, dan yang butuh alasan dilakukan dari rincian.
  - **Pemakaian D1:** dengan 3.000 klien, sekali memuat papan membaca sekitar 3.500 sampai 9.800 baris; paling banyak bila semua klien pernah Akad. Papan tidak dimuat ulang berkala.
  - Bila jawaban server tidak sampai, papan dimuat ulang dulu dan pengguna diberi tahu tahap kliennya sekarang. Bila perubahannya baru terlihat belakangan, pesannya ikut diganti. Peringatan itu bertahan saat kartu lain dimajukan, dan sesudah papan ditinggalkan pengguna disuruh memeriksa, bukan mengulang.
  - **Kembali ke papan sebelum jawabannya datang** ([TD-15](TECHNICAL_DEBT.md), diperbaiki 26 Desember 2026, menunggu UAT): semua tombol Maju nonaktif dengan penjelasan, sampai jawabannya datang **dan** papan terbaru terbaca. Penjaganya ada di penanganan tombolnya, bukan hanya di tampilannya.
  - **Papan ditutup dengan hasil yang belum pasti** ([TD-14](TECHNICAL_DEBT.md), diperbaiki 26 Desember 2026, menunggu UAT): pengguna diberi tahu satu kali, dan peringatannya ada lagi saat papan dibuka. Peringatan hilang bila kartunya berubah lagi, kliennya dipindahkan atau diarsipkan dari rinciannya, atau pengguna menekan **Sudah diperiksa** untuk klien yang tidak ada di papan. Yang tahapnya sudah jelas dilepas sesudah papannya ditutup sekali lagi.
  - Catatannya ada di `board-moves.ts`, milik modul klien. Disimpan di memori per akun dan izin, dengan tanda data pribadi yang sama seperti data lain, jadi ikut dibuang saat akun, izin, atau sesinya berganti. Jawaban yang datang sesudah itu tidak bisa membuatnya kembali. Batasnya di TD-18.
- **Tergantung:** P4-02, P4-07. **Branch:** `feature/crm-board`.

### P4-08A Jumlah kartu per kolom · M

- **Tujuan:** papan tetap pendek walau kliennya banyak. Permintaan stakeholder, disetujui pemilik proyek 26 Desember 2026. Tanpa migration, dependency, atau pembacaan berkala baru.
- **Status:** **Integrated** 26 Desember 2026 (`899f960`, PR #116); belum Deployed dan belum Verified. Tinjauan independen Codex: **GO** pada `26452f0`; dua temuan sedang (batas kolom dan pelepasan kartu) sudah ditutup. UAT-nya di [Batch UAT M1](BATCH_UAT_M1.md). P4-09 tetap ditahan.
- **Perilaku:** 5 kartu per kolom, bisa 10 atau 20 (tersimpan di alamat, `?kartu=10`). **Muat lagi** bekerja per kolom, paling banyak 50 kartu biasa. Di atas itu ada tautan ke Data Klien per tahap. Di desktop kolom panjang bergulir sendiri; di HP mengikuti isinya.
- **Kolom dibaca lagi dari atas, bukan disambung.** Urutannya menurut waktu klien dibuat, jadi kartu yang baru berpindah bisa terlewat bila disambung. Bila hasilnya tidak cocok dengan papan yang tampil, seluruh papan dibaca ulang. Jawaban yang lebih lama daripada papan dibuang.
- **Kartu di luar batas yang tetap tampil** (`keep` di API_STANDARDS bagian 13):

  | Alasan | Batas | Dilepas saat |
  |---|---|---|
  | Perpindahannya masih menunggu | 1 | Hasilnya jelas dan papan terbaru terbaca |
  | Ada peringatan | Semua, sampai batas gabungan | Peringatannya hilang menurut aturan TD-14 |
  | Baru dipindahkan di tab ini, dari papan atau rincian | 5 terbaru | Papan ditutup |

  Paling banyak 20 gabungan, menurut urutan itu. Server memutuskan mana yang masih boleh dan ada di papan; yang tidak dikirim lagi, misalnya karena diarsipkan orang lain, hilang pada pembacaan berikutnya. Yang belum mendapat tempat tetap dicatat dan diminta lagi saat ada tempat; hanya papan yang benar-benar memintanya yang boleh melepasnya. Catatannya di `board-moves.ts`, jadi ikut dibuang saat akun, izin, atau sesi berganti.
- **Pemakaian D1**, diukur di D1 lokal dengan 3.000 klien sintetis yang terbagi rata di 11 tahap. Semuanya satu batch:

  | Pembacaan | Pernyataan | Baris dibaca |
  |---|---|---|
  | Sebelum: papan, 50 per kolom | 13 | 6.743 |
  | Papan, 5 per kolom | 14 | 5.538 |
  | Papan, 10 / 20 per kolom | 14 | 5.673 / 5.943 |
  | Papan, semua kolom dinaikkan ke 50 | 14 | 6.776 |
  | Muat lagi, satu kolom ke 10 (satu tahap / dua tahap) | 12 | 336 / 641 |

  Sekitar 5.400 baris pada setiap papan berasal dari jumlah per kolom dan angka utama, yang tidak berubah.

  **Pengukuran Codex berbeda**, dengan alat dan jumlah klien yang sama tetapi data yang disusun sendiri:

  | Pembacaan | Claude | Codex | Pernyataan |
  |---|---|---|---|
  | Papan, 5 per kolom | 5.538 | 6.891 | 14 |
  | Papan, semua kolom di 50 | 6.776 | 7.724 | 14 |
  | Muat lagi ke 10, satu tahap | 336 | 325 | 12 |
  | Muat lagi ke 10, dua tahap | 641 | 619 | 12 |

  Kesimpulannya sama: Muat lagi jauh lebih ringan daripada seluruh papan. Penyebab selisihnya belum dibuktikan. Dugaannya susunan data: konversi ke Akad membaca satu per satu klien yang pernah mencapainya, dan setiap kartu dengan PIC membaca satu nama. Pakai angka yang lebih tinggi untuk memperkirakan kuota. Keduanya di D1 lokal, jadi tidak mengukur CPU atau kuota di Cloudflare. Optimasi tambahan tidak dikerjakan sekarang.
- **Hak akses:** tidak berubah. QA dan Manajemen melihat saja. Cakupan selain `all`, termasuk `assigned` untuk Phase 6, ditolak 403 dan ada test-nya.
- **Tergantung:** P4-08. **Branch:** `feature/crm-column-pagination`.

### P4-09 Follow up · M

- **Tujuan:** tidak ada calon klien yang terlupa.
- **Backend:** `GET` dan `POST /clients/{id}/followups`; menyelesaikan satu follow up sekaligus membuat yang berikutnya dalam satu batch.
- **Frontend:** `FollowUpForm` di rincian; penanda "Belum di-follow up", "Terlambat", dan "Berikutnya" di papan dan daftar; dua angka utama yang tersisa dari P4-08, yaitu "Belum di-follow up" dan "Follow up terlambat".
- **Tidak termasuk:** pengingat di Beranda (P4-15), To-do (Phase 6), email, follow up rutin otomatis (Phase 11), serta mengubah atau menghapus follow up yang sudah ada.
- **Status:** dikerjakan di `feature/p4-09-client-follow-up`; statusnya di [Sprint EOR-01](SPRINT_EOR_01.md). Keputusan bisnisnya Q-43 sampai Q-45 di [OPEN_QUESTIONS](../00-discovery/OPEN_QUESTIONS.md).
- **Acceptance criteria:**
  1. Follow up baru memuat tanggal jatuh tempo dan PIC. PIC bawaannya PIC klien, atau pembuatnya bila klien belum punya; harus akun Tim Pusat yang aktif, dan diperiksa lagi di dalam batch.
  2. Menyelesaikan mewajibkan kanal, menerima ringkasan dan tindak lanjut, dan menyimpan jadwal berikutnya dalam **satu** batch. Gagal sebagian tidak meninggalkan apa pun.
  3. Satu klien paling banyak punya satu follow up aktif. Dua penyelesaian bersamaan: satu berhasil, satu 409, dan hanya satu jadwal berikutnya.
  4. Tanpa jadwal berikutnya, alasannya wajib. Klien yang pernah di-follow up tetapi tidak punya yang aktif ditandai "Tanpa jadwal", dan tidak dihitung sebagai "Belum di-follow up".
  5. "Terlambat" berarti jatuh tempo sebelum hari ini menurut tanggal WIB; diuji sesaat sebelum dan sesudah pukul 00.00 WIB. "Belum di-follow up" berarti klien di papan yang belum punya follow up sama sekali.
  6. Saat klien Selesai, Tidak lanjut, atau diarsipkan, follow up aktifnya dihentikan. Selama itu klien tidak ditandai, tidak dihitung, dan tidak bisa diberi follow up baru. Dibuka atau dipulihkan tidak menghidupkan jadwal lama; layar hanya mengusulkannya.
  7. Membuat dan menyelesaikan membutuhkan `clients.crm.manage` dan `clients.notes.manage`; membaca membutuhkan `clients.notes.read`. Manajemen hanya melihat. Tanpa izin baca, isi, penanda, dan angkanya **tidak ada** di jawaban papan, daftar, atau rincian. Konsultan dan cakupan selain `all` ditolak 403.
  8. Penanda berlaku juga untuk kartu yang dipertahankan dan **Muat lagi**, dibaca dalam batch yang sudah ada, tanpa query per kartu. Baris D1 sebelum dan sesudahnya diukur di lokal.
  9. Audit mencatat dibuat dan diselesaikan, tanpa isinya. Formulirnya mengingatkan untuk tidak menulis omzet, modal, kinerja, atau hasil assessment.
  10. Penulisan lewat `useGuardedWrite`: hasil tanpa jawaban disebut belum pasti, dan tidak dikirim ulang otomatis. TD-14, TD-15, dan TD-18 tidak berubah.
  11. Migration `0010` hanya menambah, disetujui 26 Desember 2026. Tanpa dependency atau polling. Bentuk endpoint di [API_STANDARDS](../05-development/API_STANDARDS.md) bagian 14. Rapi di 375 px dan desktop.
- **Risiko:** tinggi (integritas data dan data pribadi). **Test:** unit untuk tanggal WIB, penanda, dan izin; integration untuk setiap endpoint, batch, penyelesaian bersamaan, dan kolom per peran. UAT: F1 sampai F6 di [Batch UAT M1](BATCH_UAT_M1.md#p4-09-follow-up).
- **Pemakaian D1**, diukur di D1 lokal dengan 3.000 klien sintetis di satu tahap dan 11.500 follow up, semuanya satu batch. Kolom kanan untuk yang boleh melihat follow up:

  | Pembacaan | Tanpa follow up (QA) | Dengan follow up |
  |---|---|---|
  | Papan | 3.201 | 9.009 |
  | Muat lagi, satu kolom | 3.063 | 3.076 |
  | Daftar klien | 3.165 | 3.197 |

  Selisih di papan hampir seluruhnya dari menghitung "Belum di-follow up", sekitar dua baris per klien di papan.
- **Tergantung:** P4-08A dan TD-18, keduanya sudah Integrated. **Branch:** `feature/p4-09-client-follow-up`.

### P4-10 Impor dan ekspor klien · L · **ditunda, tidak menahan tugas lain**

- **Tujuan:** memasukkan dan menyalin data klien sekaligus; ada di spesifikasi asli.
- **Termasuk menetapkan** cara menghitung konversi untuk data tanpa riwayat (2E).
- **Dibuka kembali setelah** modul konsultan lulus tiga pemeriksaan di [DEVELOPMENT_VERIFICATION_PLAN](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md): Excel sungguhan, CPU Worker, serta pemakaian dan kuota D1.
- **Izin yang sudah disetujui dan dipertahankan:** ekspor untuk Super Admin, Manajemen, dan Operasional.
- **Cakupan nanti:** memakai mesin impor dan ekspor konsultan yang sudah ditinjau. **Branch:** `feature/client-import-export`.

### P4-11 Pintu masuk member · L · **risiko tertinggi**

- **Tujuan:** member dan Tim Pusat masuk lewat pintu berbeda dan tidak pernah tertukar.
- **Database:** peran member di `0011`.
- **Backend:** pintu dipilih saat mulai login dan diikat ke tantangan OAuth; masa sesi member sendiri (Q-11); akun member ditolak di semua route internal, dan sebaliknya.
- **Frontend:** dua tab di halaman masuk; kerangka `/portal`. Akun contoh member untuk uji lokal.
- **Selesai bila:** akun yang salah pintu ditolak dengan arahan ke pintu yang benar; mengganti pintu di tengah login ditolak; satu test memeriksa seluruh route internal terhadap sesi member.
- **Tergantung:** P4-01. **Butuh tinjauan konteks baru.** **Branch:** `feature/member-login`.

### P4-12 Pendaftaran member · L

- **Tujuan:** calon klien mendaftar sendiri tanpa menunggu persetujuan.
- **Backend:** `POST /public/members` sesudah login Google, dengan email terkunci; Turnstile; akun, profil, dan persetujuan dalam satu batch.
- **Frontend:** `JoinMemberForm`: data diri, domisili, usaha, persetujuan yang tidak dicentang dari awal. Tanpa logo.
- **Keamanan:** email yang sudah dipakai akun internal ditolak tanpa menyebut pemiliknya; versi teks persetujuan disimpan.
- **Selesai bila:** mengirim dua kali membuat satu akun; tanpa persetujuan tidak ada data tersimpan. ada batas jumlah kirim. Sakelar pendaftaran bawaannya **tertutup**, dan tidak bisa dibuka sebelum ada teks persetujuan yang disahkan.
- **Tergantung:** P4-11; teks persetujuan (Q-36) untuk **membuka** pendaftaran, bukan untuk membuatnya. **Butuh tinjauan konteks baru.** **Branch:** `feature/member-registration`.

### P4-13 Database Member · M

- **Tujuan:** Tim Pusat melihat pendaftar dan menutup akun palsu.
- **Backend:** `GET /members`, `POST /members/{id}/disable`, dan mengaktifkan kembali. Menonaktifkan langsung mengakhiri sesinya.
- **Frontend:** halaman Member dengan empat status, cari, dan saring provinsi; konfirmasi sebelum menonaktifkan. Marketing melihat kolom terbatas (2B).
- **Tergantung:** P4-12. **Branch:** `feature/member-database`.

### P4-14 Pengajuan konsultasi · L

- **Tujuan:** pengajuan member langsung menjadi klien di CRM.
- **Database:** migration `0012`.
- **Backend:** `GET` dan `POST /portal/requests`. Pengajuan pertama membuat satu klien di tahap awal dari data member; berikutnya memakai klien yang sama.
- **Frontend:** beranda dan pengajuan di portal dengan langkah saat ini, serta tanda pengajuan di rincian klien.
- **Keamanan:** pemilik diambil dari sesi; data member lain dijawab 404; portal tidak menampilkan catatan, kelayakan, atau follow up.
- **Selesai bila:** dua pengajuan bersamaan menghasilkan satu klien; portal dan papan menunjukkan tahap yang sama.
- **Tergantung:** P4-07, P4-12. **Butuh tinjauan konteks baru.** **Branch:** `feature/consultation-requests`.

### P4-15 Kartu Beranda · S

- **Tujuan:** Tim Pusat langsung tahu yang perlu dikerjakan.
- **Backend:** `GET /dashboard/summary`: klien baru, belum di-follow up, terlambat, member baru, corong per tahap, dan follow up milik pengguna yang jatuh tempo, sesuai izin masing-masing. **Frontend:** `StatCard` yang membuka daftar tersaring.
- **Klien baru minggu ini (diputuskan 25 Desember 2026, Q-42):**
  - Senin 00.00 WIB termasuk, sampai Senin berikutnya 00.00 WIB tidak termasuk, menurut `created_at`.
  - Klien yang diarsipkan tidak dihitung. Klien yang sudah pindah ke tahap lain tetap dihitung.
  - Memulihkan klien tidak mengubah tanggal dibuatnya.
  - Dihitung di server, dan berbeda dari jumlah klien yang sedang di tahap Klien Baru. Beranda memakai hitungan yang sama dengan papan CRM (`startOfWeek` dan `NEW_SINCE`), bukan membuat yang kedua.
  - Query-nya hanya memakai batas awal. Batas akhirnya selalu terpenuhi, karena `created_at` diisi jam server dan tidak bisa berada di masa depan. Bila kelak tanggal itu bisa diisi dari impor, batas akhirnya wajib ditambahkan.
- **Tergantung:** P4-09, P4-13. **Branch:** `feature/dashboard-summary`.

### P4-16 Tinjauan akhir dan UAT · M

- Tinjauan keamanan konteks baru atas seluruh fase, panduan UAT lokal, dan pembaruan dokumen. **Tergantung:** semua. **Branch:** `fix/phase-4-finalization`.

## 5. Urutan

```mermaid
flowchart LR
  A["P4-01 Perlindungan bersama"] --> D["P4-04 Tambah, rincian"]
  C["P4-03 Fondasi"] --> D --> E["P4-05 Daftar"] --> F["P4-06 Ubah"] --> G["P4-07 Tahap"] --> H["P4-08 Papan"] --> I["P4-09 Follow up"]
  B["P4-02 Komponen"] --> H
  A --> K["P4-11 Login member"] --> L["P4-12 Pendaftaran"] --> M["P4-13 Database Member"]
  L --> N["P4-14 Pengajuan"]
  G --> N
  I --> O["P4-15 Beranda"]
  M --> O
  O --> P["P4-16 Tinjauan, UAT"]
  N --> P
```

P4-03 sampai P4-09 sudah berguna tanpa member: Tim Pusat bisa menjalankan CRM dengan data yang dimasukkan sendiri. Jalur member bisa menyusul saat teks persetujuannya siap.

## 6. Hubungan dengan deploy yang tertunda

- `DEPLOY_STAGING` tetap mati, jadi penggabungan Phase 4 tidak memasang apa pun.
- Deploy pertama nanti memasang **seluruh isi** `development` saat itu, termasuk pekerjaan dan migration Phase 4 yang sudah digabung. Karena itu setiap Pull Request harus utuh, dan menu baru hanya muncul bersama fitur yang selesai.
- Pemicu deploy bisa penggabungan apa pun ke `development` sesudah sakelarnya menyala. Tidak ada Pull Request yang perlu ditahan untuk itu.
- UAT Phase 3 tetap memakai versi terkunci di `D:\company\CIC-uat`, jadi tidak terganggu.
- Data klien sungguhan dilarang sampai Phase R, sama seperti data konsultan.

## 7. Risiko

| Risiko | Penanganan |
|---|---|
| Pemetaan tahap salah sesudah dipakai | Diputuskan sebelum P4-03; tahap disimpan sebagai data, jadi namanya bisa diubah tanpa memindahkan klien |
| Sesi member dipakai di dashboard internal | P4-11 terpisah, dengan test seluruh route |
| Pendaftaran publik disalahgunakan | Turnstile, email dari Google, dan sakelar tutup |
| Omzet atau kontak bocor lewat papan, pencarian, atau audit | Pembagian kolom di SQL dan test per peran di setiap tugas |
| Spesifikasi asli rahasia dan repository publik | Hanya kebutuhan yang sudah disarikan yang ditulis di sini |
