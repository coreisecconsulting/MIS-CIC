export const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** 256 bit acak, aman dipakai di cookie dan URL. */
export const randomToken = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)));

/** SHA-256 dalam base64url. Dipakai untuk menyimpan token sesi dan untuk PKCE. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return base64Url(new Uint8Array(digest));
}
