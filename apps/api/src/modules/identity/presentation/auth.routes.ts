import { type LoginFailure, type LoginOptions, localLoginSchema } from "@cic/contracts";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { NotFoundError } from "../../../kernel/app-error";
import type { HttpEnv } from "../../../platform/http/http-env";
import { validate } from "../../../platform/http/validate";
import { log } from "../../../platform/logging/logger";
import type { GoogleLogin, GoogleProfile, LoginChallenge } from "../application/ports";
import type { LoginResult } from "../application/sessions";
import { randomToken } from "../application/tokens";
import { clearSessionToken, readSessionToken, writeSessionToken } from "./session-cookie";

export type AuthServices = {
  /** Null bila kredensial Google belum diisi di lingkungan ini. */
  google: GoogleLogin | null;
  loginWithGoogle: (profile: GoogleProfile) => Promise<LoginResult>;
  /** Null di luar komputer lokal. */
  local: {
    listUsers: () => Promise<LoginOptions["localUsers"]>;
    login: (userId: string) => Promise<string>;
  } | null;
  logout: (token: string) => Promise<void>;
};

const CHALLENGE_COOKIE = "cic_oauth";
const CHALLENGE_SECONDS = 10 * 60;

const redirectUri = (c: Context) => new URL("/auth/google/callback", c.req.url).toString();
const failed = (c: Context, reason: LoginFailure) => c.redirect(`/app/masuk?gagal=${reason}`);

/** Cookie `__Host-` tidak bisa ditimpa subdomain lain, dan hanya dipakai satu kali. */
function takeChallenge(c: Context): LoginChallenge | null {
  const [state, nonce, codeVerifier] = (getCookie(c, CHALLENGE_COOKIE, "host") ?? "").split(".");
  deleteCookie(c, CHALLENGE_COOKIE, { prefix: "host", secure: true, path: "/" });
  return state && nonce && codeVerifier ? { state, nonce, codeVerifier } : null;
}

/** Semua route di file ini publik, karena dipakai sebelum login. */
export function createAuthRoutes(
  services: (env: Env, request: Request) => AuthServices,
): Hono<HttpEnv> {
  const authServices = (c: Context<HttpEnv>) => services(c.env, c.req.raw);
  const hidden = () => new NotFoundError("Alamat yang diminta tidak ditemukan.");
  /** Di luar komputer lokal, isinya tidak pernah dibaca: route ini terbuka tanpa login. */
  const localOnly = createMiddleware<HttpEnv>(async (c, next) => {
    if (!authServices(c).local) throw hidden();
    await next();
  });

  return new Hono<HttpEnv>()
    .get("/options", async (c) => {
      const { google, local } = authServices(c);
      const data: LoginOptions = {
        google: google !== null,
        localUsers: local ? await local.listUsers() : [],
      };
      return c.json({ data });
    })
    .get("/google/start", async (c) => {
      const { google } = authServices(c);
      if (!google) return failed(c, "belum-disiapkan");
      const challenge = {
        state: randomToken(),
        nonce: randomToken(),
        codeVerifier: randomToken(),
      };
      setCookie(
        c,
        CHALLENGE_COOKIE,
        [challenge.state, challenge.nonce, challenge.codeVerifier].join("."),
        {
          prefix: "host",
          httpOnly: true,
          secure: true,
          sameSite: "Lax",
          path: "/",
          maxAge: CHALLENGE_SECONDS,
        },
      );
      return c.redirect(await google.authorizationUrl(challenge, redirectUri(c)));
    })
    .get("/google/callback", async (c) => {
      const { google, loginWithGoogle } = authServices(c);
      const challenge = takeChallenge(c);
      const code = c.req.query("code");
      if (!google) return failed(c, "belum-disiapkan");
      if (c.req.query("error")) return failed(c, "dibatalkan");
      if (!code || !challenge || c.req.query("state") !== challenge.state) {
        return failed(c, "gangguan");
      }

      let profile: GoogleProfile;
      try {
        profile = await google.fetchProfile(code, challenge, redirectUri(c));
      } catch (error) {
        const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
        log("error", "auth.google_failed", {
          requestId: c.get("requestId"),
          errorName: cause instanceof Error ? cause.name : "unknown",
        });
        return failed(c, "gangguan");
      }
      const result = await loginWithGoogle(profile);
      if (!result.ok) return failed(c, result.reason);
      writeSessionToken(c, result.token);
      return c.redirect("/app");
    })
    .post("/local", localOnly, validate("json", localLoginSchema), async (c) => {
      const { local } = authServices(c);
      const { userId } = c.req.valid("json");
      const known = await local?.listUsers();
      if (!local || !known?.some((user) => user.id === userId)) {
        throw hidden();
      }
      writeSessionToken(c, await local.login(userId));
      return c.body(null, 204);
    })
    .post("/logout", async (c) => {
      const token = readSessionToken(c);
      if (token) await authServices(c).logout(token);
      clearSessionToken(c);
      return c.body(null, 204);
    });
}
