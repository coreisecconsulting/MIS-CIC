-- Pengguna, peran, izin, sesi login, dan riwayat aktivitas.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  realm TEXT NOT NULL CHECK (realm IN ('member', 'internal')),
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL UNIQUE,
  google_sub TEXT UNIQUE,
  full_name TEXT NOT NULL,
  phone_e164 TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  disabled_reason TEXT,
  last_login_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX ux_users_internal_phone ON users (phone_e164)
  WHERE realm = 'internal' AND phone_e164 IS NOT NULL;
CREATE INDEX ix_users_realm_name ON users (realm, full_name, id);

CREATE TABLE roles (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_central INTEGER NOT NULL DEFAULT 0 CHECK (is_central IN (0, 1)),
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  created_at INTEGER NOT NULL
);

CREATE TABLE role_permissions (
  role_id TEXT NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('all', 'province', 'assigned', 'own')),
  PRIMARY KEY (role_id, permission_key)
);

-- province_code untuk Koordinator Wilayah ditambahkan bersama tabel provinces.
CREATE TABLE user_roles (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES roles (id) ON DELETE RESTRICT,
  granted_by TEXT REFERENCES users (id),
  granted_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, role_id)
);
CREATE INDEX ix_user_roles_role ON user_roles (role_id);

CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  user_agent TEXT,
  ip_hash TEXT,
  revoked_at INTEGER
);
CREATE INDEX ix_sessions_user ON sessions (user_id, expires_at);

-- project_id ditambahkan bersama tabel projects.
CREATE TABLE audit_logs (
  id INTEGER PRIMARY KEY,
  occurred_at INTEGER NOT NULL,
  actor_user_id TEXT REFERENCES users (id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata_json TEXT CHECK (metadata_json IS NULL OR json_valid(metadata_json)),
  request_id TEXT,
  ip_hash TEXT
);
CREATE INDEX ix_audit_entity ON audit_logs (entity_type, entity_id, occurred_at);
CREATE INDEX ix_audit_actor ON audit_logs (actor_user_id, occurred_at);

-- Peran awal mengikuti AUTHORIZATION_MATRIX. Izin baru ditambahkan lewat migration milik fiturnya.
INSERT INTO roles (id, key, name, is_central, is_system, created_at) VALUES
  ('role-super-admin', 'super_admin', 'Super Admin', 1, 1, 0),
  ('role-management', 'management', 'Manajemen', 1, 1, 0),
  ('role-operations', 'operations', 'Operasional', 1, 1, 0),
  ('role-qa', 'qa', 'QA', 1, 1, 0),
  ('role-marketing', 'marketing', 'Marketing', 1, 1, 0),
  ('role-consultant', 'consultant', 'Konsultan', 0, 1, 0);

INSERT INTO role_permissions (role_id, permission_key, scope) VALUES
  ('role-super-admin', 'users.manage', 'all'),
  ('role-super-admin', 'master-data.manage', 'all');
