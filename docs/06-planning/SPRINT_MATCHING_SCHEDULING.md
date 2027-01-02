# Sprint Matching & Scheduling

**Status:** disetujui pemilik proyek secara konseptual, 2 Januari 2027, dengan penyesuaian yang sudah dimuat di sini. Keputusan di [bagian 12](#12-keputusan-stakeholder) masih **provisional** sampai disetujui stakeholder.

**Belum boleh dimulai.** Implementasi menunggu instruksi pemilik proyek sesudah cutover #209 selesai. Belum ada kode, migration, atau izin baru.

**Tujuan:** Lead Consultant mendapat tiga rekomendasi konsultan yang bisa dijelaskan dan memilih satu; Operasional menawarkan jadwal tanpa bentrok; konsultan dan klien mengonfirmasinya.

**Mencakup:** Milestone 4 di [rencana cepat](FAST_DEVELOPMENT_PLAN.md) (SC-01, SC-02, AT-01), AS-01, sebagian AS-04, FR-SCH-01, FR-CON-06, BR-06, dan BR-13. Kalender dan rekomendasi semula ditunda (Q-41) atau opsional; sprint ini memajukannya atas permintaan pemilik proyek.

**Tidak termasuk:** Zoom, Google Calendar, email, pengingat otomatis, notulensi, rapat proyek, dan penugasan proyek. Peran Lead Consultant dibuat di tugas 3A, bukan di sini.

## 1. Gap analysis

| # | Kebutuhan | Yang sudah ada | Yang kurang |
|---|---|---|---|
| 1 | Jadwal mingguan | `consultants.is_available`, satu sakelar umum | Shift dan jadwal per hari |
| 2 | Cuti dan tanggal tertentu | – | Pengecualian per tanggal, hari tutup lembaga (Q-32) |
| 3 | Preferensi klien | Pertanyaan 33–35 berupa teks bebas | Pilihan hari dan shift yang bisa dihitung |
| 4 | Rekomendasi | `ASSIGNABLE_CONSULTANT`, `hasExpertise`, `servesProvince`; saringan di Database Konsultan | Kebutuhan yang terstruktur, skor, jadwal, beban |
| 5 | Pemilihan oleh Lead Consultant | Pemilih anggota proyek, menurut nama | Peran dan izinnya (3A, Q-60), pilihan dari rekomendasi, alasan pilihan manual |
| 6 | Konfirmasi | Status pengajuan `scheduled`, belum pernah diisi | Jawaban dua pihak |
| 7 | Anti bentrok | [ADR-0011](../01-architecture/adr/ADR-0011-booking-slots-unique-key.md) disetujui, tabelnya belum ada | `booking_slots` dan pemesanan atomik |
| 8 | Penjelasan AI | – | Seluruhnya, opsional |

Empat kenyataan yang memengaruhi rancangan:

- **Kebutuhan klien berupa teks, sedangkan expertise berupa pilihan.** Operasional yang menerjemahkannya dengan memilih expertise. Jawaban formulir tidak dibaca mesin pencocok, jadi sprint ini tidak menunggu Q-63.
- **Akun konsultan baru dan hasil impor selalu nonaktif** (Q-33), sehingga mereka belum bisa dipilih maupun mengisi jadwalnya. Tanpa pengaktifan akun, rekomendasi production akan kosong.
- **Banyak klien tidak punya akun**, karena dimasukkan Tim Pusat dan pendaftaran masih tertutup. Jawaban klien harus bisa dicatat petugas.
- **Peran Lead Consultant belum ada di aplikasi.** Tanpa tugas 3A, tidak ada yang bisa memilih konsultan. Fiturnya bisa dibuat dan diuji lebih dulu, tetapi belum bisa dipakai.

## 2. Keputusan rancangan

1. **Satu modul `scheduling`** memiliki semua tabel baru, sesuai [MODULE_BOUNDARIES](../01-architecture/MODULE_BOUNDARIES.md). Pencocokan adalah fungsi murni di `domain`.
2. **Memilih konsultan dan menawarkan jadwal adalah dua langkah dengan dua izin.** Lead Consultant memilih, Operasional menawarkan. Siapa yang memilih dan alasannya tersimpan terpisah dari sesinya.
3. **Migration tidak membagikan izin.** Kunci izin ada di kode, tetapi tidak dimiliki peran mana pun, termasuk Super Admin, sehingga endpoint baru menjawab 403. Pengecualiannya hanya setelan di butir 7, yang memakai izin lama. Pembagiannya satu migration kecil tersendiri (T11), sesudah stakeholder menyetujui.
4. **Jadwal mingguan berulang ditambah pengecualian**, menggantikan draf `consultant_availability` per tanggal. Konsultan mengisi sekali, bukan setiap minggu.
5. **Shift untuk memilih, slot 30 menit untuk mengunci.** Sesi berdurasi 30–120 menit, kelipatan 30, dan muat di dalam satu shift.
6. **Tawaran langsung mengunci slot**, untuk konsultan dan klien. Tawaran yang lewat waktu kedaluwarsa saat slotnya dibutuhkan, tanpa cron.
7. **Hari layanan, shift, dan lama tawaran bisa diatur** Super Admin dengan izin `master-data.manage` yang sudah ada, tanpa migration.
8. **Menjadi peserta sesi tidak memberi akses data klien.** Delegasi tetap satu-satunya jalan.
9. **Tahap CRM tidak berubah otomatis.** Status pengajuan menjadi `scheduled` saat kedua pihak setuju, lewat fungsi milik modul `clients`.
10. **AI tidak pernah menentukan urutan.** Tanpa AI, semua fitur tetap lengkap.

### Pembagian wewenang (provisional, Q-77)

| Kunci izin | Untuk | Usulan penerima |
|---|---|---|
| `scheduling.read` | Melihat kebutuhan, sesi, dan riwayatnya | Operasional, Lead Consultant, Super Admin (pengawasan) |
| `scheduling.needs.manage` | Memverifikasi kebutuhan dan tanggal tutup | Operasional |
| `scheduling.select` | Melihat rekomendasi dan memilih konsultan | Lead Consultant |
| `scheduling.offers.manage` | Menawarkan, menjadwal ulang, membatalkan, mencatat hasil | Operasional |
| `scheduling.answers.record` | Mencatat jawaban WhatsApp (Q-65) | Operasional |
| `scheduling.respond` (own) | Jadwal dan jawaban milik sendiri | Konsultan |
| `portal.schedule` (own) | Preferensi dan jawaban milik sendiri | Member |

Marketing tidak mendapat satu pun. Manajemen dan QA tidak diusulkan. Lead Consultant melihat layanan, expertise, bidang usaha, dan wilayah kebutuhan; nama usaha dan kontak klien tidak, sampai Q-60 dijawab.

## 3. ERD

```mermaid
erDiagram
  consultants ||--o| consultant_schedules : "versi jadwal"
  consultant_schedules ||--o{ consultant_weekly_shifts : "hari dan shift"
  consultation_shifts ||--o{ consultant_weekly_shifts : ""
  consultants ||--o{ consultant_date_exceptions : "cuti atau buka khusus"
  clients ||--o{ matching_needs : ""
  consultation_requests |o--o{ matching_needs : "paling banyak satu aktif"
  matching_needs ||--o{ matching_need_expertise : ""
  matching_needs ||--o{ matching_need_shifts : "preferensi klien"
  matching_needs ||--o{ matching_selections : "paling banyak satu aktif"
  consultants ||--o{ matching_selections : "dipilih"
  matching_selections ||--o{ meetings : "tawaran"
  matching_needs ||--o{ meetings : "paling banyak satu aktif"
  meetings ||--|{ meeting_participants : "konsultan dan klien"
  meetings ||--o{ booking_slots : "kunci slot"
  meetings |o--o| meetings : "dijadwal ulang dari"
```

Dua tabel berdiri sendiri: `scheduling_closed_dates` (tanggal tutup lembaga) dan `scheduling_settings` (satu baris setelan).

## 4. Rancangan migration

Dua berkas, hanya menambah. Diperiksa 2 Januari 2027: migration terakhir di `development` adalah `0015`, dan tidak ada branch terbuka yang membawa migration. `0016` dipakai PR #250 (daftar pengajuan), jadi sprint ini memakai `0017` dan `0018`; alokasinya dicatat di [rencana cepat](FAST_DEVELOPMENT_PLAN.md). Nomor harus digabung berurutan, karena latihan backup production menolak urutan lain. Nomornya diperiksa ulang saat T1 dan T3 dimulai.

SQL di bawah dipasang lewat Wrangler ke **D1 lokal** di atas `0001`–`0015`, lalu diuji: 20 tawaran bersamaan, bentrok konsultan dan klien, pemulihan slot kedaluwarsa, pembatasan pilihan, dua jenis jawaban, foreign key, dan index. Yang belum: D1 Cloudflare, dibuktikan di pemasangan development (T10).

### `0017_consultant_schedules.sql`

```sql
-- Menit dihitung dari 00.00 WIB. Jam shift tidak diubah: nonaktifkan, lalu buat yang baru.
CREATE TABLE consultation_shifts (
  id TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 40),
  start_minute INTEGER NOT NULL CHECK (start_minute BETWEEN 0 AND 1410 AND start_minute % 30 = 0),
  end_minute INTEGER NOT NULL CHECK (end_minute BETWEEN 30 AND 1440 AND end_minute % 30 = 0),
  -- Hari berlakunya: bit 0 = Senin sampai bit 6 = Minggu.
  weekday_mask INTEGER NOT NULL DEFAULT 127 CHECK (weekday_mask BETWEEN 1 AND 127),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order INTEGER NOT NULL,
  CHECK (end_minute > start_minute)
);
INSERT INTO consultation_shifts (id, name, start_minute, end_minute, sort_order) VALUES
  ('shift-1', 'Shift 1', 420, 540, 1),
  ('shift-2', 'Shift 2', 540, 660, 2),
  ('shift-3', 'Shift 3', 660, 780, 3),
  ('shift-4', 'Shift 4', 780, 900, 4),
  ('shift-5', 'Shift 5', 900, 1020, 5);
CREATE TRIGGER consultation_shifts_hours_fixed
BEFORE UPDATE OF id, start_minute, end_minute ON consultation_shifts
BEGIN
  SELECT RAISE(ABORT, 'shift_hours_are_fixed');
END;

-- Tanpa baris di sini berarti konsultan belum pernah mengisi jadwalnya.
CREATE TABLE consultant_schedules (
  consultant_id TEXT NOT NULL PRIMARY KEY REFERENCES consultants (id),
  updated_by TEXT NOT NULL REFERENCES users (id),
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE consultant_weekly_shifts (
  consultant_id TEXT NOT NULL REFERENCES consultant_schedules (consultant_id),
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  shift_id TEXT NOT NULL REFERENCES consultation_shifts (id),
  PRIMARY KEY (consultant_id, weekday, shift_id)
) WITHOUT ROWID;

-- Tanpa kolom alasan: alasan cuti bisa bersifat pribadi dan tidak dibutuhkan.
CREATE TABLE consultant_date_exceptions (
  id TEXT NOT NULL PRIMARY KEY,
  consultant_id TEXT NOT NULL REFERENCES consultants (id),
  kind TEXT NOT NULL CHECK (kind IN ('unavailable', 'available')),
  starts_on TEXT NOT NULL CHECK (starts_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  ends_on TEXT NOT NULL CHECK (ends_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  -- NULL berarti sepanjang hari.
  shift_id TEXT REFERENCES consultation_shifts (id),
  created_by TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  revoked_at INTEGER,
  CHECK (ends_on >= starts_on)
);
CREATE INDEX ix_date_exceptions_consultant ON consultant_date_exceptions (consultant_id, ends_on)
  WHERE revoked_at IS NULL;

CREATE TABLE scheduling_closed_dates (
  closed_on TEXT NOT NULL PRIMARY KEY
    CHECK (closed_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 80),
  created_by TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL
);

-- Satu baris. Mengubahnya hanya berlaku untuk tawaran berikutnya.
CREATE TABLE scheduling_settings (
  id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  offer_hold_hours INTEGER NOT NULL DEFAULT 48 CHECK (offer_hold_hours BETWEEN 1 AND 168),
  updated_by TEXT REFERENCES users (id),
  updated_at INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO scheduling_settings (id) VALUES (1);

-- Sengaja tanpa role_permissions: izinnya menunggu stakeholder (T11).
```

### `0018_consultation_meetings.sql`

```sql
-- Kebutuhan satu sesi, dalam bentuk yang bisa dihitung.
CREATE TABLE matching_needs (
  id TEXT NOT NULL PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients (id),
  -- NULL bila kliennya dimasukkan Tim Pusat.
  request_id TEXT REFERENCES consultation_requests (id),
  program_id TEXT NOT NULL REFERENCES programs (id),
  mode TEXT NOT NULL CHECK (mode IN ('online', 'in_person')),
  province_code TEXT REFERENCES provinces (code),
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes IN (30, 60, 90, 120)),
  earliest_on TEXT NOT NULL CHECK (earliest_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  latest_on TEXT NOT NULL CHECK (latest_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  closed_at INTEGER,
  created_by TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (latest_on >= earliest_on),
  CHECK (mode <> 'in_person' OR province_code IS NOT NULL)
);
CREATE UNIQUE INDEX ux_needs_request ON matching_needs (request_id)
  WHERE request_id IS NOT NULL AND closed_at IS NULL;
CREATE INDEX ix_needs_open ON matching_needs (created_at DESC, id DESC) WHERE closed_at IS NULL;
CREATE INDEX ix_needs_client ON matching_needs (client_id);
CREATE TRIGGER matching_needs_request_checked BEFORE INSERT ON matching_needs
WHEN NEW.request_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM consultation_requests
  WHERE id = NEW.request_id AND client_id = NEW.client_id AND program_id = NEW.program_id)
BEGIN
  SELECT RAISE(ABORT, 'need_request_mismatch');
END;

CREATE TABLE matching_need_expertise (
  need_id TEXT NOT NULL REFERENCES matching_needs (id),
  option_id TEXT NOT NULL REFERENCES master_options (id),
  PRIMARY KEY (need_id, option_id)
) WITHOUT ROWID;
CREATE TABLE matching_need_shifts (
  need_id TEXT NOT NULL REFERENCES matching_needs (id),
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  shift_id TEXT NOT NULL REFERENCES consultation_shifts (id),
  PRIMARY KEY (need_id, weekday, shift_id)
) WITHOUT ROWID;

-- Pilihan Lead Consultant, terpisah dari tawaran jadwal yang dikerjakan Operasional.
CREATE TABLE matching_selections (
  id TEXT NOT NULL PRIMARY KEY,
  need_id TEXT NOT NULL REFERENCES matching_needs (id),
  consultant_id TEXT NOT NULL REFERENCES consultants (id),
  -- 'manual' untuk siapa pun di luar tiga rekomendasi teratas.
  source TEXT NOT NULL CHECK (source IN ('recommended', 'manual')),
  override_reason TEXT CHECK (length(trim(override_reason)) BETWEEN 5 AND 500),
  -- Versi algoritma, peringkat, dan nilai per kriteria saat dipilih. Tanpa nama atau teks klien.
  match_json TEXT NOT NULL CHECK (length(match_json) <= 2000 AND json_valid(match_json)),
  selected_by TEXT NOT NULL REFERENCES users (id),
  selected_at INTEGER NOT NULL,
  ended_at INTEGER,
  CHECK (source <> 'manual' OR override_reason IS NOT NULL)
);
CREATE UNIQUE INDEX ux_selections_active ON matching_selections (need_id) WHERE ended_at IS NULL;
CREATE INDEX ix_selections_need ON matching_selections (need_id, selected_at DESC);
CREATE INDEX ix_selections_consultant ON matching_selections (consultant_id);

-- Dipakai juga untuk rapat proyek nanti; sprint ini hanya menulis 'consultation'.
CREATE TABLE meetings (
  id TEXT NOT NULL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('consultation', 'project', 'internal')),
  client_id TEXT REFERENCES clients (id),
  need_id TEXT REFERENCES matching_needs (id),
  selection_id TEXT REFERENCES matching_selections (id),
  starts_at INTEGER NOT NULL CHECK (starts_at % 1800000 = 0),
  ends_at INTEGER NOT NULL CHECK (ends_at % 1800000 = 0),
  venue TEXT NOT NULL CHECK (venue IN ('online', 'in_person')),
  join_url TEXT CHECK (join_url IS NULL OR (join_url GLOB 'https://*' AND length(join_url) <= 500)),
  location_text TEXT CHECK (length(trim(location_text)) BETWEEN 1 AND 300),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'scheduled', 'completed',
    'no_show', 'declined', 'expired', 'rescheduled', 'cancelled')),
  hold_expires_at INTEGER NOT NULL,
  outcome_note TEXT CHECK (length(trim(outcome_note)) BETWEEN 1 AND 500),
  rescheduled_from_id TEXT UNIQUE REFERENCES meetings (id),
  idempotency_key TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (ends_at > starts_at),
  CHECK (hold_expires_at <= starts_at),
  CHECK (kind <> 'consultation'
    OR (client_id IS NOT NULL AND need_id IS NOT NULL AND selection_id IS NOT NULL))
);
CREATE UNIQUE INDEX ux_meetings_request ON meetings (created_by, idempotency_key);
CREATE UNIQUE INDEX ux_meetings_need_active ON meetings (need_id)
  WHERE status IN ('proposed', 'scheduled');
CREATE INDEX ix_meetings_upcoming ON meetings (status, starts_at);
CREATE INDEX ix_meetings_client ON meetings (client_id, starts_at);
CREATE INDEX ix_meetings_selection ON meetings (selection_id);

CREATE TABLE meeting_participants (
  id TEXT NOT NULL PRIMARY KEY,
  meeting_id TEXT NOT NULL REFERENCES meetings (id),
  party TEXT NOT NULL CHECK (party IN ('consultant', 'client')),
  -- NULL hanya untuk klien yang belum punya akun.
  user_id TEXT REFERENCES users (id),
  response TEXT NOT NULL DEFAULT 'pending' CHECK (response IN ('pending', 'accepted', 'declined')),
  responded_at INTEGER,
  -- 'direct': dijawab sendiri di aplikasi. 'staff_whatsapp': dicatat petugas.
  response_channel TEXT CHECK (response_channel IN ('direct', 'staff_whatsapp')),
  recorded_by TEXT REFERENCES users (id),
  decline_reason TEXT CHECK (length(trim(decline_reason)) BETWEEN 3 AND 300),
  CHECK (party = 'client' OR user_id IS NOT NULL),
  CHECK ((response = 'pending') = (responded_at IS NULL)),
  CHECK ((response = 'pending') = (recorded_by IS NULL)),
  CHECK ((response = 'pending') = (response_channel IS NULL)),
  CHECK (response_channel IS NOT 'direct' OR (user_id IS NOT NULL AND recorded_by IS user_id)),
  CHECK (response_channel IS NOT 'staff_whatsapp' OR recorded_by IS NOT user_id)
);
CREATE UNIQUE INDEX ux_participant_user ON meeting_participants (meeting_id, user_id)
  WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX ux_participant_client ON meeting_participants (meeting_id)
  WHERE party = 'client';
CREATE INDEX ix_participants_user ON meeting_participants (user_id, meeting_id);

CREATE TRIGGER participants_identity_fixed BEFORE UPDATE OF id, meeting_id, party, user_id
  ON meeting_participants
BEGIN
  SELECT RAISE(ABORT, 'participant_is_fixed');
END;
-- Konsultan di sesi harus konsultan yang dipilih.
CREATE TRIGGER participants_match_selection BEFORE INSERT ON meeting_participants
WHEN NEW.party = 'consultant'
  AND EXISTS (SELECT 1 FROM meetings WHERE id = NEW.meeting_id AND kind = 'consultation')
  AND NOT EXISTS (SELECT 1 FROM meetings m
    JOIN matching_selections s ON s.id = m.selection_id
    JOIN consultants c ON c.id = s.consultant_id
    WHERE m.id = NEW.meeting_id AND c.user_id = NEW.user_id)
BEGIN
  SELECT RAISE(ABORT, 'participant_not_selected');
END;

-- Kunci utama inilah yang mencegah bentrok (ADR-0011).
CREATE TABLE booking_slots (
  -- 'user:<id>' untuk konsultan, 'client:<id>' untuk klien.
  resource_key TEXT NOT NULL CHECK (resource_key GLOB 'user:?*' OR resource_key GLOB 'client:?*'),
  slot_start_at INTEGER NOT NULL CHECK (slot_start_at % 1800000 = 0),
  meeting_id TEXT NOT NULL REFERENCES meetings (id),
  PRIMARY KEY (resource_key, slot_start_at)
) WITHOUT ROWID;
CREATE INDEX ix_slots_meeting ON booking_slots (meeting_id);

CREATE TRIGGER booking_slots_checked BEFORE INSERT ON booking_slots
WHEN NOT EXISTS (SELECT 1 FROM meetings WHERE id = NEW.meeting_id
  AND status IN ('proposed', 'scheduled')
  AND NEW.slot_start_at >= starts_at AND NEW.slot_start_at < ends_at)
BEGIN
  SELECT RAISE(ABORT, 'slot_outside_meeting');
END;
CREATE TRIGGER meetings_start_proposed BEFORE INSERT ON meetings WHEN NEW.status <> 'proposed'
BEGIN
  SELECT RAISE(ABORT, 'meeting_must_start_proposed');
END;
CREATE TRIGGER meetings_selection_checked BEFORE INSERT ON meetings
WHEN NEW.kind = 'consultation' AND NOT EXISTS (
  SELECT 1 FROM matching_selections s JOIN matching_needs n ON n.id = s.need_id
  WHERE s.id = NEW.selection_id AND s.ended_at IS NULL
    AND n.id = NEW.need_id AND n.closed_at IS NULL AND n.client_id = NEW.client_id)
BEGIN
  SELECT RAISE(ABORT, 'selection_mismatch');
END;
-- Pilihan hanya bisa diakhiri, sekali, dan tidak selama sesinya masih berjalan.
CREATE TRIGGER selections_fixed BEFORE UPDATE ON matching_selections
WHEN OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL
  OR NEW.id <> OLD.id OR NEW.need_id <> OLD.need_id OR NEW.consultant_id <> OLD.consultant_id
  OR NEW.source <> OLD.source OR NEW.override_reason IS NOT OLD.override_reason
  OR NEW.match_json <> OLD.match_json OR NEW.selected_by <> OLD.selected_by
  OR NEW.selected_at <> OLD.selected_at
BEGIN
  SELECT RAISE(ABORT, 'selection_is_fixed');
END;
CREATE TRIGGER selections_in_use BEFORE UPDATE OF ended_at ON matching_selections
WHEN EXISTS (SELECT 1 FROM meetings
  WHERE selection_id = NEW.id AND status IN ('proposed', 'scheduled'))
BEGIN
  SELECT RAISE(ABORT, 'selection_in_use');
END;
-- Jadwal ulang berarti rapat baru, supaya slot dan jawabannya tidak pernah berbeda dari jamnya.
CREATE TRIGGER meetings_plan_fixed BEFORE UPDATE OF id, kind, client_id, need_id, selection_id,
  starts_at, ends_at, hold_expires_at, rescheduled_from_id, idempotency_key, created_by, created_at
  ON meetings
BEGIN
  SELECT RAISE(ABORT, 'meeting_plan_is_fixed');
END;
CREATE TRIGGER meetings_ended_fixed BEFORE UPDATE ON meetings
WHEN OLD.status NOT IN ('proposed', 'scheduled')
BEGIN
  SELECT RAISE(ABORT, 'meeting_is_ended');
END;
-- updated_at wajib ikut ditulis: tawaran yang lewat waktu tidak bisa menjadi terjadwal.
CREATE TRIGGER meetings_confirmed_by_all BEFORE UPDATE OF status ON meetings
WHEN NEW.status = 'scheduled' AND (
  NEW.updated_at >= OLD.hold_expires_at
  OR EXISTS (SELECT 1 FROM meeting_participants
    WHERE meeting_id = NEW.id AND response <> 'accepted')
  OR (SELECT COUNT(DISTINCT party) FROM meeting_participants WHERE meeting_id = NEW.id) < 2)
BEGIN
  SELECT RAISE(ABORT, 'meeting_needs_all_answers');
END;
CREATE TRIGGER meetings_release_slots AFTER UPDATE OF status ON meetings
WHEN NEW.status IN ('declined', 'expired', 'rescheduled', 'cancelled')
BEGIN
  DELETE FROM booking_slots WHERE meeting_id = NEW.id;
END;
CREATE TRIGGER meetings_kept BEFORE DELETE ON meetings
BEGIN
  SELECT RAISE(ABORT, 'meeting_is_kept');
END;
```

**Pemulihan:** Worker lama mengabaikan tabel baru, jadi rollback cukup pada Worker. Ini tetap diuji seperti `0015`.

## 5. Aturan ketersediaan dan pemesanan

**Menghitung satu shift pada satu tanggal WIB**, berhenti di aturan pertama yang cocok:

1. Shift tidak aktif atau tidak berlaku di hari itu → tertutup.
2. Tanggal tutup lembaga → tertutup.
3. Ada pengecualian `unavailable` → tertutup. Cuti selalu mengalahkan buka khusus.
4. Ada pengecualian `available`, atau ada di jadwal mingguan → terbuka.
5. Selain itu → di luar jadwal.

Shift yang terbuka dikurangi slot yang terpakai. Shift itu cocok bila masih ada sisa berurutan sepanjang durasi. Slot milik tawaran kedaluwarsa dianggap kosong.

**Zona waktu.** Database menyimpan saat mutlak (epoch ms UTC). Shift, hari, dan tanggal cuti dihitung dalam WIB untuk semua orang, jadi dua pihak di zona berbeda tidak pernah berselisih tentang slot yang sama.

- Layar menampilkan jam di zona pembacanya beserta nama zonanya, ditambah WIB bila berbeda: "Selasa 11.00 WIT (09.00 WIB)". Sesi tatap muka memakai zona provinsi tempatnya.
- Zona diturunkan dari kode provinsi lewat tabel tetap di kode, tanpa kolom baru. WITA: 51–53, 63–65, 71–76. WIT: 81–82, 91–96. Selain itu WIB. Kota yang kosong → WIB.
- WITA = UTC+8 dan WIT = UTC+9, tanpa waktu musim panas, jadi slot 30 menit selalu pas. Tanggal setempat dihitung dari saat mutlaknya, karena shift malam WIB bisa jatuh di hari berikutnya di WIT.

**Hari layanan** adalah gabungan `weekday_mask` shift yang aktif. Menutup Jumat shift 3 berarti mematikan satu bit di shift itu.

**Memesan**, dalam satu `UnitOfWork` (`db.batch()`), bukan cek lalu tulis:

1. Ubah menjadi `expired` setiap tawaran lewat waktu yang menghalangi slot atau kebutuhan ini. Trigger melepas slotnya.
2. Simpan rapat dan peserta. `hold_expires_at` = yang lebih awal antara sekarang ditambah `offer_hold_hours` dan jam mulai.
3. Simpan slot konsultan dan klien dengan CTE di [DATABASE_DESIGN bagian 5](../02-database/DATABASE_DESIGN.md).
4. Penjaga: pilihan Lead Consultant masih aktif, konsultan masih `ASSIGNABLE_CONSULTANT`, tidak cuti, tanggal tidak tutup, klien tidak diarsipkan, versi kebutuhan belum berubah.
5. Audit.

Slot kedua menabrak kunci utama dan membatalkan seluruh batch, dijawab 409 `SLOT_ALREADY_BOOKED`. Menyimpan cuti lebih dulu mengakhiri tawaran yang lewat waktu di rentang itu, lalu memakai penjaga kebalikannya: ditolak 409 bila masih ada sesi aktif. D1 menjalankan batch satu per satu, jadi keduanya tidak bisa sama-sama lolos.

**Memulihkan slot kedaluwarsa** terjadi di tiga tempat, tanpa cron: saat memesan, saat menyimpan cuti, dan saat membaca (slotnya dianggap kosong). Menyetujui tawaran yang sudah lewat waktu ditolak 409 `PROPOSAL_EXPIRED`, dijaga juga oleh database.

**Sesudah ditolak konsultan,** pilihan Lead Consultant berakhir di batch yang sama dan kebutuhannya kembali ke Lead Consultant. Bila klien yang menolak atau tawarannya kedaluwarsa, pilihannya tetap dan Operasional menawarkan waktu lain.

**Status rapat**

| Dari | Ke | Oleh |
|---|---|---|
| `proposed` | `scheduled` | Otomatis saat semua setuju dan tawaran belum kedaluwarsa |
| `proposed`, `scheduled` | `declined` | Konsultan atau klien, sebelum sesi mulai |
| `proposed` | `expired` | Otomatis saat slotnya dibutuhkan; layar langsung menampilkannya kedaluwarsa |
| `proposed`, `scheduled` | `rescheduled`, `cancelled` | Operasional |
| `scheduled` | `completed`, `no_show` | Operasional, sesudah sesi mulai |

## 6. Algoritma matching `v1`

**Syarat wajib**, tidak bisa dilewati siapa pun: `ASSIGNABLE_CONSULTANT` (akun aktif, peran Konsultan, profil tidak diarsipkan, bersedia), tidak cuti, tanggal tidak tutup, dan slot kosong. Diperiksa saat merekomendasikan, saat memilih, dan sekali lagi saat menawarkan.

**Syarat bawaan**, bisa dilewati dengan pilihan manual beralasan: punya minimal satu expertise yang diminta; untuk tatap muka, melayani provinsinya; waktunya ada di jadwal mingguan.

| Kriteria | Bobot online | Bobot tatap muka | Rasio (0–1) |
|---|---|---|---|
| Spesialisasi | 45 | 40 | `cocok ÷ diminta` |
| Jadwal | 25 | 20 | 1 bila ada waktu di shift pilihan klien; 1/2 bila hanya di shift lain |
| Bidang industri | 20 | 15 | 1 bila bidang usaha klien ada di keahlian konsultan; 0 bila tidak |
| Wilayah | – | 15 | 1 domisili sekota; 2/3 melayani provinsinya; 0 selain itu |
| Beban kerja | 10 | 10 | `max(0, 5 − sesi aktif 30 hari ke depan) ÷ 5` |

- **Hitungan bulat.** `poin = round(100 × bobot × rasio)`, dalam perseratus. Urutan memakai jumlah poin, sehingga tidak ada selisih pecahan. Skor yang tampil: `round(100 × jumlah ÷ bobot yang berlaku)`, dengan setengah dibulatkan ke atas.
- **Normalisasi.** Kriteria dikeluarkan dari pembagi bila data **klien** tidak ada: tanpa preferensi waktu, tanpa bidang usaha, atau tanpa kota (wilayah, tatap muka). Spesialisasi dan beban selalu berlaku. Pembaginya sama untuk semua calon. Data **konsultan** yang kosong bernilai 0, supaya profil kosong tidak menang.
- **Seri** diputuskan berurutan: beban lebih kecil, sesi terakhir paling lama berlalu (belum pernah = paling dulu), lalu kode konsultan. Kodenya unik, jadi urutannya selalu pasti.
- **Tiga teratas** menjadi rekomendasi. Calon lain yang memenuhi syarat ada di "Pilih konsultan lain", lengkap dengan skornya; memilihnya wajib beralasan dan tercatat `manual`.
- Jenis kelamin, angkatan, dan catatan internal tidak dipakai.
- Konsultan yang belum mengisi jadwal tampil di kelompok "Jadwal belum diisi", tanpa skor, dan hanya bisa dipilih manual.
- Rincian skor selalu dikirim: poin, bobot, dan kalimat tetap per kriteria, misalnya "2 dari 3 spesialisasi cocok". **Inilah penjelasan utama**, bukan AI.

**Contoh online.** Diminta Keuangan Syariah dan SDM, kuliner, Selasa shift 2:

| Konsultan | Spesialisasi | Jadwal | Bidang | Beban | Skor |
|---|---|---|---|---|---|
| A: keduanya, kuliner, Selasa shift 2, 1 sesi | 45 | 25 | 20 | 8 | **98** |
| B: SDM, kuliner, Selasa shift 2, 0 sesi | 22,5 | 25 | 20 | 10 | **78** |
| C: keduanya, bukan kuliner, hanya Kamis, 3 sesi | 45 | 12,5 | 0 | 4 | **62** |

Bila bidang usaha klien kosong, pembaginya 80: A 98, C 77, B 72. C naik karena kekurangannya di bidang usaha tidak lagi dihitung.

**Contoh tatap muka** di Bandung, kebutuhan yang sama. A berdomisili di Jakarta dan melayani Jawa Barat; B dan C berdomisili di Bandung:

| Konsultan | Spesialisasi | Jadwal | Bidang | Wilayah | Beban | Skor |
|---|---|---|---|---|---|---|
| A | 40 | 20 | 15 | 10 | 8 | **93** |
| B | 20 | 20 | 15 | 15 | 10 | **80** |
| C | 40 | 10 | 0 | 15 | 4 | **69** |

**Batas Free Plan.** SQL menyaring syarat wajib dan expertise, lalu mengambil paling banyak 100 calon menurut nilai yang tidak bergantung jadwal. Jadwal, pengecualian, dan slot mereka dibaca dalam satu batch untuk rentang paling lama 14 hari. Bila calon lebih dari 100, jawaban memuat `isTruncated` dan layar meminta kriteria dipersempit. T5b mengukur CPU dengan 300 konsultan; bila mendekati 10 ms, batas calon diturunkan.

## 7. API contracts

Semua route memakai `requires(...)`, `sameActor`, dan `no-store`. Skema Zod memakai `strictObject`, dipisah per area supaya dua orang tidak mengubah file yang sama: `scheduling-availability.ts`, `scheduling-meetings.ts`, dan `scheduling-matching.ts` di `packages/contracts/src`. Sebelum T11, izin `scheduling.*` dan `portal.schedule` tidak dimiliki siapa pun. Di luar cakupan dijawab 404.

| Endpoint | Izin | Isi |
|---|---|---|
| `GET /me/availability` | `scheduling.respond` own | `{ version, weekly[], exceptions[], shifts[] }` |
| `PUT /me/availability/weekly` | sama | `{ version, cells: [{ weekday, shiftId }] }`, mengganti seluruhnya; 409 `STALE_VERSION` |
| `POST /me/availability/exceptions` | sama | `{ kind, startsOn, endsOn, shiftId? }`; 409 `HAS_BOOKED_SESSION` |
| `DELETE /me/availability/exceptions/{id}` | sama | Mencabut |
| `GET /me/consultations` | sama | Sesi miliknya, `cursor` dan `limit` |
| `POST /me/consultations/{id}/response` | sama | `{ version, response, declineReason? }` |
| `GET /scheduling/needs`, `GET /scheduling/needs/{id}` | `scheduling.read` all | Kebutuhan terbuka dan status sesi. Nama usaha hanya bila juga punya `clients.read` all |
| `POST /scheduling/needs`, `PATCH /scheduling/needs/{id}` | `scheduling.needs.manage` all | `{ clientId, requestId?, programKey, mode, provinceCode?, durationMinutes, earliestOn, latestOn, expertiseIds[], preferredCells[] }` |
| `GET /scheduling/needs/{id}/recommendations` | `scheduling.select` all | Tiga teratas, di bawah |
| `GET /scheduling/needs/{id}/candidates` | sama | Calon lain yang memenuhi syarat wajib, `cursor` dan `limit` |
| `POST /scheduling/needs/{id}/selection` | sama | `{ needVersion, consultantId, overrideReason? }`; mengakhiri pilihan sebelumnya |
| `POST /scheduling/needs/{id}/explanation` | sama | T9. `{ consultantIds[] }`, paling banyak 3; `{ source: "ai" \| "template", items[] }` |
| `GET /scheduling/needs/{id}/openings` | `scheduling.offers.manage` all | Waktu kosong konsultan yang dipilih |
| `POST /scheduling/consultations` | sama | Di bawah; 201, atau 200 untuk kiriman ulang |
| `GET /scheduling/consultations` | `scheduling.read` all | Daftar menurut tanggal dan status |
| `POST /scheduling/consultations/{id}/recorded-response` | `scheduling.answers.record` all | Jawaban lewat WhatsApp: `{ version, party, response, declineReason? }` |
| `POST /scheduling/consultations/{id}/reschedule` | `scheduling.offers.manage` all | Isi sama dengan membuat; sesi lama dan baru dalam satu batch |
| `POST /scheduling/consultations/{id}/cancel`, `/outcome` | sama | `{ version, note? }` |
| `GET, POST /scheduling/closed-dates`, `DELETE /scheduling/closed-dates/{date}` | read, needs.manage | Tanggal tutup |
| `GET, PATCH /scheduling/settings`; `POST, PATCH /scheduling/shifts` | `master-data.manage` all | Lama tawaran, shift, hari berlakunya. Menonaktifkan shift tidak membatalkan sesi yang sudah ada |
| `GET, PUT /portal/requests/{id}/schedule-preference` | `portal.schedule` own | `{ version?, mode, earliestOn, latestOn, cells[] }` |
| `GET /portal/consultations`, `POST /portal/consultations/{id}/response` | sama | Sesi miliknya dan jawabannya |

```jsonc
// GET /scheduling/needs/{id}/recommendations
{
  "data": {
    "algorithm": "v1",
    "needVersion": 3,
    "isTruncated": false,
    "candidates": [{
      "consultantId": "…", "name": "…", "rank": 1, "score": 98,
      "criteria": [{ "key": "expertise", "points": 45, "max": 45, "text": "2 dari 2 spesialisasi cocok" }],
      "openings": [{ "startsAt": "2027-01-12T02:00:00.000Z", "shiftId": "shift-2", "isPreferred": true }]
    }],
    "otherCount": 7
  }
}
// POST /scheduling/consultations
{
  "requestId": "uuid, dibuat saat layar dibuka",
  "needId": "…", "needVersion": 3, "selectionId": "…",
  "startsAt": "2027-01-12T02:00:00.000Z",
  "venue": "online", "joinUrl": "https://…"
}
```

- `candidates` paling banyak 3 dan `openings` paling banyak 5 per calon. Saat memilih, server menghitung ulang peringkat, `source`, dan `match_json`; nilai dari browser tidak dipercaya.
- **Yang dilihat konsultan:** waktu, layanan, expertise yang diminta, cara (online atau tatap muka), dan status, hanya untuk sesi yang ditugaskan kepadanya. Tempat dan tautan rapat sesudah `scheduled`. Nama dan bidang usaha klien menunggu Q-57.
- **Yang dilihat klien:** waktu, tempat, tautan rapat, nama dan expertise konsultan. Tanpa skor, kontak pribadi, atau alasan petugas.
- `joinUrl` dan `location_text` hanya dikirim ke Operasional dan, sesudah `scheduled`, ke peserta sesi itu.
- Jawaban yang dicatat petugas selalu tampil berbeda: "Setuju, dicatat petugas dari WhatsApp", bukan "Setuju".
- Kode baru: `SLOT_ALREADY_BOOKED`, `HAS_BOOKED_SESSION`, `PROPOSAL_EXPIRED` (409); `CONSULTANT_UNAVAILABLE`, `OVERRIDE_REASON_REQUIRED` (422).
- Audit: jadwal diubah, cuti dibuat atau dicabut, setelan dan shift diubah, kebutuhan disimpan, konsultan dipilih (beserta `recommended` atau `manual`), sesi ditawarkan, dijawab langsung, jawaban dicatat petugas, dijadwal ulang, dibatalkan, selesai. Dua jenis jawaban itu memakai nama kejadian yang berbeda. Isinya ID, waktu, dan status; **tanpa** alasan, tautan, atau nama.

## 8. Alur UI

```mermaid
flowchart LR
  A[Konsultan mengisi<br/>jadwal mingguan dan cuti] --> D
  B[Member memilih<br/>hari dan shift] --> C[Operasional memverifikasi<br/>kebutuhan dan expertise]
  C --> D[Tiga rekomendasi]
  D --> E{Lead Consultant<br/>memilih}
  E -->|dari tiga teratas| F[Operasional menawarkan,<br/>slot terkunci]
  E -->|manual, dengan alasan| F
  F --> G{Jawaban konsultan<br/>dan klien}
  G -->|semua setuju| H[Terjadwal]
  G -->|konsultan menolak| D
  G -->|klien menolak<br/>atau kedaluwarsa| F
```

| Layar | Pengguna | Isi utama |
|---|---|---|
| **Jadwal Saya** `/app/jadwal-saya` | Konsultan | Kisi hari × shift, "Salin ke hari lain", daftar cuti, sesi yang menunggu jawaban. Di HP: satu hari per baris |
| **Penjadwalan** `/app/penjadwalan` | Operasional, Lead Consultant; Super Admin hanya melihat | Tab *Verifikasi*, *Pilih konsultan*, *Tawarkan jadwal*, *Menunggu jawaban*, *Terjadwal* |
| **Pilih konsultan** | Lead Consultant | Kebutuhan di kiri, tiga calon di kanan: skor, rincian per kriteria, waktu kosong. Tombol **Pilih** dan **Pilih konsultan lain** |
| **Tawarkan jadwal** | Operasional | Konsultan terpilih, waktu kosong, tautan rapat, batas jawaban, lalu tombol WhatsApp ke kedua pihak |
| **Setelan penjadwalan** | Super Admin | Shift, hari berlakunya, dan lama tawaran |
| **Portal → Pengajuan** | Member | Pilih cara dan waktu yang cocok; kartu sesi dengan **Setuju** dan **Minta waktu lain** |

- Semua jam ditulis dengan nama zonanya menurut bagian 5. Status selalu teks, bukan warna saja.
- Keadaan kosong memberi tindakan, misalnya "Belum ada konsultan yang cocok. Longgarkan spesialisasi atau perpanjang rentang tanggal."
- Bila slot direbut petugas lain, kebutuhannya tetap terbuka dan daftar dimuat ulang dengan penjelasan.
- Memakai komponen bersama yang ada. Komponen baru satu: **ShiftGrid**, dipakai konsultan, petugas, dan member.

**Perjalanan pengguna**

1. *Konsultan* membuka Jadwal Saya, mencentang Selasa shift 2 dan Kamis shift 4, lalu menambah cuti 20–22 Januari.
2. *Member* memilih "Online, Selasa pagi" di pengajuannya. Untuk klien tanpa akun, petugas yang mengisinya dari percakapan WhatsApp.
3. *Operasional* memverifikasi kebutuhan dan menambahkan expertise.
4. *Lead Consultant* melihat tiga calon beserta sebabnya, lalu memilih satu.
5. *Operasional* menawarkan Selasa 09.00 WIB. Slot konsultan dan klien terkunci paling lama 48 jam.
6. *Konsultan* setuju. *Member* setuju di portal, atau petugas mencatat jawabannya. Sesi menjadi Terjadwal dan tautan rapat terlihat.
7. Bila konsultan menolak, slot langsung lepas dan Lead Consultant memilih calon berikutnya.

## 9. Penjelasan AI dengan Groq (opsional)

**Ditunda sampai T1–T8 selesai dan stabil (Q-80).** Bawaannya mati, dan tombol **Jelaskan** baru dibuat di T9. AI hanya merangkai ulang nilai yang sudah dihitung, dan hanya saat tombolnya ditekan.

**Yang dikirim, daftar tertutup:**

```json
{
  "candidates": [
    { "ref": "K1", "rank": 1, "score": 98,
      "criteria": { "expertise": "2/2", "schedule": "preferred", "sector": "match", "workload": 1 } }
  ]
}
```

**Tidak pernah dikirim:** nama, kode, ID, kontak, nama usaha, kota, tanggal, nama pilihan expertise (diketik admin), alasan petugas, jawaban formulir, keuangan, dan akad. `K1` hanya dipetakan kembali di Worker.

| Hal | Rancangan |
|---|---|
| Letak | Port di `scheduling/application`, klien di `platform/ai/` |
| Pemanggilan | `fetch` langsung dengan batas 3 detik, tanpa percobaan ulang. Ini pengecualian dari aturan outbox karena hanya membaca; perlu ADR-0014 sebelum T9 |
| Keluaran | JSON berskema, paling panjang 300 huruf per calon. `ref` asing, tautan, atau format lain → kalimat tetap |
| Gagal, lambat, atau 429 | Kalimat tetap, `source: "template"`, tanpa pesan galat |
| Tampilan | Diberi tanda "Dibantu AI"; urutan dan nilai tidak berubah |
| Pengaturan | Var `AI_EXPLANATIONS` dan secret `GROQ_API_KEY`. Keduanya menyentuh konfigurasi pemasangan, jadi sesudah #209 |

Menurut Groq, [isi permintaan tidak disimpan secara bawaan](https://console.groq.com/docs/your-data), kecuali sementara untuk menangani gangguan atau dugaan penyalahgunaan; *Zero Data Retention* menutup pengecualian itu dan **wajib dinyalakan**. Model dipilih saat T9 dari [yang mendukung keluaran berskema](https://console.groq.com/docs/structured-outputs). Batas paket gratis dibaca di halaman Limits akunnya, karena [dokumentasi publiknya](https://console.groq.com/docs/rate-limits) tidak merincinya.

## 10. Task breakdown

Level menurut [GIT_WORKFLOW bagian 7](../05-development/GIT_WORKFLOW.md#7-pemeriksaan-menurut-risiko). Level 3 butuh tinjauan independen GO.

| Tugas | Isi | Level | Bergantung pada | Pelaksana |
|---|---|---|---|---|
| **T1** Fondasi jadwal | `0017`, kunci izin tanpa pembagian, kontrak ketersediaan, domain ketersediaan dan zona waktu | 3 | Instruksi mulai | Claude 2 |
| **T5a** Skor | Fungsi murni: skor, normalisasi, seri, tiga teratas | 2 | Instruksi mulai | Claude 1 |
| **T2** Jadwal Saya | API dan layar konsultan, `ShiftGrid`, tanggal tutup, setelan | 2 | T1 | Claude 1 |
| **T3** Mesin pemesanan | `0018`, tawaran, pelepasan dan pemulihan slot | 3 | T1 | Claude 2 |
| **T4** Kebutuhan dan preferensi | API kebutuhan; layar portal oleh Codex | 3 | T3 | Claude 1 |
| **T5b** Rekomendasi dan pemilihan | Pembacaan calon, ukuran CPU, menyimpan pilihan | 3 | T4, T5a | Claude 1 |
| **T7** Konfirmasi | Jawaban langsung dan catatan petugas, status pengajuan; layar portal oleh Codex | 3 | T3 | Claude 2 |
| **T6** Layar Penjadwalan | Verifikasi, pemilihan, tawaran | 2 | T3, T5b | Claude 1 |
| **T8** Sesudah terjadwal | Jadwal ulang, batal, hasil, penanda di Beranda | 2 | T7 | Claude 2 |
| **T11** Pembagian izin | Satu migration berisi izin yang disetujui saja | 3 | Persetujuan stakeholder atas Q-77, Q-65, Q-57; tugas 3A untuk Lead Consultant | Ditentukan nanti |
| **T10** Penutupan | Regresi CI, satu pemasangan development berizin, Batch UAT | – | T1–T8, T11 | Ditentukan nanti |
| **T9** Penjelasan AI | Bagian 9 dan ADR-0014 | 3 | T10 stabil, Q-80 | Ditunda |

```mermaid
flowchart LR
  T1 --> T2 --> T10
  T1 --> T3 --> T4 --> T5b --> T6 --> T10
  T5a --> T5b
  T3 --> T7 --> T8 --> T10
  3A --> T11 --> T10
  T10 -.-> T9
```

**Gelombang pertama, paralel sesudah instruksi mulai.** Tidak ada file yang sama:

| | T1, Claude 2 | T5a, Claude 1 |
|---|---|---|
| Branch | `feature/m4-fondasi-jadwal` | `feature/m4-skor-konsultan` |
| File | `database/migrations/0017_*`, `packages/contracts/src/permissions.ts`, `scheduling-availability.ts`, ekspor kontraknya, `modules/scheduling/public.ts`, `domain/availability*`, `domain/time-zone*`, `infrastructure/*.schema.ts`, ERD | Hanya `modules/scheduling/domain/matching/**` |
| Masukan | Jadwal, pengecualian, tanggal tutup, slot terpakai | Fakta yang sudah jadi: jumlah expertise cocok, `preferred`/`other`, bidang, wilayah, jumlah sesi. **Tidak mengimpor apa pun dari T1** |
| Selesai bila | Test migration di D1 lokal, aturan bagian 5 di semua cabang, tiga zona waktu, dan bukti tidak ada peran yang mendapat izin baru | Semua contoh bagian 6, normalisasi, seri, dan urutan masukan yang diacak memberi hasil sama |

File bersama (`app.ts`, `composition-root.ts`, `routes.tsx`, `navigation.ts`, `access.integration.test.ts`) diubah di commit terakhir, sesuai [rencana cepat bagian 3](FAST_DEVELOPMENT_PLAN.md). Gelombang pertama tidak menyentuhnya.

**Tinjauan independen** satu kali per tugas Level 3: migration (T1, T3), mesin pemesanan (T3), dan hak akses (T4, T5b, T7, T11). Peninjau bukan penulisnya. T2, T5a, T6, dan T8 cukup CI hijau dan test terarah. Audit dan regresi lama tidak diulang.

**Risiko utama**

| Risiko | Penanganan |
|---|---|
| Rekomendasi kosong karena akun nonaktif atau jadwal belum diisi | Q-78; kelompok "Jadwal belum diisi" |
| CPU di atas 10 ms | Batas 100 calon dan 14 hari; diukur di T5b sebelum T6 |
| Fitur selesai tetapi tidak bisa dipakai karena izin atau peran Lead Consultant belum ada | 3A dan Q-60 diputuskan selama T1–T8 dikerjakan |
| Tawaran tidak dilihat karena belum ada notifikasi | Tombol WhatsApp, penanda di Beranda, batas waktu jawaban |
| Data klien bocor ke konsultan | Peserta tidak memberi akses; test negatif di T7 |

## 11. Acceptance criteria

**Ketersediaan**
- [ ] Konsultan hanya membaca dan mengubah jadwalnya sendiri; Member dan peran lain ditolak.
- [ ] Cuti mengalahkan buka khusus dan jadwal mingguan; tanggal tutup mengalahkan semuanya.
- [ ] Cuti di atas sesi aktif ditolak 409 dan menyebut waktunya.
- [ ] Batas hari dihitung WIB, termasuk pergantian bulan dan tahun. Jam yang sama tampil benar di WIB, WITA, dan WIT.
- [ ] Shift, hari berlakunya, dan lama tawaran bisa diubah Super Admin tanpa migration; sesi yang sudah ada tidak berubah.

**Pemesanan**
- [ ] 20 tawaran bersamaan untuk slot yang sama menghasilkan tepat satu sesi; 19 dijawab 409 tanpa sisa data.
- [ ] Satu klien tidak bisa punya dua sesi yang bertumpuk, walau konsultannya berbeda.
- [ ] Cuti dan tawaran yang bersamaan tidak bisa sama-sama tersimpan.
- [ ] Menolak, membatalkan, dan menjadwal ulang melepas slot di batch yang sama.
- [ ] Tawaran kedaluwarsa tidak bisa disetujui dan tidak menghalangi tawaran baru atau cuti.
- [ ] Kiriman ulang dengan `requestId` yang sama tidak membuat sesi kedua.

**Matching**
- [ ] Masukan yang sama selalu menghasilkan urutan yang sama; contoh di bagian 6 menjadi test.
- [ ] Konsultan nonaktif, diarsipkan, tidak bersedia, cuti, atau bentrok tidak pernah muncul dan tidak bisa dipaksa.
- [ ] Setiap nilai punya penjelasan tetap tanpa AI.
- [ ] Sesi online tidak pernah menilai wilayah. Kriteria tanpa data klien dikeluarkan dari pembagi.
- [ ] Paling banyak tiga rekomendasi. Pilihan di luar itu wajib beralasan, tercatat, dan ditandai.
- [ ] Konsultan di sesi selalu sama dengan yang dipilih, dijaga server dan database.
- [ ] 300 konsultan contoh selesai di bawah batas CPU, paling banyak 3 batch D1.

**Konfirmasi dan akses**
- [ ] `scheduled` hanya tercapai bila konsultan dan klien setuju; dijaga server dan database.
- [ ] Jawaban langsung dan jawaban yang dicatat petugas dibedakan di data, layar, dan audit, beserta pencatatnya.
- [ ] Sebelum T11, setiap endpoint baru menjawab 403 untuk semua peran, kecuali setelan milik Super Admin.
- [ ] Yang hanya bisa memilih tidak bisa menawarkan, dan sebaliknya. Marketing ditolak di semua endpoint.
- [ ] Konsultan tetap tidak bisa membuka data klien sesudah menjadi peserta. Sesi orang lain dijawab 404.
- [ ] Setiap endpoint punya test berhasil, input salah, tanpa login, peran salah, dan milik orang lain.

**AI**
- [ ] Dengan AI mati, gagal, lambat, atau 429, layar tetap lengkap.
- [ ] Test menolak isian apa pun di luar daftar tertutup, dengan data penanda di nama, kontak, jawaban, keuangan, dan akad.
- [ ] Urutan dan nilai sama persis dengan atau tanpa AI.

## 12. Keputusan stakeholder

Semua baris di bawah **provisional**: usulan pemilik proyek 2 Januari 2027, **belum disetujui stakeholder**. Tidak satu pun membuka akses. Selama belum disetujui, yang berlaku kolom "Sementara".

| # | Pertanyaan | Usulan pemilik proyek | Sementara | Menahan |
|---|---|---|---|---|
| Q-77 | Siapa yang memilih konsultan dan menawarkan jadwal? | Lead Consultant memilih; Operasional memverifikasi, menawarkan, dan mengurus administrasi; Super Admin mengawasi; Marketing tanpa akses | Tidak ada peran yang mendapat izin | T11 |
| Q-60 | Data apa yang dilihat Lead Consultant, dan siapa penggantinya? | Belum ada usulan baru | Tanpa nama usaha dan kontak klien | 3A, T11 |
| Q-65 | Boleh petugas mencatat jawaban WhatsApp? | Boleh, dengan audit yang membedakan jawaban langsung dan yang dicatat petugas | Dibuat, tetapi izinnya tidak dibagikan | T11 |
| Q-57 | Apa yang dilihat konsultan tentang klien di sesinya? | Informasi minimum sesi yang ditugaskan kepadanya, bukan seluruh data klien | Tanpa nama dan bidang usaha | T11 |
| Q-78 | Konsultan yang akunnya nonaktif? | Akun harus aktif sebelum menerima penawaran | Sama; menjadi syarat wajib | Pemakaian nyata |
| Q-79 | Lama tawaran, hari layanan, dan shift? | Bawaan 48 jam; hari dan shift bisa diatur | 48 jam; lima shift, semua hari; jam shift memakai WIB untuk semua zona | – |
| Q-80 | Apakah Groq dipakai? | Ditunda sampai T1–T8 selesai dan stabil | Mati | T9 |

**Dua hal yang perlu ditegaskan stakeholder:** apakah "informasi minimum" di Q-57 memuat nama usaha, dan siapa yang memilih konsultan bila Lead Consultant berhalangan (Q-60).

**Sudah ditetapkan pemilik proyek, 2 Januari 2027:** bobot dan aturan skor di bagian 6, serta dua migration secara konseptual. Mengubah bobot nanti berarti menaikkan versi algoritma, tanpa migration.

**Tidak perlu diputuskan sekarang:** akun rapat (Q-09), karena tautan ditempel petugas; akses jawaban pengajuan (Q-63), karena tidak dibaca.
