import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ExternalServiceError } from "../../../kernel/app-error";
import { GoogleOAuthLogin } from "./google-login";

const google = new GoogleOAuthLogin({ clientId: "client", clientSecret: "secret" });
const challenge = { state: "s", nonce: "n", codeVerifier: "v" };
const CALLBACK = "https://cic.test/auth/google/callback";
const claims = { email: "ana@contoh.test", email_verified: true, nonce: "n" };

let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let jwks: unknown;
let idToken: string;

const sign = (overrides: Record<string, unknown> = {}, key = keys.privateKey) =>
  new SignJWT({ iss: "https://accounts.google.com", aud: "client", ...claims, ...overrides })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setSubject("g-1")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);

beforeAll(async () => {
  keys = await generateKeyPair("RS256");
  jwks = { keys: [{ ...(await exportJWK(keys.publicKey)), kid: "k1", alg: "RS256" }] };
});

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) =>
      Response.json(String(url).endsWith("/token") ? { id_token: idToken } : jwks),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());

const fetchProfile = () => google.fetchProfile("kode", challenge, CALLBACK);

describe("GoogleOAuthLogin", () => {
  it("meminta login dengan PKCE dan scope minimum", async () => {
    const url = new URL(await google.authorizationUrl(challenge, CALLBACK));
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      scope: "openid email profile",
      code_challenge_method: "S256",
      redirect_uri: CALLBACK,
    });
    expect(url.search).not.toContain("secret");
  });

  it("menerima token yang sah", async () => {
    idToken = await sign();
    expect(await fetchProfile()).toEqual({ sub: "g-1", email: "ana@contoh.test" });
  });

  it.each([
    ["penerbit", { iss: "https://jahat.test" }],
    ["tujuan", { aud: "aplikasi-lain" }],
    ["nonce", { nonce: "lain" }],
    ["email", { email_verified: false }],
  ])("menolak %s yang salah", async (_name, overrides) => {
    idToken = await sign(overrides);
    await expect(fetchProfile()).rejects.toBeInstanceOf(ExternalServiceError);
  });

  it("menolak tanda tangan palsu", async () => {
    idToken = await sign({}, (await generateKeyPair("RS256")).privateKey);
    await expect(fetchProfile()).rejects.toBeInstanceOf(ExternalServiceError);
  });
});
