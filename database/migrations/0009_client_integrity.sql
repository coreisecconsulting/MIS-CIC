-- Menutup celah integritas klien dari tinjauan P4-03 (C1 sampai C5). Hanya menambah trigger; tabel
-- dan data tidak disentuh.
--
-- Trigger di 0007 menjaga UPDATE dan DELETE. SQLite juga bisa menghapus baris tanpa menjalankan
-- trigger DELETE, yaitu lewat OR REPLACE, dan rowid bisa ditulis langsung. Penjagaan di sini berlaku
-- untuk semua penulisan data. Orang yang boleh mengubah skema tetap bisa menghapus triggernya.
--
-- Di trigger BEFORE INSERT, rowid yang tidak ditulis terbaca -1. Karena itu rowid di bawah 1 ditolak,
-- supaya -1 tidak pernah menjadi baris sungguhan. Test memeriksanya di D1.

-- C1. Dari Tidak lanjut hanya ke tahap 1 sampai 3 (PHASE_4_PLAN 2A), jadi Akad selalu diulang.
CREATE TRIGGER client_reopened_from_start BEFORE INSERT ON client_stage_history
WHEN NEW.from_stage_id = 'stage-lost'
  AND NEW.to_stage_id NOT IN ('stage-lead-in', 'stage-qualification', 'stage-follow-up')
BEGIN
  SELECT RAISE(ABORT, 'reopen_must_start_early');
END;

-- C2. Klien tidak bisa ditimpa, digusur, atau dihapus. Data salah atau ganda diarsipkan.
CREATE TRIGGER clients_not_replaced BEFORE INSERT ON clients
WHEN EXISTS (
  SELECT 1 FROM clients WHERE id = NEW.id OR code = NEW.code OR rowid = NEW.rowid
)
BEGIN
  SELECT RAISE(ABORT, 'client_already_exists');
END;
CREATE TRIGGER clients_rowid_valid AFTER INSERT ON clients
WHEN NEW.rowid < 1
BEGIN
  SELECT RAISE(ABORT, 'rowid_is_managed');
END;
CREATE TRIGGER clients_rowid_fixed BEFORE UPDATE ON clients
WHEN NEW.rowid <> OLD.rowid
BEGIN
  SELECT RAISE(ABORT, 'rowid_is_managed');
END;
CREATE TRIGGER clients_kept BEFORE DELETE ON clients
BEGIN
  SELECT RAISE(ABORT, 'client_is_kept');
END;

-- C3. Riwayat hanya bertambah di ujung. Urutannya dibaca dari rowid, jadi rowid tidak boleh dipilih.
CREATE TRIGGER client_stage_history_not_replaced BEFORE INSERT ON client_stage_history
WHEN EXISTS (SELECT 1 FROM client_stage_history WHERE rowid = NEW.rowid)
BEGIN
  SELECT RAISE(ABORT, 'stage_history_is_immutable');
END;
CREATE TRIGGER client_stage_history_appended AFTER INSERT ON client_stage_history
WHEN NEW.rowid <> 1 + COALESCE(
  (SELECT MAX(rowid) FROM client_stage_history WHERE rowid < NEW.rowid), 0)
BEGIN
  SELECT RAISE(ABORT, 'rowid_is_managed');
END;

-- C4. Tahap tidak bisa ditambah, ditimpa, atau digusur. Nama dan letaknya di papan tetap bisa diatur.
-- Migration yang kelak menambah tahap harus melepas trigger ini lebih dulu.
CREATE TRIGGER crm_stages_closed BEFORE INSERT ON crm_stages
BEGIN
  SELECT RAISE(ABORT, 'crm_stage_is_fixed');
END;
CREATE TRIGGER crm_stages_order_fixed BEFORE UPDATE ON crm_stages
WHEN NEW.sort_order <> OLD.sort_order OR NEW.rowid <> OLD.rowid
BEGIN
  SELECT RAISE(ABORT, 'crm_stage_is_fixed');
END;

-- C5. Alasan tidak lanjut selalu sama dengan alasan di riwayat terakhirnya.
CREATE TRIGGER clients_lost_reason_follows_history BEFORE UPDATE OF lost_reason ON clients
WHEN NEW.lost_reason IS NOT (
  SELECT CASE WHEN to_stage_id = 'stage-lost' THEN reason END
  FROM client_stage_history WHERE client_id = NEW.id ORDER BY rowid DESC LIMIT 1
)
BEGIN
  SELECT RAISE(ABORT, 'lost_reason_follows_history');
END;
