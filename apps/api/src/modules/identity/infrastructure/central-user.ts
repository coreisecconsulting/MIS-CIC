/**
 * Syarat SQL untuk akun Tim Pusat yang aktif, misalnya calon PIC klien. `u` adalah tabel `users`.
 * Hanya membaca; modul lain tidak perlu mengenal bentuk peran di database.
 */
export const ACTIVE_CENTRAL_USER = `u.realm = 'internal' AND u.status = 'active' AND EXISTS (
  SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
  WHERE ur.user_id = u.id AND r.is_central = 1)`;
