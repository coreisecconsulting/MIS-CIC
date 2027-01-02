# Open Questions

**Status:** menunggu jawaban · **Tanggal:** 22 Desember 2026

Setiap pertanyaan punya usulan sementara. Usulan itu dipakai untuk rancangan, dan **belum menjadi keputusan bisnis**. Kolom "Dibutuhkan sebelum" menunjukkan fase yang tertahan bila belum dijawab. Tidak ada pertanyaan yang menahan Phase 1.

**Catatan 22 Desember 2026.** Pemilik proyek meminta pekerjaan dilanjutkan setelah menerima ERD. Usulan Q-01 (peran) dan Q-11 (masa sesi) sudah dipakai di kode, dan tetap terbuka untuk diubah.

## Prioritas tinggi

| ID | Pertanyaan | Pilihan | Dampak | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|---|---|
| Q-01 | Siapa saja peran Tim Pusat yang nyata, dan siapa yang mengisi keuangan di awal? (D2) | a) Pakai daftar 2.1 · b) Tambah Tim Keuangan sejak awal · c) Susunan lain | Matriks hak akses | a, dengan keuangan dipegang Manajemen dan Super Admin | Phase 2 |
| Q-02 | Persetujuan akhir apa yang dipegang Manajemen? | a) Pembagian penghasilan saja · b) Juga hasil assessment dan penutupan proyek | Alur tahap dan keuangan | a | Phase 7 |
| Q-03 | Apakah QA dan Marketing perlu melihat omzet, kontak pemilik, dan nilai kontrak? | a) Ya, seperti 2.2 · b) QA tanpa kontak dan nilai kontrak; Marketing tanpa nilai kontrak | Privasi dan field-level permission | **Diputuskan 24 Desember 2026:** hak paling kecil. QA tanpa kontak pemilik dan tanpa data keuangan di Phase 4; Marketing tanpa omzet dan modal. Matriksnya disetujui sementara di PHASE_4_PLAN 2B | Phase 4 |
| Q-04 | Konsultan tampil di landing page setelah menyetujui, atau tampil kecuali disembunyikan? | a) Setelah menyetujui · b) Tampil bawaan | UU PDP | **Diputuskan 31 Desember 2026:** b, tampil bawaan. Semua konsultan yang tercatat tampil otomatis, tanpa persetujuan per konsultan; yang diarsipkan tidak tampil. Ketentuannya di [CONSULTANT_MODULE_DESIGN bagian 10A](../01-architecture/CONSULTANT_MODULE_DESIGN.md#10a-publikasi-di-landing-page). Usulan sebelumnya, berlaku sampai tanggal itu: a, dan publikasi nonaktif selama belum diputuskan | Phase 9 |
| Q-05 | Apakah pemetaan tahap klien di bawah ini benar? | Lihat tabel pemetaan | CRM dan portal | **Disetujui sementara 24 Desember 2026:** satu daftar terpusat yang bisa diatur; daftar dan aturannya di PHASE_4_PLAN 2A | Phase 4 |
| Q-06 | Kota dan provinsi klien boleh ditambahkan ke profil? Masuk kelompok data mana? | a) Profil Usaha · b) Data Sistem | Filter, peta, delegasi | **Diputuskan 24 Desember 2026:** a, memakai data provinsi dan kota yang ada | Phase 4 |
| Q-07 | Bolehkah calon klien mengisi formulir tanpa akun? | a) Harus daftar member · b) Ada juga formulir tanpa akun | Risiko spam dan duplikasi | **Diputuskan 24 Desember 2026:** pengajuan wajib akun member yang masuk; Tim Pusat tetap bisa memasukkan lead manual | Phase 4 |
| Q-08 | Apakah setiap IBC atau Pre-Assessment selalu berada di dalam Ruang Proyek? | a) Ya · b) Bisa tanpa proyek | Model data inti | **Diputuskan 27 Desember 2026:** a, dengan jenis `assessment`. Pendampingan adalah proyek **baru** berjenis `engagement` yang terhubung ke proyek asalnya | Phase 6 |
| Q-09 | Akun rapat mana yang dipakai? (D4) | a) Zoom Pro pusat · b) Google Meet dari Workspace · c) Link milik konsultan | Biaya bulanan, sesi paralel | b untuk mulai tanpa biaya tambahan bila Workspace dipakai; a bila Zoom wajib | Phase 8 |
| Q-10 | Akun Google mana yang memegang Drive, Gmail, dan Calendar? (D9) | a) Workspace Business Standard, 1 lisensi · b) Akun Gmail biasa milik lembaga | Biaya, kepemilikan file, batas email | a | Phase 5 |

### Pemetaan tahap untuk Q-05

| Tahap kanonik | Status klien | Kolom papan CRM (4.13) | Langkah portal (4.18) |
|---|---|---|---|
| lead_in | Calon Klien | Klien Baru | Pengajuan |
| qualification | Calon Klien | Klien Baru | Pengajuan |
| follow_up | Calon Klien | Follow Up | Follow up |
| initial_consultation | Calon Klien | Konsultasi | Konsultasi awal |
| assessment | Klien | Konsultasi | Assessment |
| result_presentation | Klien | Presentasi | Presentasi hasil |
| agreement | Klien | Closing / Akad | Akad |
| engagement | Klien Aktif | Pendampingan | Pendampingan |
| extended_engagement | Klien Aktif | Pendampingan Lanjutan | Pendampingan lanjutan |
| completed | Klien Selesai | tidak tampil di papan | Selesai |
| lost | Tidak Lanjut | tidak tampil di papan | tidak ditampilkan |

Hal yang perlu diperhatikan: papan CRM tidak punya kolom Assessment, sehingga klien yang sedang IBC berada di kolom Konsultasi. Beri tahu kami bila perlu kolom sendiri.

## Prioritas sedang

| ID | Pertanyaan | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|
| Q-11 | Berapa lama sesi login berlaku? | **Diputuskan 27 Desember 2026:** member 24 jam tidak aktif, paling lama 7 hari. Internal tetap 12 jam dan 7 hari. Menggantikan usulan member 14 dan 30 hari | Phase 2 |
| Q-12 | Berapa lama data disimpan, dan siapa yang menyetujui penghapusan permanen? | Klien tidak lanjut: 24 bulan. Keuangan: 10 tahun. Audit: 12 bulan di D1, lalu diarsipkan. Perlu ditinjau penasihat hukum | Phase R |
| Q-13 | Daftar Expertise, Bidang Keahlian, dan Bidang Usaha (D6) | Expertise dan sektor dipisah; Bidang Keahlian konsultan dan Bidang Usaha klien memakai daftar yang sama | Phase 3 |
| Q-14 | Rentang omzet dan pilihan profil klien lain (D7) | **Diputuskan 24 Desember 2026:** 8 kelompok mengikuti spesifikasi asli; rentang omzet sementara di PHASE_4_PLAN 2E, boleh diubah pemilik proyek | Phase 4 |
| Q-15 | Isi checklist QA dan tenggat per tahap | Disusun Tim QA; bisa diubah per versi program | Phase 7 |
| Q-16 | Dasar pembagian penghasilan: nilai kontrak, uang yang sudah diterima, atau setelah biaya? (D11) | Uang diterima dikurangi biaya proyek; dasar dibekukan di setiap versi pembagian | Phase 10 |
| Q-17 | Sisa pembulatan rupiah masuk ke mana? | Dibagi dengan metode sisa terbesar, sehingga total selalu tepat | Phase 10 |
| Q-18 | Apakah seorang konsultan boleh juga menjadi klien dengan email yang sama? | **Diputuskan sementara 24 Desember 2026:** tidak, perlu email lain. Boleh ditinjau ulang | Phase 4 |
| Q-19 | Apakah satu usaha boleh punya beberapa akun member? | Tidak pada MVP | Phase 9 |
| Q-20 | Apakah ketua proyek boleh dari konsultan daerah, dan boleh melihat nilai kontrak? | **Diputuskan 27 Desember 2026:** konsultan daerah boleh menjadi ketua selama memenuhi syarat dan bersedia. Hak ketua melihat nilai kontrak dibahas di Phase 10 | Phase 6 |
| Q-21 | Konsultan mendapat akses folder Drive langsung, atau cukup unggah dan unduh lewat dashboard? | Lewat dashboard sebagai bawaan; akses folder hanya untuk proyek yang perlu menyunting bersama | Phase 5 |
| Q-22 | Apakah hak P Marketing pada Data Klien termasuk menghapus dan mengekspor? | **Diputuskan 24 Desember 2026:** Marketing tidak mengarsipkan, memulihkan, atau mengekspor. Ekspor hanya Super Admin, Manajemen, dan Operasional | Phase 4 |

## Prioritas rendah

| ID | Pertanyaan | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|
| Q-23 | Perlu Koordinator Wilayah? (D8) | Ditunda; model data sudah mendukung | setelah MVP |
| Q-24 | Dua klien dengan inisial sama memakai urutan nomor undangan yang sama? | Ya, sesuai 4.25 "berurutan per kode per tahun" | Phase 8 |
| Q-25 | Nama domain produksi dan alamat email pengirim | **Domain diputuskan 24 Desember 2026:** production `coreisecconsulting.my.id`, development `dev.coreisecconsulting.my.id`; menunggu aktif di registrar. Alamat email pengirim **masih terbuka** | go-live |
| Q-26 | Apakah klien menerima salinan notulensi sesi konsultasi? | Tidak, sampai ada keputusan | Phase 9 |
| Q-27 | Apakah WhatsApp otomatis dibutuhkan? | Tidak pada MVP; tombol membuka chat WA biasa | setelah MVP |

## Status keputusan dari bab 12 spesifikasi

| Kode | Status |
|---|---|
| D1 | Terjawab di spesifikasi |
| D2 | Q-01 |
| D3 | Terjawab di prompt: Google OAuth |
| D4 | Q-09 |
| D5 | Terjawab di spesifikasi; diterapkan sebagai delegasi per kelompok data |
| D6 | Q-13 |
| D7 | Q-14 |
| D8 | Q-23 |
| D9 | Q-10 |
| D10 | Usulan awal dipakai: CIC-PRJ-TAHUN-NOMOR |
| D11 | Q-16 dan Q-17 |

## Dari analisis prototipe (22 Desember 2026)

**Status:** semua **terbuka**. Kolom "Usulan sementara" berisi rekomendasi berstatus proposed yang dicatat pemilik proyek pada 22 Desember 2026; belum menjadi keputusan bisnis dan tidak diimplementasikan sebelum fase terkait.

Pertanyaan baru yang muncul saat prototipe dibandingkan dengan dokumen. Konteks bisnis, dampak setiap pilihan, dan pengaruhnya pada Phase 2B ada di [PROTOTYPE_GAP_ANALYSIS](../07-prototype/PROTOTYPE_GAP_ANALYSIS.md) bagian 6 dan 7. Tidak satu pun menahan Phase 2B. Pertanyaan lama yang ikut tersentuh prototipe: Q-01, Q-03, Q-04, Q-05, Q-07, Q-09, Q-13, Q-15, dan Q-22.

| ID | Pertanyaan | Pilihan | Dampak | Usulan sementara | Dibutuhkan sebelum |
|---|---|---|---|---|---|
| Q-28 | Di prototipe, kolom papan CRM "Pendampingan lanjutan" berisi klien bertahap Selesai, dan tidak ada tahap "pendampingan lanjutan". Mana yang benar? (G-02) | a) Pemetaan Q-05 · b) Pemetaan prototipe · c) Lainnya | CRM, portal, ADR-0008 | **Diputuskan 24 Desember 2026:** klien selesai keluar dari papan aktif (a) | Phase 4 |
| Q-29 | Apa arti "Konsultan Pusat" dan "Konsultan Daerah" di tim proyek? (G-07) | a) Keterangan asal konsultan saja · b) Peran proyek yang berbeda hak | Peran proyek dan pembagian porsi | **Diputuskan 27 Desember 2026:** a. Atribut, bukan peran sistem maupun peran proyek. Dihitung: pemegang peran Tim Pusat ditulis "Pusat", lainnya "Daerah" | Phase 6 |
| Q-30 | Bolehkah satu rapat punya lebih dari satu notulen? (G-10) | a) Satu · b) Beberapa | Tabel notulensi | a, dengan dukungan revisi notulensi bila diperlukan | Phase 8 |
| Q-31 | Daftar tahap verifikasi yang dipakai: 10 tahap di spesifikasi 4.3 atau 11 kolom di prototipe? Di mana langkah persetujuan ketua? (G-04, G-05) | a) Spesifikasi · b) Prototipe ditambah persetujuan ketua | Alur penugasan dan QA | a: pertahankan spesifikasi yang berlaku sampai keputusan bisnis disetujui | Phase 7 |
| Q-32 | Siapa yang mengatur hari libur, dan apakah libur nasional diisi otomatis? (G-12) | a) Tim Pusat mengisi manual · b) Diisi dari daftar resmi tiap tahun | Penjadwalan | a | Phase 8 |
| Q-33 | Bolehkah profil konsultan dibuat sebelum orangnya bisa login, misalnya lewat impor? (C2) | **Diputuskan 23 Desember 2026:** b) profil dan impor membuat akun nonaktif; hanya Super Admin yang mengaktifkan; email yang sudah ada tidak pernah ditautkan otomatis | Skema `consultants.user_id`, impor, modul identity | - | - |
| Q-34 | Siapa yang melihat email, WA, dan catatan internal konsultan? (C2) | **Diputuskan 23 Desember 2026:** Super Admin, Manajemen, Operasional; QA dan Marketing tidak; konsultan melihat kontaknya sendiri, tidak melihat catatan. Lewat izin khusus `consultants.private.read` (disetujui; CONSULTANT_MODULE_DESIGN bagian 10) | Kebocoran kolom, pencarian | - | - |
| Q-35 | Kolom apa saja di template impor konsultan? (C2) | **Diputuskan 23 Desember 2026:** b) template lengkap; ukuran potongan 20 baris dan halaman ekspor 200 baris masih sementara | Impor, kolom wajib | - | - |
| Q-36 | Apa teks persetujuan UU PDP untuk pendaftaran member, dan siapa yang memegang versinya? | Teks resmi dari lembaga, ditinjau penasihat hukum | Pendaftaran member (FR-MEM-01), `consent_records` | **Masih terbuka.** Teks resmi butuh persetujuan pemilik proyek; rancangannya boleh disiapkan nanti. Pendaftaran publik tetap tertutup | Phase 4 (P4-12) |
| Q-37 | Layanan apa yang bisa diajukan member dari portal? | a) Initial Business Check dan Pre-Assessment · b) Tambah pendampingan · c) Lainnya | Tabel `programs`, formulir pengajuan | **Diputuskan 24 Desember 2026:** Konsultasi Awal, Initial Business Check, dan Pre-Assessment, sebagai data yang bisa diatur dan terpisah dari tahap CRM | Phase 4 (P4-14) |
| Q-38 | Apakah setiap Tim Pusat yang membuka rincian klien dicatat di Riwayat Aktivitas? | a) Tidak, hanya konsultan lewat delegasi · b) Ya, sekali per sesi per klien | Tulisan D1, privasi | **Diputuskan 24 Desember 2026:** a. Yang dicatat ada di PHASE_4_PLAN 2C | Phase 4 (P4-04) |
| Q-39 | Bolehkah klien yang sudah pernah Akad lalu Tidak Lanjut melanjutkan pendampingannya tanpa mengulang dari awal? | a) Selalu mengulang dari tahap 1–3 · b) Boleh, selama akadnya masih berlaku | Tahap CRM, kontrak, proyek | **Ditunda 24 Desember 2026.** Phase 4 memakai a. Ditinjau lagi setelah masa berlaku kontrak dan siklus proyek tersedia | Phase 6 dan 10 |
| Q-40 | Tanpa unggah file di MVP, bagaimana konsultan mengirim hasil kerja, dan klien menerimanya? | a) Isian teks dan tautan ke file di Drive lembaga, dibagikan manual · b) Unggah file sungguhan, sehingga sebagian Phase 5 masuk MVP | Penugasan, QA, portal, lama pengerjaan | **Diputuskan 24 Desember 2026:** a, tanpa Google Drive API. Ketentuannya di [MVP_SCOPE](../06-planning/MVP_SCOPE.md) bagian 1A **Ditinjau ulang:** requirement 29 Desember 2026 meminta unggah file. Keputusan ini tetap berlaku sampai Q-67 dijawab | Phase 7 |
| Q-41 | Jadwal dan rapat (Phase 8) serta email, notifikasi, dan template (Phase 5) semula masuk MVP. Boleh dipindah ke sesudah MVP? | a) Ya, jadwal dan kabar diatur lewat WA dan kalender biasa · b) Sebagian tetap di MVP | Batas rilis, [MVP_SCOPE](../06-planning/MVP_SCOPE.md) | **Diputuskan 24 Desember 2026:** b. Yang otomatis ditunda; tenggat, jadwal konsultasi, dan link rapat diisi manual. Rinciannya di MVP_SCOPE bagian 1B | Phase 6 dan 7 |
| Q-42 | Di papan CRM, "klien baru" dihitung sejak kapan? | a) Sejak Senin minggu ini · b) 30 hari terakhir · c) Bulan ini | Angka utama CRM (P4-08), Beranda (P4-15) | **Diputuskan 25 Desember 2026:** a. Senin 00.00 WIB sampai sebelum Senin berikutnya, menurut waktu klien dibuat. Ketentuan lengkapnya di PHASE_4_PLAN, P4-15 | Phase 4 |
| Q-43 | Bolehkah satu klien punya beberapa follow up terbuka sekaligus? | a) Tidak, satu saja · b) Boleh | Penanda papan, pencegahan data ganda | **Diputuskan 26 Desember 2026:** a. Satu aktif per klien, dijaga database juga saat permintaannya bersamaan. Riwayatnya dipertahankan | Phase 4 (P4-09) |
| Q-44 | Saat follow up diselesaikan, apakah jadwal berikutnya wajib? | a) Wajib · b) Boleh kosong dengan alasan | Klien yang terlupa | **Diputuskan 26 Desember 2026:** b. Tanpa jadwal berikutnya wajib menulis alasan; kliennya ditandai "Tanpa jadwal" | Phase 4 (P4-09) |
| Q-45 | Apa yang terjadi pada follow up terbuka saat klien Selesai, Tidak lanjut, atau diarsipkan? | a) Berlaku lagi bila klien dibuka kembali · b) Dihentikan; dijadwalkan lagi hanya oleh pengguna | Angka terlambat, riwayat | **Diputuskan 26 Desember 2026:** b. Tidak dihitung aktif atau terlambat, dan tetap ada di riwayat sebagai "Dihentikan" | Phase 4 (P4-09) |
| Q-46 | Agenda Management untuk kegiatan umum komunitas: siapa yang membuat, mengubah, dan melihatnya, dan apa saja isinya? | a) Dikelola Super Admin dan Operasional, dilihat semua Tim Pusat · b) Ditambah Marketing sebagai pengelola · c) Dilihat Konsultan juga | Izin baru, migration baru, Beranda Konsultan | **Arah ditetapkan pemilik proyek 27 Desember 2026:** a. Super Admin dan Operasional mengelola; seluruh Tim Pusat melihat agenda umum. Konsultan dan Member nantinya hanya melihat agenda yang secara eksplisit ditujukan kepada mereka. Izin agenda umum **tidak pernah** membuka follow up atau data klien. Isinya masih usulan: judul, tanggal dan jam WIB, tempat atau tautan, dan keterangan, tanpa kegiatan berulang, undangan, atau pengingat. **Belum disetujui untuk dikerjakan** | Pengerjaan Agenda Management |
| Q-47 | Kapan proyek boleh dibuat, padahal IBC dan Pre-Assessment dikerjakan sebelum Akad? | a) Sejak tahap mana pun sebelum Selesai dan Tidak lanjut, dan satu klien boleh punya beberapa proyek · b) Hanya sesudah Akad; IBC tanpa proyek · c) Satu proyek dari IBC sampai pendampingan | ADR-0007, Phase 6 dan 7 | **Diputuskan sementara 27 Desember 2026:** proyek pra-assessment boleh sebelum Akad untuk klien yang Layak. Proyek pendampingan tetap butuh Akad dan syarat administrasi (Q-55) | Sprint Proyek |
| Q-48 | Apakah membuat, memulai, atau menutup proyek mengubah tahap CRM? | a) Tidak pernah · b) Otomatis maju · c) Aplikasi menawarkan, pengguna memutuskan | CRM, portal | **Diputuskan sementara 27 Desember 2026:** a | Sprint Proyek |
| Q-49 | Apakah Manajemen mengelola proyek dan delegasi, atau hanya melihat seperti pada data klien? | a) Hanya melihat · b) Mengelola, sesuai spesifikasi asli | Izin `projects.manage` dan `clients.delegate` | **Diputuskan sementara 27 Desember 2026:** a | Sprint Proyek |
| Q-50 | Kelompok data klien mana yang boleh didelegasikan ke konsultan? | a) Semua kecuali keuangan · b) Semua, termasuk omzet dan sumber modal · c) Lebih sedikit | Privasi klien | **Diputuskan sementara 27 Desember 2026:** a. Bawaannya tanpa akses; diberikan menurut kebutuhan proyek kepada orang yang ditugaskan, bisa dicabut, dan tercatat | Sprint Proyek |
| Q-51 | Apa yang terjadi pada proyek yang masih terbuka bila kliennya Tidak lanjut atau diarsipkan? | a) Akses data klien berhenti; proyek ditutup manual · b) Proyek ikut ditutup · c) Klien tidak bisa diarsipkan sebelum proyeknya ditutup | Akses, CRM | **Diputuskan 27 Desember 2026:** a. Akses berhenti pada permintaan berikutnya; proyeknya diberi tanda dan ditutup manual | Sprint Proyek |
| Q-52 | Seberapa sering pembukaan data klien oleh konsultan dicatat? | a) Setiap kali · b) Sekali per hari (WIB) untuk setiap orang, proyek, klien, dan kelompok data | Kuota tulis D1, audit | **Diputuskan 27 Desember 2026:** b. Perubahan delegasi selalu dicatat. Isi datanya tidak pernah masuk catatan | Sprint Proyek |
| Q-53 | Berapa batas kirim pendaftaran member, dan siapa yang membuka atau menutup pendaftaran? | a) Batas per akun Google dan per hari, sakelar dipegang Super Admin · b) Ditambah Operasional | Penyalahgunaan formulir publik | **Diputuskan 27 Desember 2026:** a, 5 percobaan per akun Google per hari WIB. Hanya Super Admin yang membuka pendaftaran, dan bawaannya tertutup. Endpoint publik dilindungi menurut SPRINT_MEMBER_PROJECT bagian 4A.2 | P4-12 |
| Q-54 | Apa padanan peran di bagan dengan peran aplikasi, terutama Project Leader, Project Manager, dan Supervising Lead? | Lihat [CLIENT_JOURNEY_GAP bagian 4](CLIENT_JOURNEY_GAP.md) | `project_roles`, hak di dalam proyek | **Sebagian disetujui; menunggu owner** untuk Project Manager dan Supervising Lead. Usulan: Admin/PMO = Operasional; Project Leader = ketua; Eksekutor = konsultan; Reviewer Pusat = QA; Project Manager = PIC Pusat; Supervising Lead = peran proyek baru yang hanya melihat **29 Desember 2026:** Lead Consultant ditetapkan sebagai peran sistem baru, dan semua peran yang ada dipertahankan (Q-60). Hubungannya dengan Supervising Lead belum ditetapkan | Sprint Proyek |
| Q-55 | Apa saja syarat administrasi sebelum proyek pendampingan dibuat, dan siapa yang mengonfirmasinya? | a) Satu konfirmasi oleh pengelola, dengan catatan · b) Daftar periksa tetap, misalnya akad ditandatangani, scope disetujui, dan pembayaran pertama | Syarat `engagement` | **Caranya diputuskan 27 Desember 2026:** a, dikonfirmasi Super Admin atau Operasional, tercatat, dengan rujukan bukti bila perlu. **Isi syaratnya menunggu owner** | Sprint Proyek |
| Q-56 | Siapa yang memutuskan visit atau tanpa visit, kapan, dan apa akibatnya? | a) Dicatat sebagai hasil assessment oleh ketua atau PIC · b) Diputuskan Tim Pusat sebelum proposal | Hasil assessment, proposal | **Ditunda ke Phase 7**, 27 Desember 2026. Usulan: a | Phase 7 |
| Q-57 | Tanpa delegasi, apa yang dilihat anggota proyek tentang kliennya? | a) Nama usaha dan bidangnya saja · b) Tidak ada, hanya kode proyek | Privasi klien | Usulan: a, hanya untuk anggota aktif. **Menunggu persetujuan owner.** Sampai itu, anggota tanpa delegasi tidak melihat apa pun tentang kliennya. **Tambahan dari P6-03:** apakah penerima delegasi boleh melihat nama usaha dan nama proyek? Sampai dijawab, tidak. **Untuk sesi konsultasi (provisional, 2 Januari 2027):** hanya informasi minimum sesi yang ditugaskan; apakah itu memuat nama usaha belum ditegaskan | Sprint Proyek |
| Q-58 | Bolehkah satu orang memegang beberapa peran di satu proyek? | a) Satu peran; ketua juga boleh mengerjakan · b) Beberapa peran | Skema anggota, pemisahan tugas QA | Usulan MVP: a, satu peran per orang di setiap proyek. **Menunggu owner:** bolehkah ketua sekaligus mengerjakan? Sudah tetap: tidak ada yang menyetujui pekerjaannya sendiri di QA | Sprint Proyek |
| Q-59 | Email apa yang boleh mendaftar sebagai member? | a) Gmail dan Google Workspace saja · b) Semua email yang terverifikasi Google | Calon klien dengan email lain, keamanan penautan akun | **Disetujui untuk MVP 27 Desember 2026:** a, sama dengan aturan login. **Owner mengonfirmasi sebelum pendaftaran dibuka** | Membuka pendaftaran |

## Dari requirement stakeholder (29 Desember 2026)

**Sudah diputuskan:** Lead Consultant adalah **peran baru** yang bertanggung jawab atas plotting konsultan dan review assessment. Semua peran yang ada tetap, termasuk QA. Sampai Q-60 dijawab, peran itu tidak mendapat akses data apa pun.

Usulan di bawah belum menjadi keputusan bisnis. Dasarnya ada di [audit requirement](REQUIREMENT_AUDIT_2026_12_29.md).

| ID | Pertanyaan | Usulan sementara | Menahan |
|---|---|---|---|
| Q-60 | Apa wewenang Lead Consultant? (1) data klien yang boleh dilihat, dan hanya yang diteruskan kepadanya atau semua; (2) apakah boleh membuat proyek atau hanya menunjuk konsultan; (3) apakah boleh lebih dari satu orang, dan siapa penggantinya; (4) apakah boleh merangkap Konsultan; (5) apakah sama dengan Supervising Lead di bagan | Hanya pengajuan yang diteruskan kepadanya; menunjuk konsultan tanpa membuat proyek; boleh beberapa orang; diberikan Super Admin | 3A, 3C, Milestone 5 |
| Q-61 | Untuk apa gender member dikumpulkan, dan wajib atau opsional? | Opsional, hanya terlihat oleh yang boleh melihat kontak member | CL-07 |
| Q-62 | Apa itu CIC Care Session, dan apa bedanya dengan jalur referral/contact admin? | Belum ada; alurnya belum diketahui | CR-02. Tidak menahan pengajuan biasa |
| Q-63 | Siapa di Tim Pusat yang boleh membaca kebutuhan di pengajuan dan mengubah statusnya? | Membaca: Super Admin, Manajemen, Operasional, Marketing. Mengubah: tanpa Manajemen. QA tidak | 2D |
| Q-64 | Bagaimana konsultan menerima atau menolak penugasan? Berapa konsultan per klien, dan apa yang terjadi bila menolak? | Boleh beberapa konsultan; menolak wajib beralasan, lalu Lead Consultant memilih pengganti | 3D |
| Q-65 | Jadwal dikonfirmasi di aplikasi, atau lewat WhatsApp lalu dicatat? | Lewat WhatsApp, lalu dicatat Tim Pusat, sesuai Q-41. **Provisional, 2 Januari 2027:** keduanya boleh, dengan audit yang membedakan jawaban langsung dan yang dicatat petugas | Izin mencatat jawaban |
| Q-66 | Apa itu OBDV, apa masukan dan hasilnya, dan urutannya terhadap Pre-Assessment? | Belum ada; istilahnya belum dikenal di dokumen mana pun | Milestone 5 |
| Q-67 | Dokumen: unggah file atau tautan Drive? Bila unggah, apa jenis, ukuran, dan tempat penyimpanannya? Approval per file atau per assessment? Lead Consultant dan QA memeriksa berurutan atau salah satu? | Tautan dulu (Q-40); per assessment dengan catatan per file; Lead Consultant, lalu QA | Milestone 5 |
| Q-68 | Apakah approval wajib sebelum presentasi final? Apa arti "bisnis dibenerin", dan apakah opsi rekomendasi dipantau sesudah dipilih? | Wajib; berarti diperbaiki sendiri oleh klien; hanya dicatat | Milestone 6 |
| Q-69 | Event apa yang dilihat member, dan link wa.me agenda mengarah ke siapa? | Belum ada | Milestone 7 |
| Q-70 | Formulir pengajuan (37 pertanyaan, 9 bagian): apa pilihan jawaban setiap isian; mana yang wajib; mana yang berulang; apa arti status dan posisi bisnis; apa rincian referral dan preferensi jadwalnya; siapa yang boleh membaca bagian keuangan dan akad; apakah isian yang belum selesai perlu disimpan; apakah pertanyaan investor (23) selalu tampil; apakah nomor 24 boleh disembunyikan untuk usaha milik sendiri; apakah tambahan "direkomendasikan oleh seseorang" di nomor 36 disetujui; dan apakah memilih layanan sebelum formulir tetap dipakai? | Semua pertanyaan dipertahankan di versi `2026-12-29` (`packages/contracts/src/consultation-form.ts`); diklarifikasi pemilik proyek dengan stakeholder 30 Desember 2026. Bagian keuangan dan akad tertutup sampai Q-63 dijawab | Isi final formulir |
| Q-71 | Berapa pengajuan yang boleh dikirim satu member, dan bolehkah mengajukan lagi selama yang sebelumnya belum selesai? | Sekarang tanpa batas, dan boleh | Membuka pengajuan |
| Q-72 | Apa yang terjadi bila klien yang Selesai, Tidak lanjut, atau diarsipkan mengajukan lagi? | Sekarang diterima, dan tahapnya tidak berubah, jadi tidak tampil di papan CRM | Membuka pengajuan |
| Q-73 | Bagaimana bila usaha member sudah pernah dimasukkan Tim Pusat? | Sekarang menjadi klien kedua; Tim Pusat memutuskan. Data tidak digabung otomatis | Membuka pengajuan |
| Q-74 | Saat memilih konsultan, "wilayah" berarti wilayah tugas atau domisili? | **Sementara, 29 Desember 2026:** wilayah tugas; dikonfirmasi pemilik proyek ke stakeholder | – |
| Q-75 | Formulir lima langkah berbeda dari gambar desain. Mana yang harus disamakan? Bedanya: "Simpan & Lanjutkan Nanti"; kalimat jaminan keamanan data; persentase, subjudul, dan contoh isian; letak pertanyaan kepemilikan, pengambil keputusan, dan keraguan syariah; status bisnis, bidang usaha, waktu mulai, cara pelaksanaan, dan jadwal berupa pilihan, bukan teks | Sementara mengikuti 37 pertanyaan yang disetujui. Penyimpanan draf dan kalimat jaminan ditunda: yang pertama menyimpan data sensitif yang belum dikirim, yang kedua janji hukum (Q-36) | Membuka pengajuan |
| Q-76 | "Bidang keahlian" di direktori publik berarti Expertise (misalnya SDM, Keuangan Syariah), atau isian Bidang Keahlian di profil konsultan (misalnya Kuliner, Retail)? | **Diputuskan 31 Desember 2026:** keduanya, terpisah. Expertise tampil sebagai "Spesialisasi" dan tetap menjadi saringan; isian Bidang Keahlian tampil sebagai "Bidang Industri", tanpa saringan. Yang kosong tidak ditampilkan. Usulan sebelumnya: Expertise saja | – |
| Q-77 | Siapa yang boleh memilih konsultan dan menawarkan jadwal? | **Provisional, 2 Januari 2027:** Lead Consultant memilih; Operasional memverifikasi dan menawarkan; Super Admin mengawasi; Marketing tanpa akses. Sampai stakeholder setuju, tidak ada peran yang mendapat izin. Rincian Q-77 sampai Q-80: [SPRINT_MATCHING_SCHEDULING](../06-planning/SPRINT_MATCHING_SCHEDULING.md#12-keputusan-stakeholder) | Semua izin penjadwalan |
| Q-78 | Konsultan yang akunnya nonaktif: diaktifkan dulu, atau petugas boleh mengisi jadwalnya? | **Provisional:** akun harus aktif sebelum menerima penawaran; petugas tidak mengisi jadwalnya | Pemakaian nyata rekomendasi |
| Q-79 | Berapa lama tawaran jadwal berlaku, hari apa saja layanan buka, dan apakah Jumat shift 3 ditutup? | **Provisional:** bawaan 48 jam; hari dan shift bisa diatur Super Admin. Sementara semua hari terbuka | – |
| Q-80 | Apakah Groq dipakai untuk menjelaskan rekomendasi, siapa pemilik akunnya, dan adakah anggarannya? | **Provisional:** ditunda sampai T1–T8 selesai dan stabil; sementara mati | T9 |
