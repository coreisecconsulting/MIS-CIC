-- Catatan bebas tentang klien (alasan pindah tahap, alasan tidak lanjut, dan follow up) mendapat
-- izinnya sendiri, terpisah dari kontak pemilik. Diputuskan pemilik proyek 24 Desember 2026
-- (docs/06-planning/PHASE_4_PLAN.md bagian 2B). QA, Konsultan, dan member tidak mendapatkannya.
INSERT INTO role_permissions (role_id, permission_key, scope) VALUES
  ('role-super-admin', 'clients.notes.read', 'all'),
  ('role-super-admin', 'clients.notes.manage', 'all'),
  ('role-management', 'clients.notes.read', 'all'),
  ('role-operations', 'clients.notes.read', 'all'),
  ('role-operations', 'clients.notes.manage', 'all'),
  ('role-marketing', 'clients.notes.read', 'all'),
  ('role-marketing', 'clients.notes.manage', 'all');
