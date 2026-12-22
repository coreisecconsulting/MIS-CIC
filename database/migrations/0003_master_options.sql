-- Daftar pilihan yang bisa diatur tanpa mengubah kode.
-- Pilihan lama dinonaktifkan, tidak dihapus, supaya data yang memakainya tetap terbaca.
CREATE TABLE master_options (
  id TEXT PRIMARY KEY,
  set_key TEXT NOT NULL,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  parent_option_id TEXT REFERENCES master_options (id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (set_key, code)
);
CREATE UNIQUE INDEX ux_master_options_label ON master_options (set_key, label COLLATE NOCASE);
CREATE INDEX ix_master_options_order ON master_options (set_key, sort_order, id);
