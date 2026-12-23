-- Riwayat Aktivitas: izin baca audit dan index untuk menampilkannya terbaru lebih dulu.
-- Disetujui pemilik proyek 23 Desember 2026: hanya Super Admin pada MVP.
INSERT INTO role_permissions (role_id, permission_key, scope) VALUES
  ('role-super-admin', 'audit-logs.read', 'all');

-- Urutan bawaan (terbaru lebih dulu) dan filter tanggal. ix_audit_actor yang sudah ada melayani
-- filter pelaku dengan urutan yang sama.
CREATE INDEX ix_audit_time ON audit_logs (occurred_at);
-- Filter jenis kejadian.
CREATE INDEX ix_audit_action ON audit_logs (action, occurred_at);
