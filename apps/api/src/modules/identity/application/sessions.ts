import type { LoginFailure } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { normalizeEmail } from "../domain/email";
import { isSessionAlive, needsTouch, SESSION_MAX_MS } from "../domain/session";
import type { GoogleProfile, LoginAccount, SessionRepository } from "./ports";
import { hashToken, randomToken } from "./tokens";

type Dependencies = { userAgent?: string | null; sessions: SessionRepository; now: () => number };

export type LoginResult = { ok: true; token: string } | { ok: false; reason: LoginFailure };

function denialReason(account: LoginAccount | null, sub: string): LoginFailure | null {
  // Pintu ini hanya untuk pengguna internal. Pintu member dibuat bersama pendaftarannya.
  if (account?.realm !== "internal") return "belum-terdaftar";
  if (account.status !== "active") return "akun-nonaktif";
  if (account.googleSub && account.googleSub !== sub) return "akun-google-berbeda";
  return null;
}

async function startSession(
  { sessions, now, userAgent = null }: Dependencies,
  userId: string,
  sub: string | null,
) {
  const token = randomToken();
  const at = now();
  await sessions.start(
    { userAgent, idHash: await hashToken(token), userId, now: at, expiresAt: at + SESSION_MAX_MS },
    sub,
  );
  return token;
}

export function createLoginWithGoogle(deps: Dependencies) {
  return async (profile: GoogleProfile): Promise<LoginResult> => {
    const account = await deps.sessions.findAccount(profile.sub, normalizeEmail(profile.email));
    const reason = denialReason(account, profile.sub);
    if (reason || !account) {
      const denied = reason ?? "belum-terdaftar";
      await deps.sessions.recordDenied(denied, account?.id ?? null, deps.now());
      return { ok: false, reason: denied };
    }
    return { ok: true, token: await startSession(deps, account.id, profile.sub) };
  };
}

/** Hanya untuk komputer lokal. Pemanggilnya wajib memeriksa lingkungan lebih dulu. */
export function createLoginAsLocalUser(deps: Dependencies) {
  return (userId: string): Promise<string> => startSession(deps, userId, null);
}

export function createResolveSession({ sessions, now }: Dependencies) {
  return async (token: string): Promise<Actor | null> => {
    const idHash = await hashToken(token);
    const session = await sessions.find(idHash);
    const at = now();
    if (!session || !isSessionAlive(session, at)) return null;
    if (needsTouch(session, at)) await sessions.touch(idHash, at);
    return session.actor;
  };
}

export function createLogout({ sessions, now }: Dependencies) {
  return async (token: string): Promise<void> => sessions.revoke(await hashToken(token), now());
}

export function createLogoutEverywhere({ sessions, now }: Dependencies) {
  return (actor: Actor): Promise<void> => sessions.revokeAll(actor.userId, now());
}
