-- Aturan follow up, P4-09 (Q-43 sampai Q-45). Hanya menambah.
--
-- Bila database sudah memuat beberapa follow up aktif untuk satu klien, index unik di bawah gagal dan
-- seluruh migration batal. Periksa lebih dulu: docs/06-planning/SPRINT_EOR_01.md, "Akhir sprint".

-- Wajib saat menyelesaikan tanpa jadwal berikutnya; diperiksa aplikasi, karena baris lama belum tentu
-- memilikinya.
ALTER TABLE client_followups ADD COLUMN no_next_reason TEXT
  CHECK (no_next_reason IS NULL
    OR (done_at IS NOT NULL AND length(trim(no_next_reason)) BETWEEN 1 AND 500));
-- Berhenti tanpa pernah dilakukan, karena kliennya selesai, tidak lanjut, atau diarsipkan.
ALTER TABLE client_followups ADD COLUMN stopped_at INTEGER
  CHECK (stopped_at IS NULL OR done_at IS NULL);

-- Aktif: belum dilakukan dan belum dihentikan. Satu per klien.
CREATE UNIQUE INDEX ux_followups_active ON client_followups (client_id)
  WHERE done_at IS NULL AND stopped_at IS NULL;
-- Untuk menghitung yang terlambat tanpa membaca yang belum jatuh tempo.
CREATE INDEX ix_followups_due ON client_followups (due_on)
  WHERE done_at IS NULL AND stopped_at IS NULL;

-- Lewat jalan mana pun kliennya berhenti. Membukanya kembali tidak menghidupkan jadwal lama.
CREATE TRIGGER client_followups_stopped AFTER UPDATE OF crm_stage_id, archived_at ON clients
WHEN NEW.archived_at IS NOT NULL OR NEW.crm_stage_id IN ('stage-completed', 'stage-lost')
BEGIN
  UPDATE client_followups SET stopped_at = NEW.updated_at
  WHERE client_id = NEW.id AND done_at IS NULL AND stopped_at IS NULL;
END;

-- Juga menutup celah antara pemeriksaan aplikasi dan penyimpanannya.
CREATE TRIGGER client_followups_need_open_client BEFORE INSERT ON client_followups
WHEN EXISTS (SELECT 1 FROM clients WHERE id = NEW.client_id
  AND (archived_at IS NOT NULL OR crm_stage_id IN ('stage-completed', 'stage-lost')))
BEGIN
  SELECT RAISE(ABORT, 'followup_client_closed');
END;

-- Riwayat tidak pernah berubah, hidup lagi, atau hilang.
CREATE TRIGGER client_followups_history_fixed BEFORE UPDATE ON client_followups
WHEN OLD.done_at IS NOT NULL OR OLD.stopped_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'followup_is_closed');
END;
CREATE TRIGGER client_followups_kept BEFORE DELETE ON client_followups
BEGIN
  SELECT RAISE(ABORT, 'followup_is_kept');
END;
