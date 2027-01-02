-- Master layanan, A1 Sprint A (docs/06-planning/SPRINT_A_BUSINESS_FOUNDATION.md). Hanya menambah:
-- tiga layanan lama dan semua pengajuannya tidak disentuh.

ALTER TABLE programs ADD COLUMN summary TEXT
  CHECK (summary IS NULL OR length(trim(summary)) BETWEEN 1 AND 300);
-- Nama ikonnya diperiksa aplikasi (packages/contracts/src/programs.ts).
ALTER TABLE programs ADD COLUMN icon_key TEXT NOT NULL DEFAULT 'briefcase'
  CHECK (length(icon_key) BETWEEN 1 AND 40);
-- Tampil di halaman depan. Terpisah dari is_requestable, yaitu bisa diajukan member.
ALTER TABLE programs ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1));
ALTER TABLE programs ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE programs ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE programs ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX ux_programs_name ON programs (lower(name));

-- Delapan layanan halaman depan, nama dan urutannya dari pemilik proyek (31 Desember 2026). Belum bisa
-- diajukan member; penyatuannya dengan tiga layanan lama menunggu Q-82 dan dilakukan lewat layar.
INSERT INTO programs (id, key, name, icon_key, is_public, is_requestable, sort_order) VALUES
  ('program-business-assessment', 'business_assessment', 'Assessment Kesyar''ian Bisnis', 'clipboard-check', 1, 0, 4),
  ('program-corporate-remodeling', 'corporate_remodeling', 'Shariah Corporate Re-Modeling', 'building', 1, 0, 5),
  ('program-sharia-pre-assessment', 'sharia_pre_assessment', 'Pre-Assessment Business Syariah', 'file-search', 1, 0, 6),
  ('program-diagnostic-visit', 'diagnostic_visit', 'Offline Business Diagnostic Visit', 'map-pin', 1, 0, 7),
  ('program-opening-stabilization', 'opening_stabilization', 'Opening & Stabilization Program', 'store', 1, 0, 8),
  ('program-system-engagement', 'system_engagement', 'Penataan Sistem Bisnis & Pendampingan Eksekusi', 'workflow', 1, 0, 9),
  ('program-kaffah-conversion', 'kaffah_conversion', 'SBMC Kaffah Conversion (30 Hari)', 'refresh', 1, 0, 10),
  ('program-contract-review', 'contract_review', 'Review & Redrafting Akad Syariah', 'file-pen', 1, 0, 11);

-- Pengajuan lama menunjuk ke sini. Layanan yang tidak dipakai lagi dinonaktifkan, bukan dihapus.
CREATE TRIGGER programs_identity_fixed BEFORE UPDATE OF id, key, created_at ON programs
WHEN NEW.id IS NOT OLD.id OR NEW.key IS NOT OLD.key OR NEW.created_at IS NOT OLD.created_at
BEGIN
  SELECT RAISE(ABORT, 'program_identity_is_fixed');
END;
CREATE TRIGGER programs_kept BEFORE DELETE ON programs
BEGIN
  SELECT RAISE(ABORT, 'program_is_kept');
END;
-- OR REPLACE menghapus baris lama tanpa menjalankan trigger hapus.
CREATE TRIGGER programs_not_replaced BEFORE INSERT ON programs
WHEN EXISTS (
  SELECT 1 FROM programs WHERE id = NEW.id OR key = NEW.key OR lower(name) = lower(NEW.name)
)
BEGIN
  SELECT RAISE(ABORT, 'program_already_exists');
END;
