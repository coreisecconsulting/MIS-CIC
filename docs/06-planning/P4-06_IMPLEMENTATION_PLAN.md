# P4-06 Ubah, Arsip, dan PIC: Rencana Pengerjaan

**Status:** proposed, **belum dikerjakan** · **Tanggal:** 25 Desember 2026

Merinci P4-06 di [PHASE_4_PLAN](PHASE_4_PLAN.md). Izin, isian, dan arti arsip mengikuti bagian 2A, 2B, dan 2E yang sudah diputuskan. Dimulai sesudah P4-05 digabung dan pemilik proyek memberi aba-aba.

## 1. Hasil untuk pengguna

- Dari rincian klien, Super Admin, Operasional, dan Marketing bisa mengubah data, termasuk menunjuk PIC. Setiap orang hanya melihat isian yang boleh diubahnya.
- Bila orang lain sudah mengubah klien yang sama, penyimpanan ditolak dengan penjelasan. Tidak ada yang tertimpa diam-diam.
- Super Admin dan Operasional bisa mengarsipkan klien yang datanya salah atau ganda, dan memulihkannya. Tahapnya tidak berubah.

## 2. Yang tidak termasuk

Pindah tahap (P4-07), papan (P4-08), follow up (P4-09), impor dan ekspor klien, penggabungan klien ganda, pemberitahuan ke PIC, dan penghapusan permanen. `DELETE /clients/{id}` yang masih tertulis di `API_STANDARDS.md` dihapus dari sana.

## 3. Siapa boleh apa

| Tindakan | Super Admin | Operasional | Marketing | Manajemen | QA | Konsultan, member |
|---|---|---|---|---|---|---|
| Ringkasan, identitas, profil usaha, kelayakan, sumber, PIC | ya | ya | ya | 403 | 403 | 403 |
| SDM, operasional, keuangan, kinerja | ya | ya | 403 | 403 | 403 | 403 |
| Arsip dan pulihkan | ya | ya | 403 | 403 | 403 | 403 |
| Kode, tahap, pembuat, waktu, alasan tidak lanjut | tidak lewat jalan ini: 400 | sama | sama | 403 | 403 | 403 |

Mengubah sebuah isian butuh izin **melihat dan mengubah** kelompoknya dengan cakupan `all` (`assertWritable`). Arsip dan pulihkan butuh `clients.archive` dan `clients.read`, keduanya `all`; izin mengubah saja tidak cukup.

## 4. API

| Endpoint | Isi | Jawaban |
|---|---|---|
| `PATCH /clients/{id}` | `version`, dan hanya isian yang diubah. `null` mengosongkan isian yang tidak wajib | `{ status: "updated", version }` atau `{ status: "same-phone", matches }` |
| `POST /clients/{id}/archive` | `version` | `{ version }` |
| `POST /clients/{id}/restore` | `version` | `{ version }` |

Ketiganya memakai `requires(...)` dan `sameActor`. Urutan pemeriksaan: izin dasar, bentuk isian, izin setiap isian, klien ada (404), versi (409 `STALE_VERSION`), keadaan arsip (422), lalu rujukan (400 di isiannya).

- **WA diubah:** aturannya sama dengan menambah klien. Klien **lain** dengan nomor itu ditampilkan dulu, lalu pengguna memutuskan lewat `confirmSamePhone`. Tidak dijalankan bila nomornya tidak berubah.
- **Tanpa perubahan nyata:** tidak ada yang ditulis, versi tetap, dan tidak ada audit.
- **Kiriman ulang** sesudah jawaban hilang dijawab 409, karena versinya sudah naik. Layar memuat data terbaru, dan pengguna melihat perubahannya sudah tersimpan.

## 5. Penyimpanan

Tanpa migration, izin, atau dependency baru. Kolom `version`, `updated_at`, dan `archived_at` sudah ada sejak `0007`.

1. **Hanya kolom yang berubah yang masuk ke `UPDATE`**, dari daftar kolom tetap di kode. Berbeda dari konsultan, yang menulis ulang seluruh profil: di sini penulisan ulang bisa menyentuh kelompok yang tidak terlihat oleh pengubahnya.
2. Kolom yang dibaca untuk membandingkan juga hanya kolom yang dikirim, ditambah `version` dan `archived_at`.
3. `WHERE id = ? AND version = ? AND archived_at IS NULL`, lewat `addVersioned`. Dua penyimpanan bersamaan: satu berhasil, satu 409.
4. Pilihan, sumber, dan PIC yang **berubah** diperiksa lagi di dalam batch, seperti P4-04. Pilihan lama yang sudah nonaktif, atau PIC yang akunnya sudah nonaktif, boleh dipertahankan, tetapi tidak bisa dipilih lagi.
5. Audit di batch yang sama: `client.updated` dengan nama kolom saja, `client.archived`, dan `client.restored`.
6. Arsip dan pulihkan hanya menulis `archived_at`, `updated_at`, dan `version`. Trigger `0009` tidak tersentuh: tidak ada `id`, `code`, `created_by`, `created_at`, `crm_stage_id`, atau `lost_reason` di `UPDATE` mana pun.

Satu versi berlaku untuk seluruh klien. Akibatnya, bila Operasional mengubah keuangan, Marketing yang sedang mengubah alamat klien yang sama juga diminta memuat ulang. Jawabannya tidak menyebut kolom mana yang berubah.

## 6. Layar

- `ClientForm` dipakai untuk menambah dan mengubah. Saat mengubah, isian terisi nilai sekarang, dan hanya yang disentuh pengguna yang dikirim.
- Pilihan yang sudah nonaktif tetap tampil sebagai nilai sekarang dengan keterangan "tidak aktif".
- Rincian klien mendapat tombol **Ubah**, **Arsipkan**, dan **Pulihkan** sesuai izin, dengan `ConfirmDialog`. Klien terarsip hanya bisa dipulihkan.
- Data berubah oleh orang lain: isian pengguna **tetap di layar**, dengan pesan dan tombol untuk memuat data terbaru.
- Formulir dipasang dengan `key` dari `useAuthorizationKey()` dan ID klien, dan semua penulisan lewat `useGuardedWrite`, supaya isian tidak pernah terkirim ke klien atau atas nama akun lain.
- Rincian perlu mengirim kode provinsi di samping kota, supaya pilihan wilayah bisa terisi. Kelompok datanya tetap sama.

## 7. Langkah pengerjaan

| # | Bagian | Selesai bila |
|---|---|---|
| 0 | Catatan rendah dari tinjauan P4-05 (bagian 11) | Test untuk setiap butir |
| 1 | Kontrak dan aturan domain: perubahan sebagian, keadaan arsip | Test domain untuk semua cabang |
| 2 | Use case dan penyimpanan `PATCH` | Test D1: hanya kolom yang berubah ditulis; batch batal utuh |
| 3 | Arsip dan pulihkan | Test izin dan keadaan |
| 4 | Route, audit, dan nama tindakan di Riwayat Aktivitas | `access.integration.test.ts` hijau |
| 5 | Layar ubah, lalu arsip dan pulihkan | Test akun dan izin berganti; Chrome 1280 dan 375 px |
| 6 | Dokumen, tinjauan konteks baru, perbaikan | GO tanpa temuan yang menahan |

Satu Pull Request, branch `feature/client-edit-archive`.

## 8. Test yang wajib ada

- **Kolom tersembunyi:** Marketing mengubah nama usaha; SDM, operasional, keuangan, dan kinerja di database tetap sama persis. Mengirim kolom itu, juga `null`, ditolak 403 tanpa perubahan.
- **Bersamaan:** dua `PATCH` dengan versi sama; `PATCH` dan arsip; arsip ganda. Tepat satu berhasil, dan jumlah auditnya cocok.
- **Peran:** setiap peran untuk ketiga endpoint, peran gabungan, cakupan `own`, dan izin yang dicabut di antara dua permintaan.
- **Pemalsuan:** kode, tahap, pembuat, waktu, alasan, dan versi dari luar.
- **Rujukan:** pilihan dari kelompok lain, nonaktif, PIC konsultan atau nonaktif, dan yang berubah tepat sebelum tersimpan.
- **Arsip:** tahap dan riwayat tidak berubah; klien terarsip tidak bisa diubah; hilang dari daftar aktif dan muncul di arsip.
- **WA:** klien yang sama tidak memperingatkan dirinya sendiri; tidak ada klien lain yang tertimpa.
- **Audit dan pesan kesalahan** tidak memuat isi kolom.
- **Layar:** akun berganti saat mengubah atau mengonfirmasi arsip; jawaban lama yang terlambat; pindah ke klien lain saat penyimpanan berjalan.
- **Mutasi:** setiap perlindungan di atas dirusak satu per satu, dan test harus gagal.

## 9. Yang perlu diketahui atau diputuskan

Tidak ada yang menahan pengerjaan. Usulan berikut dipakai bila tidak ada keputusan lain:

| Hal | Usulan | Alasan |
|---|---|---|
| Alasan saat mengarsipkan | Tidak diminta | Belum ada di keputusan mana pun, dan tidak ada kolomnya. Menambahkannya butuh migration |
| Klien yang sedang didampingi (tahap 8–9) | Boleh diarsipkan, dengan peringatan di konfirmasi | Aturan 2A tidak membatasi arsip menurut tahap |
| PIC yang akunnya dinonaktifkan | Tetap tercatat sampai diganti | Riwayat penanggung jawab tidak hilang diam-diam |

## 10. Risiko

| Risiko | Penanganan |
|---|---|
| Formulir ubah mengosongkan data yang tidak dilihat pengguna | Kolom yang tidak disentuh tidak dikirim, dan server hanya menulis kolom yang dikirim |
| `ClientForm` menjadi terlalu besar | Isian tetap satu komponen; pengiriman tambah dan ubah dipisah |
| Dua orang mengerjakan klien yang sama sering bertabrakan | Isian tetap di layar sesudah 409. Versi per kelompok data baru dipertimbangkan bila benar-benar mengganggu |

## 11. Dibawa dari tinjauan P4-05

Tinjauan konteks baru menjawab **GO**: tidak ada celah izin, isolasi akun, atau integritas data. Butir berikut bertingkat rendah dan tidak menahan. Diusulkan dikerjakan lebih dulu, karena P4-06 memakai bagian yang sama.

| Butir | Perbaikan |
|---|---|
| Bila server dan `/me` terus berbeda soal siapa yang masuk, daftar meminta ulang tanpa henti dan bisa menghabiskan kuota harian. Pergantian akun biasa berhenti sendiri | Pulihkan otomatis satu kali, lalu tampilkan galat dengan tombol coba lagi |
| Penolakan lama yang terlambat memuat ulang identitas di akun baru | Abaikan bila pengguna yang memulai pembacaannya sudah berganti |
| Isi yang dikirim bukan sebagai JSON diabaikan, lalu dijawab daftar tanpa saringan. Datanya memang boleh dilihat peminta | Tolak di pemeriksa isian bersama |
| Catatan pemakaian D1 terlalu rendah. Dengan 3.000 klien, sekali membuka daftar membaca sekitar 6.300 baris, atau kira-kira 790 kali buka per hari sebelum kuota gratis habis | Perbaiki dokumennya, lalu simpan pilihan saringan lebih lama |
| Urutan pasti, data sementara saat izin berubah, dan pemakaian `apiSearch` belum dijaga test | Tambah test |
