import type { ConsultantExportQuery } from "@cic/contracts";

/** Halaman lanjutan hanya diterima selama ini sejak ekspor dimulai. */
export const EXPORT_VALID_MS = 15 * 60_000;

/** Kunci acak 256 bit untuk satu ekspor. Hanya klien yang menyimpannya; server menyimpan sidiknya. */
export const newExportKey = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)));

export type ExportContext = {
  exportId: string;
  key: string;
  userId: string;
  /** Token sesi. Hanya masuk ke sidik satu arah, tidak pernah disimpan. */
  session: string;
  includesContacts: boolean;
  query: ConsultantExportQuery;
};

/**
 * Sidik satu arah dari seluruh konteks ekspor, disimpan di catatan auditnya. Halaman lanjutan harus
 * menghasilkan sidik yang sama, jadi pengguna, sesi, filter, urutan, dan hak kontak tidak bisa
 * diganti di tengah jalan. Kunci acak mencegah isi pencarian ditebak dari catatan audit.
 */
export async function exportFingerprint(context: ExportContext): Promise<string> {
  const { exportId, key, userId, session, includesContacts, query } = context;
  // Urutan tetap, supaya susunan JSON dari klien tidak berpengaruh.
  const canonical = JSON.stringify([
    "consultant-export/1",
    exportId,
    key,
    userId,
    session,
    includesContacts,
    query.q.toLowerCase(),
    query.province ?? null,
    query.classOrigin ?? null,
    query.expertise ?? null,
    query.availability,
    query.status,
    query.sort,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return base64Url(new Uint8Array(digest));
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
