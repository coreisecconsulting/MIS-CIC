# Lingkup MVP Operasional

**Status:** isi MVP mengikuti arahan pemilik proyek; Q-40 dan Q-41 diputuskan 24 Desember 2026. Perkiraan waktu tetap perkiraan · **Tanggal:** 24 Desember 2026

MVP Operasional adalah versi terkecil yang bisa dipakai lembaga untuk satu alur utuh: calon klien masuk, ditindaklanjuti, dikerjakan konsultan, diperiksa QA, lalu klien melihat hasilnya.

Dokumen ini hanya mempersempit batas rilis di [IMPLEMENTATION_ROADMAP](IMPLEMENTATION_ROADMAP.md) bagian 3. Tidak ada kebutuhan bisnis baru, dan urutan fase tidak berubah. Kode kebutuhan (FR) merujuk ke [REQUIREMENTS_ANALYSIS](../00-discovery/REQUIREMENTS_ANALYSIS.md).

**Sebelum MVP:** [Early Operational Release](EARLY_OPERATIONAL_RELEASE.md) (disetujui 26 Desember 2026) memakai baris 1–4, 7, dan bagian Riwayat dari baris 12, untuk Tim Pusat saja. Isi dan syarat MVP di bawah tidak berubah.

## 1. Isi MVP

"Selesai di lokal" berarti sudah dibuat, diuji, dan digabung, tetapi **belum dibuktikan di Cloudflare**. Aplikasinya terpasang di development sejak 25 Desember 2026; [pemeriksaan manualnya](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md#7-hasil) belum selesai.

| # | Bagian | Kebutuhan | Tugas di roadmap | Keadaan |
|---|---|---|---|---|
| 1 | Landing page publik | FR-LND-01 (bagian statis) | 2B.4B; tombol daftar di P4-12 | Selesai di lokal. Pengaturan isinya sesudah MVP |
| 2 | Login dan hak akses | FR-AUTH-01–03 | Phase 2, P4-11 | Pintu internal selesai di lokal; pintu member belum |
| 3 | Pengguna dan pilihan | FR-USR-01, FR-MST-01 | Phase 2 | Selesai di lokal |
| 4 | Konsultan | FR-CON-01, 02, 03 (status) | Phase 3 | Selesai di lokal; impor data sungguhan masih dilarang |
| 5 | Pendaftaran member | FR-MEM-01, 02 | P4-11, P4-12, P4-13 | Belum |
| 6 | Pengajuan konsultasi | FR-PRT-01 (pengajuan) | P4-14 | Belum |
| 7 | Klien dan CRM | FR-CLI-01, FR-CRM-01 | P4-01–P4-09 | P4-01 sampai P4-03 selesai di lokal, P4-04 sampai P4-08 digabung, P4-08 selesai dengan catatan (PR #101), sisanya belum |
| 8 | Penugasan konsultan | FR-PRJ-01, 02 (minimal), FR-CLI-02 | Phase 6, sebagian | Belum; rencana rinci belum ada |
| 9 | IBC dan Pre-Assessment dasar | FR-PRG-01, FR-ASG-01, 02 | Phase 7 | Belum; ketentuan pengiriman di 1A, rencana rinci belum ada |
| 10 | Pemeriksaan QA, revisi, persetujuan | FR-QA-01, FR-ASG-03 (papan) | Phase 7 | Belum |
| 11 | Portal: progres dan hasil yang disetujui | FR-PRT-01 (progres, hasil) | Phase 9, sebagian | Belum |
| 12 | Beranda dasar dan Riwayat Aktivitas | FR-DSH-01 (kartu), FR-AUD-01 | P4-15 | Riwayat selesai di lokal; kartu belum |
| 12A | Tenggat, jadwal konsultasi, dan link rapat yang diisi manual | FR-SCH-01, 03 (sebagian) | Phase 6 dan 7, P4-09 | Belum; ketentuan di 1B |
| 13 | Keamanan dan kesiapan production | NFR | Phase R | Belum |

**Penugasan tetap membutuhkan proyek.** Menurut [ADR-0007](../01-architecture/adr/ADR-0007-assignment-belongs-to-project.md), setiap penugasan berada di dalam proyek. MVP memakai proyek paling sederhana: kode, klien, ketua, anggota, dan delegasi data klien. Papan tugas, komentar, dan lampiran menyusul.

### 1A. Pengiriman hasil kerja (Q-40)

Konsultan mengirim tautan Google Drive atau Google Docs, bukan file. Aplikasi hanya menyimpan tautannya dan tidak memakai Google Drive API.

| Hal | Ketentuan |
|---|---|
| Isi | Penugasan, tautan, catatan, nomor versi |
| Diisi server | Pengirim dan waktu kirim, dari sesi yang masuk |
| Pemeriksaan QA | Status, catatan, pemeriksa, dan waktu periksa. Satu keputusan per versi |
| Revisi | Kiriman baru menjadi versi baru; versi lama tidak pernah ditimpa atau dihapus |
| Tautan yang diterima | Hanya `https://` di `drive.google.com` dan `docs.google.com` dengan bentuk alamat file atau folder yang dikenal; diperiksa di server |
| Tautan tidak pernah dibuka server | Aplikasi tidak mengambil isi alamat yang dikirim |
| Hak akses | Hanya anggota penugasan yang mengirim, dan hanya QA yang bukan pengirimnya yang memeriksa |
| Member | Tidak pernah melihat kiriman yang belum lolos. Hasil baru tampil setelah Tim Pusat membagikannya secara sengaja |

**Batas selama MVP:** hak akses file diatur manual di Google Drive. Mencabut delegasi atau menutup akun di aplikasi **tidak** mencabut akses ke file; Tim Pusat harus mencabutnya di Drive juga. Dokumen rahasia tidak perlu, dan sebaiknya tidak, dibuat "siapa saja yang memiliki link". Pengaturan akses otomatis menyusul sesudah MVP.

Rancangan tabel yang ada (`assessment_submissions`, `qa_reviews`, `client_results`) sudah mencakup versi, pengirim, dan satu keputusan QA per versi. Yang perlu ditambah hanya kolom tautan, ditetapkan di rencana rinci Phase 7. Persetujuan ketua sebelum QA (FR-ASG-02) tetap berlaku.

### 1B. Jadwal dan pengingat (Q-41)

| Tetap di MVP, diisi manual | Sesudah MVP |
|---|---|
| Tenggat penugasan | Tampilan kalender interaktif |
| Tenggat follow up CRM (P4-09) | Google Calendar |
| Jadwal konsultasi sederhana | Zoom |
| Link rapat yang ditempel | Pengingat email |
| Penanda belum selesai dan terlambat di Beranda terkait | Pusat notifikasi, push notification, dan pengingat terjadwal |

Penanda dihitung saat halaman dibuka. Tidak ada pemeriksaan berkala atau pekerjaan latar untuk notifikasi. Bentrok jadwal belum dicegah otomatis.

## 2. Syarat MVP diterima

1. Member mendaftar dengan persetujuan yang tercatat, mengajukan konsultasi, dan pengajuan pertamanya membuat tepat satu klien.
2. Tim Pusat menindaklanjuti klien itu di CRM sampai Akad. Papan dan portal menunjukkan tahap yang sama.
3. Tim Pusat menugaskan konsultan. Konsultan hanya melihat klien dan kelompok data yang didelegasikan, dan aksesnya langsung berhenti saat dicabut.
4. Konsultan mengirim tautan hasil IBC atau Pre-Assessment, ketua menyetujui, lalu QA meloloskan atau meminta revisi. Semua versi tersimpan, dan pemeriksa bukan pengirimnya.
5. Klien hanya melihat progresnya sendiri dan hasil yang sudah lolos dan dibagikan.
6. Setiap tindakan penting tercatat di Riwayat Aktivitas atas nama orang yang benar.
7. Seluruh alur lulus uji pengguna di development dengan data fiktif, untuk setiap peran, di 375 dan 1280 px.
8. Syarat Phase R terpenuhi: tidak ada temuan keamanan sedang atau lebih yang terbuka, pemulihan database berhasil dicoba, CPU dan kuota terukur di dalam paket gratis, dan dua Super Admin aktif. TD-14 dan TD-15 (papan CRM) lulus UAT di staging, dan TD-18 diperbaiki atau diterima lagi secara tertulis untuk production.

## 3. Sesudah MVP

| Ditunda | Asal | Akibat selama MVP |
|---|---|---|
| Keuangan, imbalan, dan pembayaran konsultan | Phase 10 | Dicatat di luar aplikasi |
| Papan tugas, komentar, lampiran, notulensi | Phase 6, 8 | Dikerjakan di luar aplikasi |
| Google Drive API, email, notifikasi, unggah file, template dan SOP | Phase 5 | Tautan dan hak akses Drive diatur manual (1A) |
| Kalender, pencegah bentrok, Zoom, dan pengingat otomatis | Phase 8 | Jadwal dan link rapat diisi manual (1B) |
| Kolom tambahan, peta, tren, laporan | Phase 11 | Beranda hanya kartu angka |
| Impor dan ekspor klien | P4-10 | Klien dimasukkan satu per satu |
| Konsultan di landing page dan pengaturan isinya | Phase 9 (Q-04) | Landing tetap statis |
| Foto profil, To-do pribadi | Phase 5, 6 | - |

## 4. Yang harus diputuskan atau disiapkan

| Hal | Menahan | Siapa |
|---|---|---|
| Domain aktif, login Google, dan izin deploy ([daftar periksa](../04-infrastructure/DEPLOYMENT_CHECKLIST.md)) | Bukti berjalan di Cloudflare, termasuk batas CPU 10 ms | Pemilik akun |
| Q-02, Q-08, Q-20, Q-29, Q-31 (persetujuan, proyek, tahap verifikasi) | Penugasan dan QA | Pemilik proyek; semua sudah punya usulan |
| Q-15 Isi checklist QA dan tenggat | QA | Tim QA |
| Q-36 Teks persetujuan UU PDP | **Membuka** pendaftaran member | Pemilik proyek dan penasihat hukum |
| Dua kunci Turnstile | Membuka pendaftaran | Pemilik akun |
| Q-12 Lama penyimpanan data dan tinjauan hukum | Go-live | Pemilik proyek dan penasihat hukum |

## 5. Tahap rilis

Jumlah tugas untuk Phase 4 diambil dari [PHASE_4_PLAN](PHASE_4_PLAN.md). Yang bertanda * adalah perkiraan, karena rencana rincinya belum dibuat.

| Tahap | Isi | Tugas | Bukti selesai |
|---|---|---|---|
| M0 | Development terpasang, tiga pemeriksaan konsultan (Excel, CPU, kuota) | 0 (langkah pemilik) | [Rencana pemeriksaan](../04-infrastructure/DEVELOPMENT_VERIFICATION_PLAN.md) lulus |
| M1 | CRM untuk Tim Pusat: P4-03–P4-09 | 7 | Syarat 2, tanpa portal |
| M2 | Member dan pengajuan: P4-11–P4-14 | 4 | Syarat 1 |
| M3 | Proyek minimal, delegasi, program, penugasan, pengiriman tautan, QA, serta jadwal manual | 9* | Syarat 3 dan 4 |
| M4 | Portal hasil, Beranda (P4-15), tinjauan akhir (P4-16) | 4* | Syarat 5, 6, dan 7 |
| M5 | Kesiapan production dan go-live | 5* | Syarat 8 |

M0 bisa berjalan bersamaan dengan M1, dan sebaiknya tidak lebih lambat: batas CPU yang ternyata terlampaui bisa mengubah rancangan. M1 sudah berguna walau M2 tertahan teks persetujuan.

## 6. Perkiraan waktu

**Dasarnya Phase 3**, satu-satunya modul bisnis yang selesai sampai ditinjau. Dari riwayat penggabungan: 7 tugas menjadi 19 Pull Request, sekitar 15 jam dari rancangan (PR #27) sampai penutupan (PR #56), atau **sekitar 2,2 jam per tugas** termasuk perbaikan sesudah tinjauan. Hampir setiap tugas yang menulis data butuh minimal satu putaran perbaikan.

| Pekerjaan | Perkiraan | Dasar |
|---|---|---|
| Waktu berjalan 29 tugas, termasuk tinjauan dan perbaikan | sekitar 64 jam | 29 × 2,2 jam |
| Di dalamnya, waktu kerja Claude | sekitar 7–12 jam | Ukuran S, M, L di PHASE_4_PLAN |
| Di dalamnya, waktu pemilik untuk mencoba dan memutuskan | sekitar 14 jam | **Asumsi** 30 menit per tugas, belum pernah diukur |
| Tambahan pemilik: akun, keputusan, uji pengguna | sekitar 12–20 jam | **Asumsi** |

| Keadaan | Lama |
|---|---|
| Terbaik: 15–20 jam per minggu, keputusan dijawab di hari yang sama | 3–4 minggu |
| **Yang lebih mungkin**: ada jeda menunggu keputusan, uji pengguna, dan perbaikan | **4–6 minggu** |
| Dengan 10 jam per minggu | 6–8 minggu |

**Go-live tidak bisa dijanjikan dari angka ini.** Tinjauan hukum, teks persetujuan, dan checklist QA bergantung pada orang lain dan belum punya tanggal. Target 3–4 minggu masuk akal untuk aplikasi yang siap diuji di development (M4), bukan untuk dipakai dengan data sungguhan.

**Yang paling bisa mengubah perkiraan:**

- M3 adalah 9 dari 29 tugas, dan hak aksesnya paling rumit. Angkanya diperbaiki setelah rencana rincinya dibuat.
- Batas CPU 10 ms belum pernah diukur di Cloudflare.
- Laju Phase 3 dicapai dalam satu rentang kerja hampir tanpa jeda. Kerja paruh waktu biasanya lebih lambat per tugas.
- Jadwal manual (Q-41) menambah satu tugas. Tautan Drive (Q-40) tidak menambah tugas, karena menggantikan unggah file yang memang tidak dihitung.
