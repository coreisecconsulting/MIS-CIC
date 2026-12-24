-- Fondasi klien, P4-03 (docs/06-planning/PHASE_4_PLAN.md bagian 2A, 2B, 2E, dan 3).
-- Hanya menambah. clients.member_id menyusul di 0009; folder Drive, logo, dan kolom tambahan di
-- fasenya.

-- Kolom papan CRM. Nama dan urutannya bisa diatur Super Admin (layarnya di P4-07).
CREATE TABLE crm_board_columns (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 80),
  sort_order INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO crm_board_columns (key, label, sort_order) VALUES
  ('new', 'Klien Baru', 1),
  ('follow_up', 'Follow Up', 2),
  ('consultation', 'Konsultasi', 3),
  ('presentation', 'Presentasi', 4),
  ('closing', 'Closing / Akad', 5),
  ('engagement', 'Pendampingan', 6),
  ('extended_engagement', 'Pendampingan Lanjutan', 7);

-- Satu daftar tahap untuk papan, portal, dan laporan. Nama dan letak kolomnya bisa diatur. Kunci,
-- status klien, dan langkah portal tetap di kode (modules/clients/domain/stages.ts); test memastikan
-- keduanya sama. board_column_key NULL berarti tidak tampil di papan aktif.
CREATE TABLE crm_stages (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 80),
  board_column_key TEXT REFERENCES crm_board_columns (key),
  portal_step_key TEXT,
  client_status TEXT NOT NULL
    CHECK (client_status IN ('prospect', 'client', 'active', 'completed', 'lost')),
  sort_order INTEGER NOT NULL UNIQUE,
  version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO crm_stages
  (id, key, label, board_column_key, portal_step_key, client_status, sort_order) VALUES
  ('stage-lead-in', 'lead_in', 'Lead masuk', 'new', 'request', 'prospect', 1),
  ('stage-qualification', 'qualification', 'Kualifikasi', 'new', 'request', 'prospect', 2),
  ('stage-follow-up', 'follow_up', 'Follow up', 'follow_up', 'follow_up', 'prospect', 3),
  ('stage-initial-consultation', 'initial_consultation', 'Konsultasi awal', 'consultation', 'initial_consultation', 'prospect', 4),
  ('stage-assessment', 'assessment', 'IBC / Pre-Assessment', 'consultation', 'assessment', 'client', 5),
  ('stage-result-presentation', 'result_presentation', 'Presentasi hasil', 'presentation', 'result_presentation', 'client', 6),
  ('stage-agreement', 'agreement', 'Akad proyek', 'closing', 'agreement', 'client', 7),
  ('stage-engagement', 'engagement', 'Pendampingan', 'engagement', 'engagement', 'active', 8),
  ('stage-extended-engagement', 'extended_engagement', 'Pendampingan lanjutan', 'extended_engagement', 'extended_engagement', 'active', 9),
  ('stage-completed', 'completed', 'Selesai', NULL, 'completed', 'completed', 10),
  ('stage-lost', 'lost', 'Tidak lanjut', NULL, NULL, 'lost', 11);

CREATE TRIGGER crm_stages_fixed BEFORE UPDATE OF id, key, client_status, portal_step_key ON crm_stages
BEGIN
  SELECT RAISE(ABORT, 'crm_stage_is_fixed');
END;
CREATE TRIGGER crm_stages_kept BEFORE DELETE ON crm_stages
BEGIN
  SELECT RAISE(ABORT, 'crm_stage_is_fixed');
END;

-- Asal calon klien. Link per orang atau acara (kode di alamat) menyusul di Phase 11.
CREATE TABLE intake_sources (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  kind TEXT NOT NULL
    CHECK (kind IN ('form', 'consultant', 'event', 'whatsapp', 'member_account', 'other')),
  consultant_id TEXT REFERENCES consultants (id),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);
INSERT INTO intake_sources (id, code, label, kind) VALUES
  ('source-member', 'member', 'Pendaftaran member', 'member_account'),
  ('source-consultant', 'konsultan', 'Referral konsultan', 'consultant'),
  ('source-event', 'event', 'Event', 'event'),
  ('source-whatsapp', 'whatsapp', 'WhatsApp', 'whatsapp'),
  ('source-other', 'lainnya', 'Lainnya', 'other');

-- Kelompok data ditulis di setiap kolom; izin per kelompoknya di modules/clients/domain/fields.ts.
CREATE TABLE clients (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code GLOB 'CIC-C-[0-9][0-9][0-9][0-9]*'),
  -- ringkasan
  business_name TEXT NOT NULL CHECK (length(trim(business_name)) BETWEEN 2 AND 160),
  sector_option_id TEXT REFERENCES master_options (id),
  -- identitas pemilik
  owner_name TEXT NOT NULL CHECK (length(trim(owner_name)) BETWEEN 2 AND 120),
  owner_phone_e164 TEXT NOT NULL
    CHECK (owner_phone_e164 GLOB '+[1-9]*' AND length(owner_phone_e164) BETWEEN 9 AND 16
      AND substr(owner_phone_e164, 2) NOT GLOB '*[^0-9]*'),
  owner_position TEXT CHECK (length(owner_position) <= 120),
  -- profil usaha
  ownership_option_id TEXT REFERENCES master_options (id),
  legal_form_option_id TEXT REFERENCES master_options (id),
  business_age_option_id TEXT REFERENCES master_options (id),
  city_code TEXT REFERENCES cities (code),
  employee_count INTEGER CHECK (employee_count BETWEEN 0 AND 100000),
  branch_count INTEGER CHECK (branch_count BETWEEN 0 AND 100000),
  -- SDM
  pay_scheme_option_id TEXT REFERENCES master_options (id),
  duty_clarity_option_id TEXT REFERENCES master_options (id),
  -- operasional
  daily_manager_option_id TEXT REFERENCES master_options (id),
  -- keuangan
  revenue_range_option_id TEXT REFERENCES master_options (id),
  capital_source_option_id TEXT REFERENCES master_options (id),
  -- kinerja
  business_model TEXT CHECK (length(business_model) <= 2000),
  operating_phase_option_id TEXT REFERENCES master_options (id),
  -- data sistem
  crm_stage_id TEXT NOT NULL DEFAULT 'stage-lead-in' REFERENCES crm_stages (id),
  qualification TEXT NOT NULL DEFAULT 'needs_data'
    CHECK (qualification IN ('qualified', 'not_qualified', 'needs_data')),
  lost_reason TEXT CHECK (length(trim(lost_reason)) BETWEEN 1 AND 500),
  intake_source_id TEXT REFERENCES intake_sources (id),
  pic_user_id TEXT REFERENCES users (id),
  created_by TEXT NOT NULL REFERENCES users (id),
  archived_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK ((crm_stage_id = 'stage-lost') = (lost_reason IS NOT NULL))
);
CREATE INDEX ix_clients_stage ON clients (crm_stage_id, created_at) WHERE archived_at IS NULL;
CREATE INDEX ix_clients_pic ON clients (pic_user_id) WHERE archived_at IS NULL;
CREATE INDEX ix_clients_created ON clients (created_at) WHERE archived_at IS NULL;
-- Untuk peringatan nomor yang sudah dipakai usaha lain. Sengaja tidak unik.
CREATE INDEX ix_clients_phone ON clients (owner_phone_e164);

-- Kode dan pembuat berasal dari server dan tidak pernah berubah.
CREATE TRIGGER clients_origin_fixed BEFORE UPDATE OF id, code, created_by, created_at ON clients
BEGIN
  SELECT RAISE(ABORT, 'client_origin_is_fixed');
END;

-- Riwayat adalah sumber tahap: menambah satu baris di sini sekaligus memindahkan kliennya, jadi
-- keduanya tidak bisa berbeda. Aturan perpindahan lengkap ada di domain; di sini hanya yang tidak
-- boleh dilanggar oleh jalan mana pun.
CREATE TABLE client_stage_history (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients (id),
  from_stage_id TEXT REFERENCES crm_stages (id),
  to_stage_id TEXT NOT NULL REFERENCES crm_stages (id),
  reason TEXT CHECK (length(trim(reason)) BETWEEN 1 AND 500),
  changed_by TEXT REFERENCES users (id),
  changed_at INTEGER NOT NULL,
  CHECK (from_stage_id IS NULL OR from_stage_id <> to_stage_id),
  CHECK (to_stage_id <> 'stage-lost' OR reason IS NOT NULL)
);
CREATE INDEX ix_client_stage_history ON client_stage_history (client_id, changed_at);
-- Menghitung klien yang pernah mencapai Akad (2E).
CREATE INDEX ix_client_stage_reached ON client_stage_history (to_stage_id, client_id);

CREATE TRIGGER clients_start_at_lead BEFORE INSERT ON clients
WHEN NEW.crm_stage_id <> 'stage-lead-in'
BEGIN
  SELECT RAISE(ABORT, 'client_must_start_at_lead');
END;

CREATE TRIGGER client_stage_history_checked BEFORE INSERT ON client_stage_history
BEGIN
  -- INSERT OR REPLACE menghapus baris lama tanpa menjalankan trigger hapus.
  SELECT RAISE(ABORT, 'stage_history_is_immutable')
  WHERE EXISTS (SELECT 1 FROM client_stage_history WHERE id = NEW.id);

  -- Baris pertama tanpa tahap asal; berikutnya harus berangkat dari tahap kliennya saat ini.
  SELECT RAISE(ABORT, 'stage_origin_mismatch')
  WHERE NEW.from_stage_id IS NOT CASE
      WHEN EXISTS (SELECT 1 FROM client_stage_history WHERE client_id = NEW.client_id)
        THEN (SELECT crm_stage_id FROM clients WHERE id = NEW.client_id)
    END
    OR (NEW.from_stage_id IS NULL AND NEW.to_stage_id <> 'stage-lead-in');

  SELECT RAISE(ABORT, 'client_is_archived')
  WHERE EXISTS (SELECT 1 FROM clients WHERE id = NEW.client_id AND archived_at IS NOT NULL);

  -- Akad wajib sebelum tahap 8 sampai 10, dan harus diulang setelah dibuka kembali dari Tidak lanjut.
  SELECT RAISE(ABORT, 'agreement_required')
  WHERE NEW.to_stage_id IN ('stage-engagement', 'stage-extended-engagement', 'stage-completed')
    AND NOT EXISTS (
      SELECT 1 FROM client_stage_history AS agreed
      WHERE agreed.client_id = NEW.client_id AND agreed.to_stage_id = 'stage-agreement'
        AND agreed.rowid > COALESCE(
          (SELECT MAX(reopened.rowid) FROM client_stage_history AS reopened
           WHERE reopened.client_id = NEW.client_id AND reopened.from_stage_id = 'stage-lost'), 0)
    );
END;

CREATE TRIGGER client_stage_history_applied AFTER INSERT ON client_stage_history
WHEN NEW.from_stage_id IS NOT NULL
BEGIN
  UPDATE clients
  SET crm_stage_id = NEW.to_stage_id,
      lost_reason = CASE WHEN NEW.to_stage_id = 'stage-lost' THEN NEW.reason END
  WHERE id = NEW.client_id;
END;

-- Menolak perubahan tahap yang tidak lewat riwayat.
CREATE TRIGGER clients_stage_follows_history BEFORE UPDATE OF crm_stage_id ON clients
WHEN NEW.crm_stage_id IS NOT (
  SELECT to_stage_id FROM client_stage_history
  WHERE client_id = NEW.id ORDER BY rowid DESC LIMIT 1
)
BEGIN
  SELECT RAISE(ABORT, 'stage_change_needs_history');
END;

CREATE TRIGGER client_stage_history_no_update BEFORE UPDATE ON client_stage_history
BEGIN
  SELECT RAISE(ABORT, 'stage_history_is_immutable');
END;
CREATE TRIGGER client_stage_history_no_delete BEFORE DELETE ON client_stage_history
BEGIN
  SELECT RAISE(ABORT, 'stage_history_is_immutable');
END;

CREATE TABLE client_followups (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients (id),
  channel TEXT CHECK (channel IN ('whatsapp', 'phone', 'video', 'in_person', 'email')),
  pic_user_id TEXT NOT NULL REFERENCES users (id),
  due_on TEXT NOT NULL CHECK (due_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  done_at INTEGER,
  summary TEXT CHECK (length(summary) <= 2000),
  next_action TEXT CHECK (length(next_action) <= 500),
  created_by TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  -- Kanal diketahui setelah dilakukan.
  CHECK (done_at IS NULL OR channel IS NOT NULL)
);
CREATE INDEX ix_followups_client ON client_followups (client_id, due_on);
CREATE INDEX ix_followups_open ON client_followups (pic_user_id, due_on) WHERE done_at IS NULL;

-- Sembilan kelompok pilihan klien (Q-14, 2E). Bidang usaha memakai kelompok yang sudah ada. Kode
-- tidak berubah walau namanya diganti di layar Kategori.
INSERT INTO master_options (id, set_key, code, label, sort_order, created_at, updated_at) VALUES
  ('option-ownership-personal', 'business_ownership', 'personal', 'Pribadi', 1, 0, 0),
  ('option-ownership-family', 'business_ownership', 'family', 'Keluarga', 2, 0, 0),
  ('option-ownership-partnership', 'business_ownership', 'partnership', 'Kemitraan (syirkah)', 3, 0, 0),
  ('option-ownership-other', 'business_ownership', 'other', 'Lainnya', 4, 0, 0),
  ('option-legal-sole', 'legal_form', 'sole', 'Perorangan', 1, 0, 0),
  ('option-legal-cv', 'legal_form', 'cv', 'CV', 2, 0, 0),
  ('option-legal-pt', 'legal_form', 'pt', 'PT', 3, 0, 0),
  ('option-legal-cooperative', 'legal_form', 'cooperative', 'Koperasi', 4, 0, 0),
  ('option-legal-other', 'legal_form', 'other', 'Lainnya', 5, 0, 0),
  ('option-age-lt-1y', 'business_age', 'lt-1y', 'Di bawah 1 tahun', 1, 0, 0),
  ('option-age-1y-3y', 'business_age', '1y-3y', '1–3 tahun', 2, 0, 0),
  ('option-age-3y-5y', 'business_age', '3y-5y', '3–5 tahun', 3, 0, 0),
  ('option-age-gt-5y', 'business_age', 'gt-5y', 'Di atas 5 tahun', 4, 0, 0),
  ('option-pay-salary', 'pay_scheme', 'salary', 'Gaji tetap', 1, 0, 0),
  ('option-pay-profit-sharing', 'pay_scheme', 'profit-sharing', 'Bagi hasil', 2, 0, 0),
  ('option-pay-commission', 'pay_scheme', 'commission', 'Komisi', 3, 0, 0),
  ('option-pay-mixed', 'pay_scheme', 'mixed', 'Campuran', 4, 0, 0),
  ('option-duty-yes', 'duty_clarity', 'yes', 'Ya', 1, 0, 0),
  ('option-duty-partly', 'duty_clarity', 'partly', 'Sebagian', 2, 0, 0),
  ('option-duty-no', 'duty_clarity', 'no', 'Belum', 3, 0, 0),
  ('option-manager-owner', 'daily_manager', 'owner', 'Owner', 1, 0, 0),
  ('option-manager-manager', 'daily_manager', 'manager', 'Manajer', 2, 0, 0),
  ('option-manager-family', 'daily_manager', 'family', 'Keluarga', 3, 0, 0),
  ('option-manager-other', 'daily_manager', 'other', 'Lainnya', 4, 0, 0),
  ('option-phase-startup', 'operating_phase', 'startup', 'Rintisan', 1, 0, 0),
  ('option-phase-growing', 'operating_phase', 'growing', 'Bertumbuh', 2, 0, 0),
  ('option-phase-stable', 'operating_phase', 'stable', 'Stabil', 3, 0, 0),
  ('option-phase-declining', 'operating_phase', 'declining', 'Menurun', 4, 0, 0),
  ('option-revenue-lt-5m', 'revenue_range', 'lt-5m', 'Di bawah Rp5 juta', 1, 0, 0),
  ('option-revenue-5m-10m', 'revenue_range', '5m-10m', 'Rp5 juta sampai di bawah Rp10 juta', 2, 0, 0),
  ('option-revenue-10m-25m', 'revenue_range', '10m-25m', 'Rp10 juta sampai di bawah Rp25 juta', 3, 0, 0),
  ('option-revenue-25m-50m', 'revenue_range', '25m-50m', 'Rp25 juta sampai di bawah Rp50 juta', 4, 0, 0),
  ('option-revenue-50m-100m', 'revenue_range', '50m-100m', 'Rp50 juta sampai di bawah Rp100 juta', 5, 0, 0),
  ('option-revenue-100m-250m', 'revenue_range', '100m-250m', 'Rp100 juta sampai di bawah Rp250 juta', 6, 0, 0),
  ('option-revenue-250m-500m', 'revenue_range', '250m-500m', 'Rp250 juta sampai di bawah Rp500 juta', 7, 0, 0),
  ('option-revenue-500m-1b', 'revenue_range', '500m-1b', 'Rp500 juta sampai di bawah Rp1 miliar', 8, 0, 0),
  ('option-revenue-gte-1b', 'revenue_range', 'gte-1b', 'Rp1 miliar atau lebih', 9, 0, 0),
  ('option-revenue-unknown', 'revenue_range', 'unknown', 'Belum diketahui', 10, 0, 0),
  ('option-revenue-undisclosed', 'revenue_range', 'undisclosed', 'Tidak ingin menyebutkan', 11, 0, 0),
  ('option-capital-personal', 'capital_source', 'personal', 'Pribadi', 1, 0, 0),
  ('option-capital-family', 'capital_source', 'family', 'Keluarga', 2, 0, 0),
  ('option-capital-bank-loan', 'capital_source', 'bank-loan', 'Pinjaman bank', 3, 0, 0),
  ('option-capital-sharia-financing', 'capital_source', 'sharia-financing', 'Pembiayaan syariah', 4, 0, 0),
  ('option-capital-investor', 'capital_source', 'investor', 'Investor', 5, 0, 0),
  ('option-capital-other', 'capital_source', 'other', 'Lainnya', 6, 0, 0);

-- Matriks 2B. Izin member dan portal menyusul di 0008.
INSERT INTO role_permissions (role_id, permission_key, scope) VALUES
  ('role-super-admin', 'clients.read', 'all'),
  ('role-super-admin', 'clients.manage', 'all'),
  ('role-super-admin', 'clients.identity.read', 'all'),
  ('role-super-admin', 'clients.staffing.read', 'all'),
  ('role-super-admin', 'clients.staffing.manage', 'all'),
  ('role-super-admin', 'clients.operations.read', 'all'),
  ('role-super-admin', 'clients.operations.manage', 'all'),
  ('role-super-admin', 'clients.financial.read', 'all'),
  ('role-super-admin', 'clients.financial.manage', 'all'),
  ('role-super-admin', 'clients.performance.read', 'all'),
  ('role-super-admin', 'clients.performance.manage', 'all'),
  ('role-super-admin', 'clients.crm.manage', 'all'),
  ('role-super-admin', 'clients.engagement.manage', 'all'),
  ('role-super-admin', 'clients.reopen', 'all'),
  ('role-super-admin', 'clients.archive', 'all'),
  ('role-super-admin', 'clients.export', 'all'),
  ('role-super-admin', 'crm-stages.manage', 'all'),
  ('role-management', 'clients.read', 'all'),
  ('role-management', 'clients.identity.read', 'all'),
  ('role-management', 'clients.staffing.read', 'all'),
  ('role-management', 'clients.operations.read', 'all'),
  ('role-management', 'clients.financial.read', 'all'),
  ('role-management', 'clients.performance.read', 'all'),
  ('role-management', 'clients.export', 'all'),
  ('role-operations', 'clients.read', 'all'),
  ('role-operations', 'clients.manage', 'all'),
  ('role-operations', 'clients.identity.read', 'all'),
  ('role-operations', 'clients.staffing.read', 'all'),
  ('role-operations', 'clients.staffing.manage', 'all'),
  ('role-operations', 'clients.operations.read', 'all'),
  ('role-operations', 'clients.operations.manage', 'all'),
  ('role-operations', 'clients.financial.read', 'all'),
  ('role-operations', 'clients.financial.manage', 'all'),
  ('role-operations', 'clients.performance.read', 'all'),
  ('role-operations', 'clients.performance.manage', 'all'),
  ('role-operations', 'clients.crm.manage', 'all'),
  ('role-operations', 'clients.engagement.manage', 'all'),
  ('role-operations', 'clients.reopen', 'all'),
  ('role-operations', 'clients.archive', 'all'),
  ('role-operations', 'clients.export', 'all'),
  ('role-qa', 'clients.read', 'all'),
  ('role-qa', 'clients.staffing.read', 'all'),
  ('role-qa', 'clients.operations.read', 'all'),
  ('role-marketing', 'clients.read', 'all'),
  ('role-marketing', 'clients.manage', 'all'),
  ('role-marketing', 'clients.identity.read', 'all'),
  ('role-marketing', 'clients.staffing.read', 'all'),
  ('role-marketing', 'clients.crm.manage', 'all');
