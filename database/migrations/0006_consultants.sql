-- Modul Konsultan, fondasi T1 (docs/01-architecture/CONSULTANT_MODULE_DESIGN.md).
-- Nama, email, dan WA tetap di users; tabel ini hanya data profil konsultan.
-- photo_file_id (Phase 5) dan custom_fields_json (Post) ditambahkan nanti dengan ALTER TABLE.
CREATE TABLE consultants (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code GLOB 'CIC-K-[0-9][0-9][0-9][0-9]*'),
  user_id TEXT NOT NULL UNIQUE REFERENCES users (id),
  nickname TEXT NOT NULL CHECK (length(trim(nickname)) BETWEEN 1 AND 120),
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  city_code TEXT NOT NULL REFERENCES cities (code),
  class_origin_option_id TEXT NOT NULL REFERENCES master_options (id),
  cohort_option_id TEXT NOT NULL REFERENCES master_options (id),
  current_activity TEXT CHECK (current_activity IS NULL OR length(current_activity) <= 500),
  joined_on TEXT NOT NULL CHECK (joined_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
  availability_confirmed_at INTEGER NOT NULL,
  availability_prompted_at INTEGER,
  is_hidden_on_landing INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden_on_landing IN (0, 1)),
  personal_meeting_url TEXT
    CHECK (personal_meeting_url IS NULL OR personal_meeting_url GLOB 'https://*'),
  internal_notes TEXT CHECK (internal_notes IS NULL OR length(internal_notes) <= 2000),
  archived_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX ix_consultants_available ON consultants (is_available, joined_on)
  WHERE archived_at IS NULL;
CREATE INDEX ix_consultants_cohort ON consultants (cohort_option_id) WHERE archived_at IS NULL;
CREATE INDEX ix_consultants_city ON consultants (city_code) WHERE archived_at IS NULL;

-- Expertise dan bidang keahlian; jenisnya diketahui dari set_key pilihan.
CREATE TABLE consultant_options (
  consultant_id TEXT NOT NULL REFERENCES consultants (id),
  option_id TEXT NOT NULL REFERENCES master_options (id),
  PRIMARY KEY (consultant_id, option_id)
);
CREATE INDEX ix_consultant_options_option ON consultant_options (option_id, consultant_id);

CREATE TABLE consultant_service_areas (
  consultant_id TEXT NOT NULL REFERENCES consultants (id),
  province_code TEXT NOT NULL REFERENCES provinces (code),
  PRIMARY KEY (consultant_id, province_code)
);
CREATE INDEX ix_service_areas_province ON consultant_service_areas (province_code, consultant_id);

-- Izin disetujui pemilik proyek 23 Desember 2026 (AUTHORIZATION_MATRIX, CONSULTANT_MODULE_DESIGN
-- bagian 9 dan 10). consultants.private.read tidak pernah diturunkan dari izin lain.
INSERT INTO role_permissions (role_id, permission_key, scope) VALUES
  ('role-super-admin', 'consultants.read', 'all'),
  ('role-super-admin', 'consultants.manage', 'all'),
  ('role-super-admin', 'consultants.export', 'all'),
  ('role-super-admin', 'consultants.private.read', 'all'),
  ('role-management', 'consultants.read', 'all'),
  ('role-management', 'consultants.export', 'all'),
  ('role-management', 'consultants.private.read', 'all'),
  ('role-operations', 'consultants.read', 'all'),
  ('role-operations', 'consultants.manage', 'all'),
  ('role-operations', 'consultants.export', 'all'),
  ('role-operations', 'consultants.private.read', 'all'),
  ('role-qa', 'consultants.read', 'all'),
  ('role-marketing', 'consultants.read', 'all'),
  ('role-consultant', 'consultants.read', 'own'),
  ('role-consultant', 'consultants.manage', 'own');
