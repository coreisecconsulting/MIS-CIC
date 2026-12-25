/**
 * ID riwayat pertama yang selalu sama untuk pengguna dan permintaan yang sama. Riwayat tidak bisa
 * ditimpa, jadi kiriman ulang ditolak database tanpa perlu tabel tersendiri. Pengguna ikut dihitung,
 * supaya permintaan seseorang tidak pernah menemukan klien yang dibuat orang lain.
 */
export async function requestEntryId(userId: string, requestId: string): Promise<string> {
  const text = new TextEncoder().encode(JSON.stringify(["client.create", userId, requestId]));
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", text)).slice(0, 16);
  // UUID versi 8: isinya ditentukan aplikasi (RFC 9562).
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x80;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
