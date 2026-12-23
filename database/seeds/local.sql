-- Data contoh untuk komputer lokal. Aman dijalankan berulang kali. Jangan isi data orang sungguhan.
INSERT INTO users (id, realm, email, email_normalized, full_name, created_at, updated_at) VALUES
  ('seed-user-admin', 'internal', 'admin@contoh.test', 'admin@contoh.test', 'Alya (Super Admin)', 0, 0),
  ('seed-user-management', 'internal', 'manajemen@contoh.test', 'manajemen@contoh.test', 'Bagas (Manajemen)', 0, 0),
  ('seed-user-operations', 'internal', 'operasional@contoh.test', 'operasional@contoh.test', 'Citra (Operasional)', 0, 0),
  ('seed-user-qa', 'internal', 'qa@contoh.test', 'qa@contoh.test', 'Dimas (QA)', 0, 0),
  ('seed-user-marketing', 'internal', 'marketing@contoh.test', 'marketing@contoh.test', 'Eka (Marketing)', 0, 0),
  ('seed-user-consultant', 'internal', 'konsultan@contoh.test', 'konsultan@contoh.test', 'Farhan (Konsultan)', 0, 0)
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role_id, granted_at) VALUES
  ('seed-user-admin', 'role-super-admin', 0),
  ('seed-user-management', 'role-management', 0),
  ('seed-user-operations', 'role-operations', 0),
  ('seed-user-qa', 'role-qa', 0),
  ('seed-user-marketing', 'role-marketing', 0),
  ('seed-user-consultant', 'role-consultant', 0)
ON CONFLICT DO NOTHING;

INSERT INTO master_options (id, set_key, code, label, sort_order, is_active, created_at, updated_at) VALUES
  ('seed-expertise-1', 'expertise', 'keuangan-syariah', 'Keuangan Syariah', 1, 1, 0, 0),
  ('seed-expertise-2', 'expertise', 'sdm', 'SDM', 2, 1, 0, 0),
  ('seed-expertise-3', 'expertise', 'pemasaran', 'Pemasaran', 3, 1, 0, 0),
  ('seed-expertise-4', 'expertise', 'operasional', 'Operasional', 4, 1, 0, 0),
  ('seed-expertise-5', 'expertise', 'legal-akad', 'Legal & Akad', 5, 1, 0, 0),
  ('seed-expertise-6', 'expertise', 'strategi-bisnis', 'Strategi Bisnis', 6, 0, 0, 0),
  ('seed-sector-1', 'business_sector', 'kuliner', 'Kuliner', 1, 1, 0, 0),
  ('seed-sector-2', 'business_sector', 'retail', 'Retail', 2, 1, 0, 0),
  ('seed-sector-3', 'business_sector', 'pendidikan', 'Pendidikan', 3, 1, 0, 0),
  ('seed-batch-1', 'batch', 'akbs-angkatan-3', 'AKBS Angkatan 3', 1, 1, 0, 0),
  ('seed-class-origin-1', 'class_origin', 'akbs', 'AKBS', 1, 1, 0, 0),
  ('seed-class-origin-2', 'class_origin', 'kelas-core-isec', 'Kelas CORe ISEC', 2, 1, 0, 0)
ON CONFLICT DO NOTHING;
