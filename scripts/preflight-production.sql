-- Pemeriksaan production sebelum dan sesudah migration 0011-0015. Hanya membaca, dan hanya jumlah.
-- Production sudah di 0014 sejak 29 Desember 2026: sesuaikan bagian "sebelum" (S1 dan S2) saat
-- menyiapkan rilis berikutnya.
-- Dijalankan pemilik akun di D1 > core-isec-prod > Console, satu per satu.
-- `harus` diperiksa scripts/rehearse-backup.test.mjs. Hasil lain: BERHENTI, jangan merilis.

-- S1 sebelum | harus: 10 | 0010_client_followup_rules.sql | 23 | 0 | 0 | 0
-- Urutannya: migration, yang terakhir, trigger, tabel baru yang sudah ada, akun Member, peran Member.
SELECT (SELECT COUNT(*) FROM d1_migrations) AS migrasi,
  (SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1) AS terakhir,
  (SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger') AS trigger_db,
  (SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('members',
    'members_minimal', 'consent_records', 'member_registration', 'member_onboarding',
    'member_registration_attempts', 'projects', 'project_roles', 'project_members',
    'client_delegations', 'client_delegation_groups', 'client_access_days')) AS tabel_baru,
  (SELECT COUNT(*) FROM users WHERE realm <> 'internal') AS akun_member,
  (SELECT COUNT(*) FROM roles WHERE id = 'role-member' OR key = 'member') AS peran_member;

-- S2 sebelum | harus: 6 | 73
SELECT (SELECT COUNT(*) FROM roles) AS peran, (SELECT COUNT(*) FROM role_permissions) AS izin;

-- U1 sebelum dan sesudah | harus: 0 | 0 | 0
SELECT (SELECT COUNT(*) FROM clients c WHERE NOT EXISTS
    (SELECT 1 FROM client_stage_history h WHERE h.client_id = c.id)) AS tanpa_riwayat,
  (SELECT COUNT(*) FROM clients c WHERE c.crm_stage_id <> (SELECT h.to_stage_id
    FROM client_stage_history h WHERE h.client_id = c.id ORDER BY h.rowid DESC LIMIT 1)) AS tahap_beda,
  (SELECT COUNT(*) FROM users u WHERE u.status = 'active' AND NOT EXISTS
    (SELECT 1 FROM user_roles r WHERE r.user_id = u.id)) AS aktif_tanpa_peran;

-- U2 sebelum dan sesudah | harus: tanpa baris
PRAGMA foreign_key_check;

-- U3 sebelum dan sesudah | catat, dan harus sama persis. super_admin_aktif paling sedikit 1.
-- sesi dan audit boleh bertambah hanya karena login pemilik sendiri.
SELECT (SELECT COUNT(*) FROM users) AS pengguna,
  (SELECT COUNT(*) FROM users WHERE status = 'active') AS pengguna_aktif,
  (SELECT COUNT(*) FROM users WHERE google_sub IS NOT NULL) AS tertaut_google,
  (SELECT COUNT(*) FROM user_roles) AS peran_terpasang,
  (SELECT COUNT(*) FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.role_id = 'role-super-admin' AND u.status = 'active') AS super_admin_aktif,
  (SELECT COUNT(*) FROM clients) AS klien,
  (SELECT COUNT(*) FROM client_stage_history) AS riwayat_tahap,
  (SELECT COUNT(*) FROM client_followups) AS followup,
  (SELECT COUNT(*) FROM consultants) AS konsultan,
  (SELECT COUNT(*) FROM master_options) AS pilihan,
  (SELECT COUNT(*) FROM sessions) AS sesi,
  (SELECT COUNT(*) FROM audit_logs) AS audit;

-- T1 sesudah | harus: 15 | 0015_consultation_requests.sql | 54 | 0 | 0 | 0 | 0
-- Urutannya: migration, yang terakhir, trigger, pendaftaran terbuka, member, proyek, delegasi.
SELECT (SELECT COUNT(*) FROM d1_migrations) AS migrasi,
  (SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1) AS terakhir,
  (SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger') AS trigger_db,
  (SELECT COUNT(*) FROM member_registration WHERE is_open <> 0) AS pendaftaran_terbuka,
  (SELECT COUNT(*) FROM members) AS member,
  (SELECT COUNT(*) FROM projects) AS proyek,
  (SELECT COUNT(*) FROM client_delegations) AS delegasi;

-- T2 sesudah | harus: 7 | 95
SELECT (SELECT COUNT(*) FROM roles) AS peran, (SELECT COUNT(*) FROM role_permissions) AS izin;

-- R1 hanya sesudah Worker pernah dikembalikan ke 8b4188e | harus: 0
-- Delegasi aktif milik orang yang sudah bukan Konsultan aktif. Worker lama tidak mencabutnya.
SELECT COUNT(*) AS delegasi_tertinggal FROM client_delegations d
WHERE d.revoked_at IS NULL AND NOT EXISTS (SELECT 1 FROM users u
  JOIN user_roles r ON r.user_id = u.id AND r.role_id = 'role-consultant'
  WHERE u.id = d.user_id AND u.status = 'active');
