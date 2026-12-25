# P4-07 Pindah Tahap: Rencana Pengerjaan

**Status:** selesai dan digabung (PR #95 dan #97) · **Tanggal:** 25 Desember 2026

Merinci P4-07 di [PHASE_4_PLAN](PHASE_4_PLAN.md). Aturan perpindahan, izin, dan arti setiap tahap sudah diputuskan di bagian 2A dan 2B, dan sudah ada di kode serta database sejak P4-03. Tugas ini memakainya, bukan membuat aturan baru. Pemilik proyek memberi aba-aba mulai pada 25 Desember 2026.

## 1. Hasil untuk pengguna

- Dari rincian klien, pengguna yang berhak memindahkan tahap. Yang tampil hanya tujuan yang boleh, dan alasan diminta bila aturannya mewajibkan.
- Riwayat perpindahan terlihat di rincian: dari, ke, siapa, kapan, dan alasannya bagi yang berhak.
- Super Admin mengganti nama tahap, nama dan urutan kolom papan, serta letak tahap di kolom.

## 2. Yang tidak termasuk

Papan CRM dan tombol **Maju** di kartu (P4-08), follow up (P4-09), perpindahan otomatis dari assessment (Phase 7), menambah atau menghapus tahap, dan pemberitahuan. Melanjutkan pendampingan yang pernah disepakati tetap ditunda (Q-39).

## 3. Siapa boleh apa

| Tindakan | Super Admin | Operasional | Marketing | Manajemen | QA | Konsultan, member |
|---|---|---|---|---|---|---|
| Pindah di antara tahap 1–7, dan dari sana ke Tidak lanjut | ya | ya | ya | 403 | 403 | 403 |
| Pindah dari atau ke tahap 8–10 | ya | ya | 403 | 403 | 403 | 403 |
| Membuka kembali Selesai atau Tidak lanjut | ya | ya | 403 | 403 | 403 | 403 |
| Melihat riwayat tahap | ya | ya | ya | ya | ya, **tanpa alasan** | 403 |
| Mengatur nama tahap dan kolom | ya | 403 | 403 | 403 | 403 | 403 |

Menulis alasan juga butuh `clients.notes.manage`. Semuanya sudah diperiksa `assertMove`, dan database menolak hal yang sama untuk Akad, arsip, tahap asal, dan pembukaan kembali.

## 4. API

| Endpoint | Izin | Isi dan jawaban |
|---|---|---|
| `POST /clients/{id}/stage` | `clients.read` dan izin perpindahannya | `version`, `to`, dan `reason` bila wajib. Menjawab `{ version }` |
| `GET /clients/{id}/stages` | `clients.read` | Riwayat, terbaru lebih dulu, paling banyak 100, dan `moves`: tujuan yang boleh bagi pengguna itu beserta `needsReason` |
| `GET /crm/settings` | `crm-stages.manage` | Semua tahap dan kolom papan |
| `PATCH /crm/stages/{key}`, `PATCH /crm/columns/{key}` | `crm-stages.manage` | `version`, nama, dan untuk tahap: kolomnya |
| `PUT /crm/column-order` | `crm-stages.manage` | Semua kolom beserta versinya, dalam urutan baru |

- Daftar tujuan dihitung server dari `findMove`. Layar tidak menyalin aturannya, supaya keduanya tidak bisa berbeda. Yang butuh alasan tidak ditawarkan kepada yang tidak boleh menulis catatan.
- `to` memakai kunci tahap, bukan ID atau nama. Tahap asal selalu dibaca server; permintaan yang mencoba mengisinya ditolak 400.
- Urutan pemeriksaan: bentuk isian, izin memindahkan sama sekali (403), klien ada (404), versi (409), lalu aturan perpindahan (403 bila izinnya kurang, 422 bila aturannya tidak membolehkan).

## 5. Penyimpanan

Tanpa migration, izin, atau dependency baru. Satu batch, berurutan:

1. `UPDATE clients SET version = version + 1, updated_at = ?` dengan syarat `id`, `version`, tahap asal, dan tidak terarsip, lewat `addVersioned`.
2. `INSERT` ke `client_stage_history`. Trigger memindahkan `crm_stage_id` dan `lost_reason`. Aplikasi **tidak pernah** menulis kedua kolom itu sendiri.
3. Audit `client.stage-changed` berisi kunci tahap asal dan tujuan, **tanpa alasan**.

Catatan dari tinjauan P4-03 yang berlaku di sini: tidak ada `OR REPLACE` atau `OR IGNORE`; `meta.changes` sesudah menambah riwayat bukan ukuran keberhasilan; "pernah Akad" dihitung sejak terakhir dibuka dari Tidak lanjut menurut `rowid`. Pesan penolakan dari trigger diterjemahkan menjadi 409 atau 422, bukan 500.

Mengganti nama tahap tidak mengubah riwayat, karena riwayat menyimpan ID tahap. Tahap Selesai dan Tidak lanjut tidak boleh diberi kolom papan.

## 6. Layar

- `StageMover` di rincian klien: pilihan tujuan dari `moves`, isian alasan yang muncul bila wajib, dan `ConfirmDialog` untuk Selesai, Tidak lanjut, dan membuka kembali.
- Isian alasan mengingatkan: jangan menulis omzet, modal, kinerja, atau hasil assessment.
- `StageHistory` di rincian klien. Alasan tidak ada di jawaban bagi QA, bukan disembunyikan layar.
- Halaman pengaturan tahap untuk Super Admin, meniru Kategori & Pilihan.
- Semua penulisan lewat `useGuardedWrite`; panel tetap memakai `key` akun dan ID klien.
- Sesudah berhasil, rincian, daftar, jumlah per tahap, dan pilihan saringan dimuat ulang.

## 7. Langkah pengerjaan

Semula diusulkan dua Pull Request. Keduanya akhirnya dikerjakan dalam **satu**, di branch `feature/client-stage`, karena mengubah berkas yang sama:

| # | Bagian |
|---|---|
| 1 | Pindah tahap dan riwayat: use case, penyimpanan, route, layar, dan test |
| 2 | Pengaturan nama tahap dan kolom papan |

## 8. Test yang wajib ada

- **Semua 121 pasangan** tahap asal dan tujuan untuk setiap peran, dicocokkan dengan tabel 2A, termasuk lewat permintaan API langsung.
- **Akad:** tahap 8–10 tidak tercapai tanpa Akad, juga sesudah dibuka kembali.
- **Bersamaan:** dua perpindahan; perpindahan dan ubah data; perpindahan dan arsip. Tepat satu berhasil.
- **Keutuhan:** kegagalan di setiap perintah batch tidak meninggalkan versi, riwayat, tahap, atau audit yang setengah jadi. Tahap di `clients` selalu sama dengan riwayat terakhir.
- **Alasan:** wajib, kosong, terlalu panjang, dan karakter tak terlihat; tidak ada di audit, log, atau jawaban bagi QA.
- **Pemalsuan:** tahap asal, pelaku, dan waktu dari luar.
- **Nama tahap** diganti: aturan, status, dan riwayat tidak berubah.
- **Layar:** akun, izin, atau klien berganti di tengah perpindahan; jawaban lama yang terlambat; tujuan yang sudah tidak berlaku.
- **Mutasi:** setiap perlindungan dirusak satu per satu, dan test harus gagal.

## 9. Yang perlu diketahui atau diputuskan

Tidak ada yang menahan bagian 1. Usulan berikut dipakai bila tidak ada keputusan lain:

| Hal | Usulan | Alasan |
|---|---|---|
| Panjang alasan | 1–500 huruf | Sesuai batas di database |
| Riwayat di rincian | 100 perpindahan terakhir | Lebih dari itu tidak wajar untuk satu klien |
| Nama tahap yang sama persis | Ditolak | Dua tahap bernama sama membingungkan di saringan dan papan |

## 10. Risiko

| Risiko | Penanganan |
|---|---|
| Aturan di layar dan server berbeda | Layar hanya menampilkan `moves` dari server |
| Penolakan trigger tampil sebagai galat 500 | Pesan trigger yang bisa muncul punya terjemahan dan test. Penolakan tahap asal dan arsip tidak bisa sampai ke sana, karena penjaga versi membatalkannya lebih dulu |
| Alasan memuat data keuangan | Diingatkan di isiannya; server tidak bisa mengenalinya (2B butir 9) |
