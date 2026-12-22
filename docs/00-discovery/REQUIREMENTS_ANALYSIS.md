# Requirements Analysis

**Status:** proposed; pertanyaan yang masih terbuka ada di OPEN_QUESTIONS · **Tanggal:** 22 Desember 2026
**Sumber:** `Spesifikasi Sistem — Dashboard CORe ISEC Consulting (v0.1).md` (disebut "spesifikasi") dan `INITIAL_PROMPT.md` (disebut "prompt"). Angka seperti 4.12 merujuk ke bab spesifikasi. Prototipe yang ditautkan di spesifikasi tidak dibuka dalam fase ini; analisis hanya memakai teks spesifikasi.

## 1. Cara membaca

Setiap kebutuhan punya satu status:

| Status | Arti |
|---|---|
| Disepakati | Tertulis di spesifikasi tanpa tanda khusus, atau ditetapkan di prompt |
| Usulan | Bertanda **[Usulan]** di spesifikasi; belum diminta |
| Asumsi teknis | Keputusan teknis yang kami ambil agar rancangan bisa berjalan; bisa dikoreksi |
| Perlu konfirmasi | Belum ada keputusan bisnis; lihat [OPEN_QUESTIONS](OPEN_QUESTIONS.md) |

Bila spesifikasi dan prompt berbeda, prompt yang berlaku karena lebih baru. Dampaknya:

| Topik | Spesifikasi | Prompt | Yang dipakai |
|---|---|---|---|
| Database utama | Notion | Cloudflare D1 | D1; seluruh bab 5.4 dan 6.1 tidak berlaku lagi |
| Sesi login | KV | D1 sebagai source of truth, KV dievaluasi | D1 ([ADR-0006](../01-architecture/adr/ADR-0006-sessions-in-d1.md)) |
| Bahasa dan framework | JavaScript | Dianalisis ulang | TypeScript ([TECH_STACK_ANALYSIS](../01-architecture/TECH_STACK_ANALYSIS.md)) |
| Notulensi dan landing page | Notion dan KV | D1 | D1 |

## 2. Pengguna

| Kelompok | Peran sistem | Status |
|---|---|---|
| Tim Pusat | Super Admin, Manajemen, Operasional, QA, Marketing/CS | Disepakati, susunan akhir menunggu D2 |
| Tim Pusat | Keuangan | Usulan |
| Daerah | Konsultan | Disepakati |
| Daerah | Koordinator Wilayah | Usulan; D8 menunda ke fase lanjutan |
| Umum | Member, lalu menjadi klien | Disepakati |

Peran di dalam proyek (ketua, PIC, konsultan, QA) terpisah dari peran sistem. Seorang konsultan bisa menjadi ketua di satu proyek dan anggota biasa di proyek lain.

## 3. Functional requirements

Prioritas: **MVP**, **Post** (setelah MVP), **Ops** (opsional).

### Akses dan pengaturan

| ID | Kebutuhan | Bab | Status | Prioritas |
|---|---|---|---|---|
| FR-AUTH-01 | Login Google dengan dua pintu: member dan internal (konsultan serta Tim Pusat) | 2.3, 4.22 | Disepakati | MVP |
| FR-AUTH-02 | Email yang tidak terdaftar atau salah pintu ditolak dengan penjelasan | 4.22 | Disepakati | MVP |
| FR-AUTH-03 | Sesi berakhir otomatis, riwayat login, keluar dari semua perangkat | 2.3 | Disepakati | MVP |
| FR-USR-01 | Super Admin mengelola pengguna, peran, dan hak akses per modul | 4.10 | Disepakati | MVP |
| FR-MST-01 | Master data dan pilihan bisa diatur tanpa mengubah kode | 4.10 | Disepakati | MVP |
| FR-CUS-01 | Kolom tambahan pada konsultan dan klien | 4.2, 4.4 | Disepakati | Post |
| FR-AUD-01 | Riwayat aktivitas untuk ubah, impor, ekspor, dan pembukaan data klien | 4.4, 4.10 | Disepakati | MVP |

### Konsultan

| ID | Kebutuhan | Bab | Status | Prioritas |
|---|---|---|---|---|
| FR-CON-01 | CRUD, arsip, pencarian, filter, urutan, pagination 10/25/50 | 4.2 | Disepakati | MVP |
| FR-CON-02 | Impor Excel/CSV dengan pratinjau dan ekspor sesuai filter | 4.2 | Disepakati | MVP |
| FR-CON-03 | Status Bersedia dan konfirmasi ulang tiap 3 bulan, otomatis tidak bersedia setelah 7 hari | 4.15 | Disepakati | MVP (status), Post (konfirmasi ulang) |
| FR-CON-04 | Foto profil dan galeri foto | 4.15 | Disepakati | MVP (foto), Post (galeri) |
| FR-CON-05 | Filter tersimpan | 4.2 | Disepakati | Post |
| FR-CON-06 | Rekomendasi konsultan otomatis | 4.2 | Usulan | Ops |

### Member, klien, dan CRM

| ID | Kebutuhan | Bab | Status | Prioritas |
|---|---|---|---|---|
| FR-MEM-01 | Pendaftaran member mandiri, langsung aktif, dengan persetujuan UU PDP | 4.18, 4.24 | Disepakati | MVP |
| FR-MEM-02 | Database Member untuk Tim Pusat, termasuk nonaktifkan akun | 4.24 | Disepakati | MVP |
| FR-CLI-01 | Data Klien dengan empat kelompok data dan data sistem | 4.4 | Disepakati | MVP |
| FR-CLI-02 | Delegasi klien per kelompok data, berakhir otomatis, bisa dicabut, tercatat | 2.2, 4.4 | Disepakati | MVP |
| FR-CLI-03 | Folder Drive standar per klien | 4.4 | Disepakati | MVP |
| FR-CLI-04 | Sumber pendaftaran lewat kode link | 4.5 | Disepakati | Post |
| FR-CRM-01 | Papan CRM, follow up, penanda terlambat, dan pengingat PIC | 4.4, 4.13 | Disepakati | MVP |
| FR-CRM-02 | Pendampingan Lanjutan dengan follow up rutin | 4.13 | Disepakati | Post |

### Assessment dan QA

| ID | Kebutuhan | Bab | Status | Prioritas |
|---|---|---|---|---|
| FR-PRG-01 | Program, tahap, dan checklist QA bisa diatur; IBC dan Pre-Assessment bisa digabung | 1, 4.3 | Disepakati | MVP |
| FR-ASG-01 | Penugasan mengikuti alur 10 tahap, dengan putaran revisi | 4.3 | Disepakati | MVP |
| FR-ASG-02 | Submit berversi, disetujui ketua sebelum masuk QA | 4.3, 4.12 | Disepakati | MVP |
| FR-QA-01 | QA per butir checklist, hasil lolos atau revisi | 4.3 | Disepakati | MVP |
| FR-ASG-03 | Tampilan kanban dan tabel, peringatan lewat tenggat | 4.3 | Disepakati | MVP |

### Ruang Proyek

| ID | Kebutuhan | Bab | Status | Prioritas |
|---|---|---|---|---|
| FR-PRJ-01 | Membuat proyek dengan kode otomatis, tim, folder Drive, dan notifikasi | 4.12 | Disepakati | MVP |
| FR-PRJ-02 | Anggota dan peran proyek; hanya anggota dan Tim Pusat yang bisa masuk | 4.12 | Disepakati | MVP |
| FR-TSK-01 | Papan tugas, komentar, lampiran, template SOP | 4.12 | Disepakati | MVP (papan, komentar), Post (template) |
| FR-MIN-01 | Notulensi berformat standar dengan nomor undangan otomatis | 4.25 | Disepakati | MVP |
| FR-MIN-02 | Unduh PDF notulensi | 4.25 | Disepakati | Post |
| FR-FRM-01 | Formulir proyek berkode dengan link khusus | 4.12 | Disepakati | Post |
| FR-FIN-01 | Kontrak, termin, biaya, porsi lembaga dan tim, status bayar | 4.12 | Disepakati | Post, sebelum proyek berbayar pertama dicatat |
| FR-FIN-02 | Perubahan porsi butuh persetujuan dan tercatat | 4.12 | Disepakati | Post |
| FR-FIN-03 | Rekap penghasilan per konsultan | 4.8, 4.12 | Disepakati | Post |
| FR-FIN-04 | Kalkulator simulasi imbalan | 4.8 | Usulan | Ops |

### Jadwal, dokumen, portal, dan pelaporan

| ID | Kebutuhan | Bab | Status | Prioritas |
|---|---|---|---|---|
| FR-SCH-01 | Ketersediaan per shift dan penjadwalan tanpa bentrok | 4.6 | Disepakati | MVP |
| FR-SCH-02 | Link Zoom otomatis dan undangan Google Calendar | 4.6 | Disepakati | MVP |
| FR-SCH-03 | Rapat proyek dengan pemilih peserta; link hanya untuk undangan | 4.20 | Disepakati | MVP |
| FR-SCH-04 | Pengingat H-1 dan 1 jam sebelum | 4.6 | Disepakati | MVP |
| FR-SCH-05 | Pengingat WhatsApp | 4.6 | Usulan | Ops; tidak gratis |
| FR-DOC-01 | Template dan SOP berversi, riwayat unduhan | 4.7 | Disepakati | MVP |
| FR-DOC-02 | Halaman panduan imbalan dan kerja sama | 4.8 | Disepakati | MVP |
| FR-PRT-01 | Portal: pengajuan, progres, hasil, jadwal | 4.18 | Disepakati | MVP |
| FR-PRT-02 | Portal: tagihan termin dan pendampingan | 4.18 | Disepakati | Post |
| FR-LND-01 | Landing page publik dan pengaturannya | 4.17, 4.23 | Disepakati | MVP |
| FR-NTF-01 | Notifikasi lonceng dan email | 4.11, 4.19 | Disepakati | MVP |
| FR-NTF-02 | Pengumuman ke semua konsultan atau per provinsi | 4.11 | Disepakati | Post |
| FR-TDO-01 | To-do pribadi yang menggabungkan tugas dan follow up | 4.14 | Disepakati | MVP |
| FR-DSH-01 | Beranda Pusat visual dan Beranda Konsultan | 4.1, 4.16 | Disepakati | MVP (kartu, agenda), Post (peta, tren) |
| FR-RPT-01 | Laporan dan analitik | 4.9 | Usulan | Ops |

## 4. Business rules utama

| ID | Aturan | Bab |
|---|---|---|
| BR-01 | Konsultan hanya bisa membuka klien yang didelegasikan, dan hanya kelompok data yang dicentang | 2.2 |
| BR-02 | Akses berakhir otomatis saat penugasan atau proyek selesai | 4.4 |
| BR-03 | Akun konsultan hanya dibuat Tim Pusat | 2.3 |
| BR-04 | Satu email hanya untuk satu akun; email konsultan ditolak di pendaftaran member | 4.24 |
| BR-05 | Kode proyek berurutan otomatis dan tidak bisa diubah | 4.12 |
| BR-06 | Konsultan tidak bersedia tidak bisa dipilih untuk pekerjaan baru; pekerjaan berjalan tetap tampil | 4.15 |
| BR-07 | Ketua menyetujui hasil sebelum masuk QA | 4.12 |
| BR-08 | Anggota hanya melihat penghasilannya sendiri; ketua dan Tim Pusat melihat rekap | 4.12 |
| BR-09 | Perubahan porsi pembagian harus disetujui Tim Pusat | 4.12 |
| BR-10 | Klien hanya melihat hasil yang sengaja dibagikan dan sudah lolos QA | 4.18 |
| BR-11 | Klien tidak melihat imbalan konsultan, catatan internal, atau notulensi internal | 4.18 |
| BR-12 | Link rapat hanya untuk peserta yang diundang dan pengelola rapat | 4.20 |
| BR-13 | Seorang konsultan tidak bisa punya dua jadwal pada waktu yang sama | 4.6 |
| BR-14 | Notulensi hanya bisa ditulis ketua rapat, notulen, ketua proyek, dan Tim Pusat | 4.25 |
| BR-15 | Profil konsultan di landing page tanpa nomor WA dan email | 4.17 |

## 5. Non-functional requirements

| ID | Kebutuhan | Target | Sumber target |
|---|---|---|---|
| NFR-01 | Biaya Cloudflare | Rp0 selama di bawah kuota Free | Prompt |
| NFR-02 | CPU per request | Di bawah 10 ms; target rancangan p95 di bawah 6 ms | Batas platform, asumsi teknis |
| NFR-03 | Waktu respons API daftar | p95 di bawah 500 ms dari Indonesia | Asumsi teknis, diukur mulai Phase 1 |
| NFR-04 | Tampilan HP | Tidak melebar di 375 px; menu bawah di 860 px ke bawah | 4.21 |
| NFR-05 | Privasi | Persetujuan tercatat, akses klien tercatat, data minimum | 4.5, 9 |
| NFR-06 | Pemulihan | Point-in-time 7 hari dari D1 Free, ditambah ekspor mingguan | Batas platform, asumsi teknis |
| NFR-07 | Ketahanan integrasi | Gagalnya Google atau Zoom tidak membatalkan data bisnis | Prompt |
| NFR-08 | Aksesibilitas | WCAG 2.2 AA pada alur utama | Asumsi teknis |
| NFR-09 | Bahasa | Antarmuka Bahasa Indonesia, waktu WIB | Spesifikasi |

## 6. Kepemilikan data dan hubungan antarmodul

| Data | Pemilik (satu-satunya penulis) | Dibaca oleh |
|---|---|---|
| Nama, email, WA akun | identity | Semua modul |
| Profil konsultan | consultants | projects, scheduling, landing |
| Profil usaha dan tahap CRM | clients | projects, portal, reporting |
| Delegasi klien | client-access | clients, projects |
| Program dan checklist | programs | assignments |
| Penugasan, submit, QA | assignments | projects, portal |
| Proyek, anggota, tugas | projects | hampir semua modul operasional |
| Rapat, slot, notulensi | scheduling | projects, portal, reporting |
| Uang | finance | portal (termin saja), reporting |
| File dan dokumen | documents | assignments, projects, scheduling |

Rincian ada di [MODULE_BOUNDARIES](../01-architecture/MODULE_BOUNDARIES.md).

## 7. Kontradiksi dan celah dalam spesifikasi

| ID | Temuan | Dampak | Penanganan sementara |
|---|---|---|---|
| GAP-01 | 2.2 menyebut Data Klien "hanya bisa dibuka Tim Pusat", lalu mengizinkan konsultan lewat delegasi | Tinggi | Ikuti delegasi, sesuai jawaban D5. Tanpa delegasi, konsultan hanya melihat ringkasan penugasan |
| GAP-02 | Ada tiga daftar tahap klien yang berbeda: 9 tahap (4.4), 7 kolom (4.13), 8 langkah (4.18) | Tinggi | Satu daftar kanonik `crm_stages`; papan dan portal hanya proyeksi. Lihat Q-05 |
| GAP-03 | Format data klien (4.4) tidak punya kota atau provinsi, padahal filter, peta, dan proyek membutuhkannya | Tinggi | Tambah `clients.city_code`. Lihat Q-06 |
| GAP-04 | 4.17 hanya menampilkan konsultan yang menyetujui, sedangkan 4.23 menampilkan semua kecuali disembunyikan | Tinggi (privasi) | Pakai persetujuan eksplisit. Lihat Q-04 |
| GAP-05 | 4.5 menyebut formulir calon klien publik, tetapi 4.18 mewajibkan akun member dan daftar endpoint hanya punya pendaftaran member | Sedang | Hanya lewat akun member. Lihat Q-07 |
| GAP-06 | Matriks 2.2 tidak memuat CRM, Member, Landing page, Dokumen, Laporan, Keuangan, dan Notulensi | Tinggi | Usulan lengkap di [AUTHORIZATION_MATRIX](../03-security/AUTHORIZATION_MATRIX.md) |
| GAP-07 | Manajemen bertugas memberi persetujuan akhir, tetapi hanya L (lihat) di Progres Verifikasi | Sedang | Persetujuan dibuat sebagai izin terpisah. Lihat Q-02 |
| GAP-08 | QA dan Marketing bisa melihat seluruh Data Klien, termasuk omzet dan kontak | Tinggi (privasi) | Ikuti spesifikasi, tetapi ajukan pembatasan. Lihat Q-03 |
| GAP-09 | "Nilai kontrak hanya Tim Pusat" berarti QA dan Marketing ikut melihat | Sedang | Batasi ke Super Admin, Manajemen, Operasional, dan ketua. Lihat Q-03 |
| GAP-10 | 4.12 menyebut "diskusi", lalu menyatakan proyek tidak memakai forum | Rendah | Diskusi hanya lewat komentar tugas dan notulensi |
| GAP-11 | `compensations` (6.1) tumpang tindih dengan tab Penghasilan | Sedang | Satu model keuangan per proyek; rekap dihitung |
| GAP-12 | Shift 2 jam, sedangkan Zoom Basic dibatasi 40 menit | Tinggi (biaya) | Lihat Q-09 |
| GAP-13 | Penugasan (4.3) bisa dibaca berdiri sendiri, tetapi juga berjalan di dalam proyek | Tinggi (model data) | Penugasan selalu berada di dalam proyek. Lihat Q-08 |
| GAP-14 | Pengingat 1 jam sebelum memakai cron per jam bisa meleset hampir satu jam | Rendah | Cron tiap 10 menit |
| GAP-15 | Hak P mencakup hapus, tetapi data keuangan dan riwayat harus tetap ada | Sedang | Hapus berarti arsip; penghapusan permanen lewat prosedur UU PDP. Lihat Q-12 |
| GAP-16 | Form member meminta email Google diketik, sehingga orang bisa mendaftarkan email milik orang lain | Sedang (keamanan) | Login Google dahulu, lalu mengisi form dengan email terkunci |

## 8. Potensi bottleneck dan batas Free Plan

| Fitur | Batas yang terkena | Rancangan |
|---|---|---|
| Membaca dan membuat file Excel | CPU 10 ms | Diproses di browser; server hanya memvalidasi potongan 50 baris |
| Polling notifikasi | 100.000 request per hari | Jeda 120 detik, berhenti saat tab tidak aktif |
| Beranda Pusat | 5 juta rows read per hari | Hitungan dari index dan `daily_metrics` |
| Unduh PDF notulensi | CPU 10 ms | Cetak dari browser |
| Unggah file besar | CPU dan memori | Unggahan langsung dari browser ke sesi unggah Drive |
| Pengingat dan email massal | 50 subrequest dan 10 ms CPU per eksekusi | Batch kecil lewat outbox |
| Riwayat aktivitas | 500 MB per database | Retensi dan arsip berkala |

Perhitungan lengkap ada di [FREE_TIER_ANALYSIS](../04-infrastructure/FREE_TIER_ANALYSIS.md).

## 9. Asumsi teknis

1. Bahasa antarmuka hanya Indonesia, zona waktu tampilan hanya WIB.
2. Provinsi konsultan diturunkan dari kota domisili, bukan diisi dua kali.
3. Wilayah tugas dicatat per provinsi.
4. Satu akun member terhubung ke paling banyak satu usaha.
5. Satu kontrak per proyek.
6. Nilai uang hanya rupiah, tanpa desimal.
7. Prompt memakai istilah Member Portal dan Client Portal untuk portal yang sama.
