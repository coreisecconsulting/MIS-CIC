-- Mesin pipeline dan kasus layanan, A2 Sprint A (docs/06-planning/SPRINT_A_BUSINESS_FOUNDATION.md).
-- Hanya menambah: klien, member, riwayat tahap, dan pengajuan tidak diubah. Tahap klien tetap sumber
-- untuk delegasi, portal, dan proyek; pipeline Umum menyalinnya lewat trigger, juga bila ditulis
-- Worker versi lama.

CREATE TABLE pipelines (
  id TEXT NOT NULL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('general', 'follow_up', 'service')),
  program_id TEXT REFERENCES programs (id),
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 80),
  -- Nonaktif berarti tidak menerima kasus baru. Kasus lamanya tetap berjalan.
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK ((kind = 'service') = (program_id IS NOT NULL))
);
-- Satu pipeline per layanan, dan masing-masing satu untuk Umum dan Follow-up.
CREATE UNIQUE INDEX ux_pipelines_program ON pipelines (program_id) WHERE program_id IS NOT NULL;
CREATE UNIQUE INDEX ux_pipelines_shared ON pipelines (kind) WHERE kind <> 'service';

CREATE TABLE pipeline_stages (
  id TEXT NOT NULL PRIMARY KEY,
  pipeline_id TEXT NOT NULL REFERENCES pipelines (id),
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 80),
  -- Aturan memakai jenisnya, tidak pernah namanya.
  kind TEXT NOT NULL CHECK (kind IN ('open', 'agreement', 'running', 'completed', 'lost')),
  sort_order INTEGER NOT NULL,
  -- Hanya untuk pipeline Umum: tahap klien yang disalinnya.
  crm_stage_id TEXT UNIQUE REFERENCES crm_stages (id),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX ix_pipeline_stages ON pipeline_stages (pipeline_id, sort_order, id);

CREATE TABLE service_cases (
  id TEXT NOT NULL PRIMARY KEY,
  pipeline_id TEXT NOT NULL REFERENCES pipelines (id),
  stage_id TEXT NOT NULL REFERENCES pipeline_stages (id),
  -- Tepat satu pemilik. Member pemilik klien dibaca dari clients.member_id, tidak disimpan dua kali.
  client_id TEXT REFERENCES clients (id),
  member_id TEXT REFERENCES members (id),
  pic_user_id TEXT REFERENCES users (id),
  closed_at INTEGER,
  -- NULL bila dibuat sistem.
  created_by TEXT REFERENCES users (id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK ((client_id IS NULL) <> (member_id IS NULL))
);
-- Satu kasus aktif per pemilik per pipeline; layanan lain boleh berjalan bersamaan (Q-84).
CREATE UNIQUE INDEX ux_cases_client_open ON service_cases (client_id, pipeline_id)
  WHERE client_id IS NOT NULL AND closed_at IS NULL;
CREATE UNIQUE INDEX ux_cases_member_open ON service_cases (member_id, pipeline_id)
  WHERE member_id IS NOT NULL AND closed_at IS NULL;
CREATE INDEX ix_cases_client ON service_cases (client_id, created_at DESC) WHERE client_id IS NOT NULL;
CREATE INDEX ix_cases_member ON service_cases (member_id, created_at DESC) WHERE member_id IS NOT NULL;
CREATE INDEX ix_cases_board ON service_cases (pipeline_id, stage_id, created_at, id)
  WHERE closed_at IS NULL;

CREATE TABLE service_case_history (
  id TEXT NOT NULL PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES service_cases (id),
  from_stage_id TEXT REFERENCES pipeline_stages (id),
  to_stage_id TEXT NOT NULL REFERENCES pipeline_stages (id),
  reason TEXT CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  -- NULL bila dipindahkan sistem.
  changed_by TEXT REFERENCES users (id),
  changed_at INTEGER NOT NULL,
  CHECK (from_stage_id IS NULL OR from_stage_id <> to_stage_id)
);
CREATE INDEX ix_case_history ON service_case_history (case_id, changed_at);

ALTER TABLE consultation_requests ADD COLUMN case_id TEXT REFERENCES service_cases (id);
CREATE INDEX ix_requests_case ON consultation_requests (case_id) WHERE case_id IS NOT NULL;

INSERT INTO pipelines (id, kind, label) VALUES
  ('pipeline-general', 'general', 'Umum'),
  ('pipeline-follow-up', 'follow_up', 'Follow-up Member');

INSERT INTO pipeline_stages (id, pipeline_id, label, kind, sort_order, crm_stage_id)
SELECT 'general-' || id, 'pipeline-general', label,
  CASE key WHEN 'agreement' THEN 'agreement' WHEN 'engagement' THEN 'running'
    WHEN 'extended_engagement' THEN 'running' WHEN 'completed' THEN 'completed'
    WHEN 'lost' THEN 'lost' ELSE 'open' END,
  sort_order, id
FROM crm_stages;

-- Nama sementara (Q-81, Q-87). Bisa diganti tanpa migration.
INSERT INTO pipeline_stages (id, pipeline_id, label, kind, sort_order) VALUES
  ('follow-up-new', 'pipeline-follow-up', 'Member baru', 'open', 1),
  ('follow-up-contacting', 'pipeline-follow-up', 'Sedang dihubungi', 'open', 2),
  ('follow-up-converted', 'pipeline-follow-up', 'Masuk layanan', 'completed', 3),
  ('follow-up-lost', 'pipeline-follow-up', 'Tidak lanjut', 'lost', 4);

-- Pengisian awal, sebelum triggernya dipasang. ID-nya diturunkan dari pemiliknya, jadi tidak bisa ganda.
INSERT INTO service_cases (id, pipeline_id, stage_id, client_id, closed_at, created_by, created_at,
  updated_at)
SELECT 'general-' || c.id, 'pipeline-general', 'general-' || c.crm_stage_id, c.id,
  CASE WHEN c.crm_stage_id IN ('stage-completed', 'stage-lost') THEN COALESCE(
    (SELECT h.changed_at FROM client_stage_history h WHERE h.client_id = c.id
     ORDER BY h.rowid DESC LIMIT 1), c.updated_at) END,
  c.created_by, c.created_at, c.updated_at
FROM clients c ORDER BY c.rowid;
INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, reason, changed_by, changed_at)
SELECT h.id, 'general-' || h.client_id, 'general-' || h.from_stage_id, 'general-' || h.to_stage_id,
  h.reason, h.changed_by, h.changed_at
FROM client_stage_history h ORDER BY h.rowid;

INSERT INTO service_cases (id, pipeline_id, stage_id, member_id, created_at, updated_at)
SELECT 'follow-up-' || m.id, 'pipeline-follow-up', 'follow-up-new', m.id, m.created_at, m.created_at
FROM members m WHERE NOT EXISTS (SELECT 1 FROM clients c WHERE c.member_id = m.id)
ORDER BY m.rowid;
INSERT INTO service_case_history (id, case_id, to_stage_id, changed_at)
SELECT id, id, 'follow-up-new', created_at FROM service_cases
WHERE pipeline_id = 'pipeline-follow-up' ORDER BY rowid;

-- Pipeline dan tahap: identitasnya tetap dan tidak bisa dihapus atau ditimpa.
CREATE TRIGGER pipelines_identity_fixed BEFORE UPDATE OF id, kind, program_id ON pipelines
BEGIN
  SELECT RAISE(ABORT, 'pipeline_identity_is_fixed');
END;
CREATE TRIGGER pipelines_kept BEFORE DELETE ON pipelines
BEGIN
  SELECT RAISE(ABORT, 'pipeline_is_kept');
END;
CREATE TRIGGER pipelines_not_replaced BEFORE INSERT ON pipelines
WHEN EXISTS (SELECT 1 FROM pipelines WHERE id = NEW.id OR program_id = NEW.program_id
  OR (kind = NEW.kind AND kind <> 'service'))
BEGIN
  SELECT RAISE(ABORT, 'pipeline_already_exists');
END;
CREATE TRIGGER pipeline_stages_identity_fixed
BEFORE UPDATE OF id, pipeline_id, kind, crm_stage_id ON pipeline_stages
BEGIN
  SELECT RAISE(ABORT, 'pipeline_stage_is_fixed');
END;
CREATE TRIGGER pipeline_stages_kept BEFORE DELETE ON pipeline_stages
BEGIN
  SELECT RAISE(ABORT, 'pipeline_stage_is_kept');
END;
CREATE TRIGGER pipeline_stages_checked BEFORE INSERT ON pipeline_stages
BEGIN
  SELECT RAISE(ABORT, 'pipeline_stage_is_fixed')
  WHERE EXISTS (SELECT 1 FROM pipeline_stages WHERE id = NEW.id)
    -- Tahap Umum hanya sebelas tahap klien di atas.
    OR NEW.crm_stage_id IS NOT NULL
    OR EXISTS (SELECT 1 FROM pipelines WHERE id = NEW.pipeline_id AND kind = 'general');
END;
-- Nama tahap Umum selalu sama dengan nama tahap klien.
CREATE TRIGGER pipeline_stages_label_follows BEFORE UPDATE OF label, is_active ON pipeline_stages
WHEN OLD.crm_stage_id IS NOT NULL AND (NEW.is_active <> 1
  OR NEW.label IS NOT (SELECT label FROM crm_stages WHERE id = OLD.crm_stage_id))
BEGIN
  SELECT RAISE(ABORT, 'pipeline_stage_is_fixed');
END;
CREATE TRIGGER crm_stages_label_copied AFTER UPDATE OF label ON crm_stages
WHEN NEW.label <> OLD.label
BEGIN
  UPDATE pipeline_stages SET label = NEW.label, version = version + 1 WHERE crm_stage_id = NEW.id;
END;

-- Kasus.
CREATE TRIGGER service_cases_checked BEFORE INSERT ON service_cases
BEGIN
  SELECT RAISE(ABORT, 'case_already_exists')
  WHERE EXISTS (SELECT 1 FROM service_cases WHERE id = NEW.id OR rowid = NEW.rowid)
    OR EXISTS (SELECT 1 FROM service_cases WHERE client_id = NEW.client_id
      AND pipeline_id = NEW.pipeline_id AND closed_at IS NULL)
    OR EXISTS (SELECT 1 FROM service_cases WHERE member_id = NEW.member_id
      AND pipeline_id = NEW.pipeline_id AND closed_at IS NULL);
  -- Member hanya di Follow-up; selain itu pemiliknya klien.
  SELECT RAISE(ABORT, 'case_owner_mismatch')
  WHERE NOT EXISTS (SELECT 1 FROM pipelines WHERE id = NEW.pipeline_id
    AND (kind = 'follow_up') = (NEW.member_id IS NOT NULL));
  SELECT RAISE(ABORT, 'pipeline_is_inactive')
  WHERE EXISTS (SELECT 1 FROM pipelines WHERE id = NEW.pipeline_id AND is_active = 0);
  SELECT RAISE(ABORT, 'case_must_start_open')
  WHERE NEW.closed_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM pipeline_stages
    WHERE id = NEW.stage_id AND pipeline_id = NEW.pipeline_id AND kind = 'open' AND is_active = 1);
  -- Kasus Umum hanya dibuat dari riwayat tahap kliennya.
  SELECT RAISE(ABORT, 'general_case_follows_client')
  WHERE NEW.pipeline_id = 'pipeline-general' AND (NEW.id <> 'general-' || NEW.client_id
    OR NOT EXISTS (SELECT 1 FROM client_stage_history WHERE client_id = NEW.client_id));
  SELECT RAISE(ABORT, 'client_is_archived')
  WHERE EXISTS (SELECT 1 FROM clients WHERE id = NEW.client_id AND archived_at IS NOT NULL);
END;
CREATE TRIGGER service_cases_rowid_valid AFTER INSERT ON service_cases
WHEN NEW.rowid < 1
BEGIN
  SELECT RAISE(ABORT, 'rowid_is_managed');
END;
CREATE TRIGGER service_cases_origin_fixed BEFORE UPDATE ON service_cases
WHEN NEW.id IS NOT OLD.id OR NEW.pipeline_id IS NOT OLD.pipeline_id
  OR NEW.client_id IS NOT OLD.client_id OR NEW.member_id IS NOT OLD.member_id
  OR NEW.created_by IS NOT OLD.created_by OR NEW.created_at IS NOT OLD.created_at
  OR NEW.rowid <> OLD.rowid
BEGIN
  SELECT RAISE(ABORT, 'case_origin_is_fixed');
END;
-- Tahap dan penutupannya hanya berubah lewat riwayat.
CREATE TRIGGER service_cases_follow_history BEFORE UPDATE OF stage_id, closed_at ON service_cases
WHEN (NEW.stage_id IS NOT OLD.stage_id OR NEW.closed_at IS NOT OLD.closed_at) AND NOT EXISTS (
  SELECT 1 FROM service_case_history h JOIN pipeline_stages s ON s.id = h.to_stage_id
  WHERE h.rowid = (SELECT MAX(rowid) FROM service_case_history WHERE case_id = NEW.id)
    AND h.to_stage_id = NEW.stage_id
    AND NEW.closed_at IS CASE WHEN s.kind IN ('completed', 'lost') THEN h.changed_at END)
BEGIN
  SELECT RAISE(ABORT, 'case_stage_needs_history');
END;
-- Kasus klien tidak pernah dihapus, sama seperti kliennya. Kasus member mengikuti data membernya.
CREATE TRIGGER service_cases_kept BEFORE DELETE ON service_cases
WHEN OLD.client_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'case_is_kept');
END;

CREATE TRIGGER service_case_history_checked BEFORE INSERT ON service_case_history
BEGIN
  SELECT RAISE(ABORT, 'case_history_is_immutable')
  WHERE EXISTS (SELECT 1 FROM service_case_history WHERE id = NEW.id OR rowid = NEW.rowid);
  -- Baris pertama tanpa tahap asal; berikutnya harus berangkat dari tahap kasusnya saat ini.
  SELECT RAISE(ABORT, 'case_origin_mismatch')
  WHERE NEW.from_stage_id IS NOT CASE
      WHEN EXISTS (SELECT 1 FROM service_case_history WHERE case_id = NEW.case_id)
        THEN (SELECT stage_id FROM service_cases WHERE id = NEW.case_id)
    END
    OR (NEW.from_stage_id IS NULL
      AND NEW.to_stage_id IS NOT (SELECT stage_id FROM service_cases WHERE id = NEW.case_id));
  SELECT RAISE(ABORT, 'stage_outside_pipeline')
  WHERE NOT EXISTS (SELECT 1 FROM pipeline_stages s JOIN service_cases k ON k.pipeline_id = s.pipeline_id
    WHERE s.id = NEW.to_stage_id AND k.id = NEW.case_id);
  SELECT RAISE(ABORT, 'general_case_follows_client')
  WHERE EXISTS (SELECT 1 FROM service_cases k WHERE k.id = NEW.case_id
      AND k.pipeline_id = 'pipeline-general'
      AND NOT EXISTS (SELECT 1 FROM client_stage_history h WHERE h.id = NEW.id
        AND h.client_id = k.client_id AND 'general-' || h.to_stage_id = NEW.to_stage_id));
  SELECT RAISE(ABORT, 'client_is_archived')
  WHERE EXISTS (SELECT 1 FROM service_cases k JOIN clients c ON c.id = k.client_id
    WHERE k.id = NEW.case_id AND c.archived_at IS NOT NULL);
  SELECT RAISE(ABORT, 'case_reason_required')
  WHERE NEW.reason IS NULL
    AND EXISTS (SELECT 1 FROM pipeline_stages WHERE id = NEW.to_stage_id AND kind = 'lost');
  SELECT RAISE(ABORT, 'case_must_reopen_early')
  WHERE EXISTS (SELECT 1 FROM pipeline_stages WHERE id = NEW.from_stage_id AND kind = 'lost')
    AND NOT EXISTS (SELECT 1 FROM pipeline_stages WHERE id = NEW.to_stage_id AND kind = 'open');
  -- Bila pipeline-nya punya tahap akad, akad wajib sebelum berjalan atau selesai, dan diulang sesudah
  -- dibuka kembali dari gagal.
  SELECT RAISE(ABORT, 'agreement_required')
  WHERE EXISTS (SELECT 1 FROM pipeline_stages s JOIN pipeline_stages a
      ON a.pipeline_id = s.pipeline_id AND a.kind = 'agreement'
      WHERE s.id = NEW.to_stage_id AND s.kind IN ('running', 'completed'))
    AND NOT EXISTS (
      SELECT 1 FROM service_case_history agreed JOIN pipeline_stages a ON a.id = agreed.to_stage_id
      WHERE agreed.case_id = NEW.case_id AND a.kind = 'agreement'
        AND agreed.rowid > COALESCE((
          SELECT MAX(reopened.rowid) FROM service_case_history reopened
          JOIN pipeline_stages l ON l.id = reopened.from_stage_id
          WHERE reopened.case_id = NEW.case_id AND l.kind = 'lost'), 0));
END;
CREATE TRIGGER service_case_history_appended AFTER INSERT ON service_case_history
WHEN NEW.rowid <> 1 + COALESCE(
  (SELECT MAX(rowid) FROM service_case_history WHERE rowid < NEW.rowid), 0)
BEGIN
  SELECT RAISE(ABORT, 'rowid_is_managed');
END;
CREATE TRIGGER service_case_history_applied AFTER INSERT ON service_case_history
WHEN NEW.from_stage_id IS NOT NULL
BEGIN
  UPDATE service_cases
  SET stage_id = NEW.to_stage_id, updated_at = NEW.changed_at,
      closed_at = (SELECT CASE WHEN kind IN ('completed', 'lost') THEN NEW.changed_at END
        FROM pipeline_stages WHERE id = NEW.to_stage_id)
  WHERE id = NEW.case_id;
END;
CREATE TRIGGER service_case_history_no_update BEFORE UPDATE ON service_case_history
BEGIN
  SELECT RAISE(ABORT, 'case_history_is_immutable');
END;
CREATE TRIGGER service_case_history_no_delete BEFORE DELETE ON service_case_history
WHEN EXISTS (SELECT 1 FROM service_cases WHERE id = OLD.case_id AND client_id IS NOT NULL)
BEGIN
  SELECT RAISE(ABORT, 'case_history_is_immutable');
END;

-- Umum: setiap baris riwayat tahap klien disalin, jadi keduanya tidak bisa berbeda.
-- Tahap yang tidak dikenal dibiarkan ditolak foreign key tabel asalnya.
CREATE TRIGGER client_stage_history_copied AFTER INSERT ON client_stage_history
WHEN EXISTS (SELECT 1 FROM crm_stages WHERE id = NEW.to_stage_id)
BEGIN
  INSERT INTO service_cases (id, pipeline_id, stage_id, client_id, created_by, created_at, updated_at)
  SELECT 'general-' || id, 'pipeline-general', 'general-' || NEW.to_stage_id, id, created_by,
    created_at, NEW.changed_at
  FROM clients WHERE id = NEW.client_id AND NEW.from_stage_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM service_cases WHERE id = 'general-' || NEW.client_id);
  INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, reason, changed_by,
    changed_at)
  VALUES (NEW.id, 'general-' || NEW.client_id, 'general-' || NEW.from_stage_id,
    'general-' || NEW.to_stage_id, NEW.reason, NEW.changed_by, NEW.changed_at);
END;

-- Follow-up: setiap member baru, lewat jalan mana pun.
CREATE TRIGGER members_enter_follow_up AFTER INSERT ON members
BEGIN
  INSERT INTO service_cases (id, pipeline_id, stage_id, member_id, created_at, updated_at)
  VALUES ('follow-up-' || NEW.id, 'pipeline-follow-up', 'follow-up-new', NEW.id, NEW.created_at,
    NEW.created_at);
  INSERT INTO service_case_history (id, case_id, to_stage_id, changed_at)
  VALUES ('follow-up-' || NEW.id, 'follow-up-' || NEW.id, 'follow-up-new', NEW.created_at);
END;
-- Selesai saat member itu mendapat data klien.
CREATE TRIGGER clients_finish_follow_up AFTER INSERT ON clients
WHEN NEW.member_id IS NOT NULL
BEGIN
  INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, changed_at)
  SELECT 'converted-' || NEW.id, id, stage_id, 'follow-up-converted', NEW.created_at
  FROM service_cases WHERE member_id = NEW.member_id AND pipeline_id = 'pipeline-follow-up'
    AND closed_at IS NULL;
END;
CREATE TRIGGER clients_link_finishes_follow_up AFTER UPDATE OF member_id ON clients
WHEN NEW.member_id IS NOT NULL AND NEW.member_id IS NOT OLD.member_id
BEGIN
  INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, changed_at)
  SELECT 'converted-' || NEW.id || '-' || NEW.member_id, id, stage_id, 'follow-up-converted',
    NEW.updated_at
  FROM service_cases WHERE member_id = NEW.member_id AND pipeline_id = 'pipeline-follow-up'
    AND closed_at IS NULL;
END;

-- Pengajuan hanya menunjuk kasus milik kliennya sendiri.
CREATE TRIGGER consultation_requests_case_checked BEFORE INSERT ON consultation_requests
WHEN NEW.case_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM service_cases WHERE id = NEW.case_id AND client_id = NEW.client_id)
BEGIN
  SELECT RAISE(ABORT, 'request_case_mismatch');
END;
CREATE TRIGGER consultation_requests_case_change_checked
BEFORE UPDATE OF case_id, client_id ON consultation_requests
WHEN NEW.case_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM service_cases WHERE id = NEW.case_id AND client_id = NEW.client_id)
BEGIN
  SELECT RAISE(ABORT, 'request_case_mismatch');
END;
