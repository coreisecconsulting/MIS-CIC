import type { Page, SessionQuery, SignedInDevice } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ConflictError, NotFoundError, UnauthenticatedError } from "../../../kernel/app-error";
import { describeDevice } from "../domain/device";
import type { SessionKey, SessionRepository } from "./ports";
import { base64Url, hashToken } from "./tokens";

// rowid hanya untuk pencarian. Tanda tangan mengikat ID ke sesi peminta dan
// sesi tujuan agar ID lama tidak dapat mencabut sesi baru saat rowid dipakai ulang.
async function context(token: string | undefined) {
  if (!token) throw new UnauthenticatedError("Silakan masuk terlebih dahulu.");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(token),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return {
    currentHash: await hashToken(token),
    async publicId({ locator, idHash }: SessionKey) {
      const message = encoder.encode(["cic:device:v1", locator, idHash].join(":"));
      const tag = await crypto.subtle.sign("HMAC", key, message);
      return `${locator}.${base64Url(new Uint8Array(tag))}`;
    },
  };
}

export function createDeviceServices(sessions: SessionRepository, now: () => number) {
  return {
    async listSessions(
      actor: Actor,
      token: string | undefined,
      query: SessionQuery,
    ): Promise<Page<SignedInDevice>> {
      const { currentHash, publicId } = await context(token);
      const { data, meta } = await sessions.listActive(actor.userId, currentHash, now(), query);
      return {
        meta,
        data: await Promise.all(
          data.map(async (row) => ({
            id: await publicId(row),
            current: row.idHash === currentHash,
            ...describeDevice(row.userAgent),
            createdAt: row.createdAt,
            lastSeenAt: row.lastSeenAt,
          })),
        ),
      };
    },
    async revokeSession(actor: Actor, token: string | undefined, id: string) {
      const { currentHash, publicId } = await context(token);
      const target = await sessions.findActive(actor.userId, id.slice(0, id.indexOf(".")), now());
      if (!target || (await publicId(target)) !== id)
        throw new NotFoundError("Sesi tidak ditemukan atau sudah berakhir.");
      if (target.idHash === currentHash)
        throw new ConflictError("Gunakan menu Keluar untuk mengakhiri sesi ini.");
      await sessions.revokeOther(actor.userId, currentHash, target.idHash, now());
    },
  };
}
