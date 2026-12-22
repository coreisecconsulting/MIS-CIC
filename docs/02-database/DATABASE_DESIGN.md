# Database Design

**Status:** accepted, disetujui 22 Desember 2026 · **Tanggal:** 22 Desember 2026
Dokumen terkait: [ERD](ERD.md) · [DATA_DICTIONARY](DATA_DICTIONARY.md) · [DRAFT_SQL_SCHEMA](DRAFT_SQL_SCHEMA.md) · [MIGRATION_STRATEGY](MIGRATION_STRATEGY.md)

## 1. Ringkasan

Rancangan berisi 75 tabel dalam 12 domain. Struktur Notion di spesifikasi tidak disalin, melainkan dinormalisasi hingga 3NF. Denormalisasi hanya dilakukan di tempat yang disebut di bagian 6. Tabel dibuat bertahap per fase, bukan sekaligus.

## 2. Batas D1 yang membentuk rancangan

| Batas (Free) | Nilai | Akibat |
|---|---|---|
| Rows read | 5 juta per hari | Index untuk setiap filter utama, tidak ada `SELECT` tanpa batas |
| Rows written | 100.000 per hari; setiap index menambah satu baris | Index dipilih hemat |
| Ukuran database | 500 MB | File di Drive, audit diarsipkan |
| Query per eksekusi Worker | 50; satu `batch()` dihitung satu | Query satu halaman digabung dalam batch |
| Parameter per query | 100 | Impor per 50 baris memakai banyak statement dalam satu batch |
| Kolom per tabel | 100 | Tabel terlebar, `clients`, punya 34 kolom |
| Pola `LIKE` | 50 byte | Kata kunci pencarian dipotong |
| Transaksi | Hanya `batch()` | Lihat bagian 5 |
| Konkurensi | Satu database memproses query satu per satu | Query pendek dan sedikit round trip |

Sumber: https://developers.cloudflare.com/d1/platform/limits/ dan https://developers.cloudflare.com/d1/platform/pricing/, diverifikasi 22 Desember 2026.

## 3. Konvensi

| Hal | Aturan |
|---|---|
| Primary key | TEXT UUIDv7 buatan aplikasi. Diperlukan karena `batch()` tidak bisa memakai hasil statement sebelumnya di kode aplikasi. Tabel log memakai INTEGER agar hemat |
| Kode bisnis | Kolom `code` terpisah dan unik, misalnya CIC-PRJ-2026-0001 |
| Waktu | `*_at` INTEGER epoch milidetik UTC; `*_on` TEXT tanggal WIB |
| Uang | `*_idr` INTEGER rupiah utuh |
| Foreign key | Selalu aktif di D1. Bawaan menolak penghapusan induk; `CASCADE` hanya untuk anak yang tidak bermakna sendiri |
| Soft delete | `archived_at` untuk master; `voided_at` untuk uang; `left_at` dan `revoked_at` untuk akses |
| Optimistic locking | Kolom `version` di tabel yang disunting bersama |
| Enum | `CHECK` untuk status yang dipakai logika kode; `master_options` untuk pilihan yang boleh diubah pengguna |
| Default | Hanya untuk nilai awal yang aman, misalnya status `draft` |

## 4. Jawaban atas 16 perhatian khusus

1. **Identitas.** `users` adalah satu-satunya pemilik nama, email, dan WA akun. `consultants` dan `members` adalah profil 1:1 dari `users`. `realm` memisahkan pintu login. `clients` adalah usaha, bukan akun, dan boleh terhubung ke satu member. Data pemilik di `clients` tetap disimpan karena klien bisa masuk tanpa akun, dan pemilik usaha belum tentu orang yang mendaftar.
2. **System roles dan project roles.** Peran sistem ada di `user_roles`; peran proyek ada di `project_members.project_role`. Izin akhir dihitung dari keduanya.
3. **Delegasi per kelompok data.** `client_delegations` menentukan siapa, klien mana, dan proyek mana. `client_delegation_groups` menentukan kelompok yang boleh dilihat. Kolom tambahan juga punya `field_group`.
4. **Pencabutan otomatis.** Akses dihitung saat dibaca: delegasi belum dicabut, belum kedaluwarsa, proyek masih aktif, dan orangnya masih anggota. Menutup proyek langsung mematikan akses, tanpa menunggu cron.
5. **Penggabungan IBC dan Pre-Assessment.** Buat program baru, terbitkan versinya, lalu isi `replaced_by_program_id` pada dua program lama. Penugasan lama tetap memakai versi lamanya.
6. **Workflow yang berubah.** `program_versions` yang sudah terbit tidak boleh diubah. Penugasan mengunci satu versi, sehingga tahap dan checklist historis tetap utuh.
7. **Assignment, project, dan assessment.** Proyek menyimpan klien dan tim; penugasan menyimpan program dan tahap; submission menyimpan hasil. Masing-masing fakta hanya ada di satu tempat ([ADR-0007](../01-architecture/adr/ADR-0007-assignment-belongs-to-project.md)).
8. **Custom fields.** Definisi relasional dengan nilai JSON; lihat bagian 7.
9. **Double booking.** Primary key `(resource_key, slot_start_at)` di `booking_slots`.
10. **Kode proyek.** `number_sequences` dinaikkan dan proyek dibuat dalam satu batch. Kunci idempotensi yang ganda membatalkan seluruh batch, sehingga nomor tidak terbuang.
11. **Pembagian penghasilan.** `compensation_plans` berversi, dengan satu versi berstatus `approved` per proyek. Aplikasi memeriksa bahwa porsi lembaga ditambah semua alokasi sama dengan dasar pembagian.
12. **Nilai uang.** INTEGER rupiah dan basis poin. Tidak ada tipe REAL.
13. **File Drive.** `files` hanya menyimpan ID, nama, tipe, dan ukuran.
14. **Idempotency.** `dedupe_key` di `integration_jobs` dan `notifications`; `idempotency_key` di tabel yang diisi pengguna.
15. **Versioning.** `document_versions`, `assessment_submissions`, dan `form_versions` hanya bertambah. Setiap `qa_reviews` menempel pada satu submission.
16. **Status CRM dan portal.** Keduanya dibaca dari `clients.crm_stage_id` ([ADR-0008](../01-architecture/adr/ADR-0008-canonical-crm-stages.md)).

## 5. Pola penulisan atomik

### Nomor urut dan proyek

```sql
-- Dijalankan dalam satu db.batch()
INSERT INTO number_sequences (scope_key, last_value) VALUES ('project:2026', 1)
ON CONFLICT (scope_key) DO UPDATE SET last_value = last_value + 1;

INSERT INTO projects (id, code, name, client_id, idempotency_key, created_by, created_at, updated_at)
SELECT ?1, printf('CIC-PRJ-%d-%04d', 2026, last_value), ?2, ?3, ?4, ?5, ?6, ?6
FROM number_sequences WHERE scope_key = 'project:2026';
```

Tahun dalam kode memakai kalender WIB. Setelah nomor 9999, kode menjadi lima digit tanpa masalah.

### Slot jadwal

```sql
WITH RECURSIVE slot(t) AS (
  SELECT ?1 UNION ALL SELECT t + 1800000 FROM slot WHERE t + 1800000 < ?2
)
INSERT INTO booking_slots (resource_key, slot_start_at, meeting_id)
SELECT ?3, t, ?4 FROM slot;
```

Slot kedua yang sama memicu error unik dan membatalkan seluruh rapat. Membatalkan rapat menghapus slotnya dalam batch yang sama.

### Optimistic locking di dalam batch

```sql
UPDATE projects SET name = ?1, version = version + 1, updated_at = ?2
WHERE id = ?3 AND version = ?4;
SELECT CASE WHEN changes() = 1 THEN 1 ELSE json('stale_version') END;
-- statement berikutnya hanya tersimpan bila penjaga di atas lolos
```

`json()` dengan teks yang tidak valid memicu error dan membatalkan batch. Pola ini lulus test di D1 lokal (`d1-unit-of-work.integration.test.ts`) dan perlu diulang di D1 development setelah deploy pertama. Bila di sana tidak berjalan, cadangannya adalah tabel penjaga dengan `CHECK (ok = 1)`, atau statement lanjutan yang mensyaratkan versi baru.

### Klaim job

```sql
UPDATE integration_jobs
SET status = 'running', attempts = attempts + 1, lease_until = ?1
WHERE id = ?2 AND next_attempt_at <= ?3
  AND (status IN ('pending','failed') OR (status = 'running' AND lease_until < ?3))
RETURNING id, kind, payload_json, attempts;
```

## 6. Normalisasi dan denormalisasi

Tidak disimpan karena bisa dihitung: jumlah revisi, provinsi konsultan, status klien, program dan tahap proyek, status pembayaran anggota, serta status "lewat tenggat".

Denormalisasi yang disengaja:

| Data | Alasan | Cara menjaga |
|---|---|---|
| `assignments.current_stage_id` | Papan kanban dibaca jauh lebih sering daripada berubah | Ditulis dalam batch yang sama dengan riwayat |
| `clients.crm_stage_id` | Sama | Sama |
| `compensation_allocations.amount_idr` | Bukti nominal saat disetujui | Versi yang disetujui tidak diubah |
| `daily_metrics` | Grafik tren tanpa memindai tabel | Bisa dihitung ulang |
| `members.business_name` dan `clients.business_name` | Yang pertama isian pendaftaran, yang kedua data kerja Tim Pusat | Disalin sekali saat pengajuan pertama |

## 7. Kolom tambahan: EAV, JSON, atau relational

| Kriteria | Tabel relasional baru | EAV | JSON di baris pemilik |
|---|---|---|---|
| Menambah kolom tanpa migration | Tidak | Ya | Ya |
| Rows read untuk 50 data dengan 10 kolom | 50 | sekitar 550 | 50 |
| Penjagaan tipe | Database | Lemah | Aplikasi |
| Filter | Index biasa | Index per nilai | `json_extract`; index ekspresi bila perlu |
| Foreign key ke pilihan | Ya | Bisa | Tidak |
| Ekspor dan impor | Mudah | Perlu pivot | Mudah |

**Rekomendasi: JSON**, dengan definisi relasional. Kolom inti yang dipakai aturan bisnis tetap kolom biasa. Bila sebuah kolom tambahan sering dipakai untuk filter, kolom itu diberi index ekspresi lewat migration. Hal yang sama berlaku untuk jawaban formulir: definisi berversi dan jawaban berbentuk JSON.

## 8. Referential integrity yang tidak dijaga database

SQLite tidak bisa menjaga semua aturan. Aturan berikut dijaga use case dan diuji:

- Pilihan `master_options` berasal dari kelompok yang benar (misalnya `sector_option_id` dari `business_sector`).
- `assignments.current_stage_id` milik `program_version_id` yang sama.
- `assignment_members` dan `project_tasks.assignee_user_id` berasal dari proyek yang sama.
- Delegasi memakai klien milik proyeknya.
- `client_results` hanya dari submission berstatus `passed`.
- `users.realm` cocok dengan profilnya.
- `booking_slots.resource_key` merujuk pengguna atau akun Zoom yang ada.

## 9. Strategi index

1. Index dibuat untuk filter dan urutan yang nyata, dan diperiksa dengan `EXPLAIN QUERY PLAN`.
2. Partial index untuk data aktif, misalnya notifikasi belum dibaca dan tugas belum selesai. Index lebih kecil dan biaya tulisnya lebih rendah.
3. Foreign key yang sering dipakai `JOIN` diberi index. Kolom audit seperti `created_by` tidak.
4. Pencarian teks memakai `LIKE '%kata%'` dengan pemindaian. Ini wajar sampai sekitar 5.000 konsultan atau klien; setelahnya pertimbangkan FTS5.

Index utama:

| Kebutuhan | Index |
|---|---|
| Daftar klien per tahap | `ix_clients_stage (crm_stage_id, created_at)` |
| Follow up jatuh tempo per PIC | `ix_followups_open (pic_user_id, due_on)` |
| Antrean QA | `ix_submissions_queue (status, submitted_at)` |
| Tugas terbuka per orang | `ix_tasks_assignee_open (assignee_user_id, due_on)` |
| Notifikasi belum dibaca | `ix_notifications_unread (user_id)` |
| Job yang siap dicoba | `ix_jobs_due (next_attempt_at)` |
| Delegasi aktif | `ux_delegations_active (user_id, client_id, project_id)` |

## 10. Contoh query utama

**Hak akses klien.** Tanpa baris hasil berarti tidak ada akses.

```sql
SELECT g.field_group
FROM client_delegations d
JOIN projects p ON p.id = d.project_id AND p.status IN ('preparation','running','on_hold')
JOIN project_members m ON m.project_id = d.project_id AND m.user_id = d.user_id AND m.left_at IS NULL
JOIN client_delegation_groups g ON g.delegation_id = d.id
WHERE d.user_id = ?1 AND d.client_id = ?2
  AND d.revoked_at IS NULL AND (d.expires_at IS NULL OR d.expires_at > ?3);
```

**Daftar konsultan bersedia di satu provinsi, dengan expertise tanpa N+1.**

```sql
SELECT c.id, c.code, u.full_name, u.phone_e164, ci.name AS city,
  (SELECT group_concat(o.label, ', ') FROM consultant_options co
   JOIN master_options o ON o.id = co.option_id
   WHERE co.consultant_id = c.id AND o.set_key = 'expertise') AS expertise
FROM consultants c
JOIN users u ON u.id = c.user_id
JOIN cities ci ON ci.code = c.city_code
WHERE c.archived_at IS NULL AND c.is_available = 1 AND ci.province_code = ?1
ORDER BY u.full_name LIMIT ?2 OFFSET ?3;
```

**Status pembayaran per anggota.**

```sql
SELECT a.project_member_id, a.amount_idr,
  COALESCE((SELECT SUM(p.amount_idr) FROM payouts p
            WHERE p.project_member_id = a.project_member_id AND p.voided_at IS NULL), 0) AS paid_idr
FROM compensation_allocations a
JOIN compensation_plans cp ON cp.id = a.plan_id
WHERE cp.project_id = ?1 AND cp.status = 'approved';
```

**To-do gabungan.** Tidak ada penyalinan data.

```sql
SELECT 'personal' AS source, id, title, due_on FROM personal_todos WHERE user_id = ?1 AND done_at IS NULL
UNION ALL
SELECT 'task', id, title, due_on FROM project_tasks WHERE assignee_user_id = ?1 AND status <> 'done'
UNION ALL
SELECT 'followup', f.id, c.business_name, f.due_on
FROM client_followups f JOIN clients c ON c.id = f.client_id
WHERE f.pic_user_id = ?1 AND f.done_at IS NULL
ORDER BY due_on LIMIT 50;
```

## 11. Pagination

Tabel bernomor halaman memakai `LIMIT` dan `OFFSET` karena spesifikasi meminta nomor halaman. Halaman jauh ikut membaca baris yang dilewati; ini wajar untuk ribuan data. Riwayat aktivitas dan notifikasi memakai keyset pagination. Jumlah total dihitung dengan filter yang sama dan disimpan di frontend selama filter tidak berubah.

## 12. Hubungan antartabel yang penting

| Hubungan | Kardinalitas | Catatan |
|---|---|---|
| users – consultants, users – members | 1 : 0..1 | Dijaga `UNIQUE (user_id)` |
| members – clients | 0..1 : 0..1 | Dijaga `UNIQUE (member_id)` |
| clients – projects | 1 : N | Satu klien bisa punya beberapa proyek |
| projects – users | N : M | Lewat `project_members`; riwayat keluar masuk tersimpan |
| projects – assignments | 1 : N | IBC lalu Pre-Assessment dalam satu proyek |
| assignments – project_members | N : M | Tepat satu `primary` |
| assessment_submissions – qa_reviews | 1 : 0..1 | Revisi membuat submission baru |
| meetings – meeting_minutes | 1 : 0..1 | Dibuat bersama rapat proyek dan sesi konsultasi |
| compensation_plans – compensation_allocations | 1 : N | Satu baris per anggota |

Semua relasi lain ada di Data Dictionary pada kolom Kunci.

## 13. Retensi, privasi, dan batas akses

| Data | Retensi usulan (menunggu Q-12) |
|---|---|
| Sesi kedaluwarsa | 30 hari |
| Notifikasi yang sudah dibaca | 90 hari |
| Job berhasil | 30 hari |
| Audit | 12 bulan di D1, lalu diekspor ke Drive |
| Klien tidak lanjut | 24 bulan, lalu dianonimkan |
| Data keuangan | 10 tahun |

Penghapusan atas permintaan subjek data dilakukan dengan anonimisasi: nama, email, dan WA diganti, sedangkan catatan keuangan dan audit tetap ada. Hanya Worker API yang memiliki binding D1. Akses konsol dibatasi ke pemilik akun.

## 14. Backup dan recovery

| Lapisan | Cara | Batas |
|---|---|---|
| Salah ubah data | Time Travel D1, ke menit mana pun | 7 hari pada Free, 30 hari pada Paid |
| Sebelum migration produksi | Catat bookmark, lalu jalankan migration | Sama |
| Bencana atau salah hapus akun | Ekspor SQL mingguan, dienkripsi, disimpan di Shared Drive | 8 mingguan dan 12 bulanan |

Restore Time Travel menimpa database di tempat, jadi data setelah titik itu hilang. Latihan restore dilakukan sekali sebelum go-live dan tiap enam bulan. Target: kehilangan data paling lama 1 minggu untuk skenario bencana, dan hitungan menit untuk kesalahan data biasa.

## 15. Potensi bottleneck

| Potensi masalah | Kapan terasa | Tindakan |
|---|---|---|
| Rows read habis | Sekitar 600 pengguna aktif harian menurut simulasi | Workers Paid, kurangi hitungan ulang |
| Penulisan `audit_logs` (tiga index) | Pengguna aktif tinggi | Kurangi index, catat pembukaan klien sekali per sesi per klien |
| Database memproses query satu per satu | Laporan berat saat jam sibuk | `daily_metrics`, jalankan di luar jam kerja |
| Latensi ke lokasi database | Sejak awal | Pilih location hint Asia Pasifik saat membuat database |
| Ukuran 500 MB | Bergantung pada audit | Arsip dan pantau |
