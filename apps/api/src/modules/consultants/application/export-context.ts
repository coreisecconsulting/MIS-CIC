import type { ConsultantExportQuery } from "@cic/contracts";

/** Halaman lanjutan hanya diterima selama ini sejak ekspor dimulai. */
export const EXPORT_VALID_MS = 15 * 60_000;

/** Rahasia acak 256 bit untuk satu ekspor. Hanya disimpan di server, tidak pernah dikirim. */
export const newExportSecret = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)));

export type ExportContext = {
  exportId: string;
  userId: string;
  /** Token sesi. Hanya ikut ditandatangani, tidak pernah disimpan. */
  session: string;
  includesContacts: boolean;
  query: ConsultantExportQuery;
};

/**
 * Tanda tangan server untuk satu posisi halaman. Karena rahasianya tidak pernah keluar, posisi yang
 * tidak pernah diterbitkan tidak bisa dibuat, dan posisi yang sah hanya berlaku untuk pengguna,
 * sesi, hak kontak, pencarian, filter, dan urutan yang sama.
 */
export async function signPosition(
  secret: string,
  context: ExportContext,
  code: string,
): Promise<string> {
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), message(context, code));
  return base64Url(new Uint8Array(signature));
}

export async function isIssuedPosition(
  secret: string,
  context: ExportContext,
  { code, proof }: { code: string; proof: string },
): Promise<boolean> {
  const signature = Uint8Array.from(atob(proof.replaceAll("-", "+").replaceAll("_", "/")), (char) =>
    char.charCodeAt(0),
  );
  // `verify` membandingkan dalam waktu tetap.
  return crypto.subtle.verify("HMAC", await hmacKey(secret), signature, message(context, code));
}

const encoder = new TextEncoder();
const hmacKey = (secret: string) =>
  crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

/** Urutan tetap, supaya susunan JSON dari klien tidak berpengaruh. */
function message(context: ExportContext, code: string): Uint8Array {
  const { exportId, userId, session, includesContacts, query } = context;
  return encoder.encode(
    JSON.stringify([
      "consultant-export/2",
      exportId,
      userId,
      session,
      includesContacts,
      // Persis seperti yang dikirim ke SQL. Aturan huruf besar JavaScript dan SQLite berbeda untuk
      // huruf beraksen, jadi menyamakannya di sini pernah meloloskan pencarian lain.
      query.q,
      query.province ?? null,
      query.classOrigin ?? null,
      query.expertise ?? null,
      query.availability,
      query.status,
      query.sort,
      code,
    ]),
  );
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
