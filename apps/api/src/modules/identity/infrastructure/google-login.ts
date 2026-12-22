import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { ExternalServiceError } from "../../../kernel/app-error";
import type { GoogleLogin, GoogleProfile, LoginChallenge } from "../application/ports";
import { hashToken } from "../application/tokens";

// https://developers.google.com/identity/openid-connect/openid-connect
const AUTHORIZATION_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

const tokenSchema = z.object({ id_token: z.string() });
const claimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string().min(1),
  email_verified: z.literal(true),
  nonce: z.string(),
});

export type GoogleCredentials = { clientId: string; clientSecret: string };

export class GoogleOAuthLogin implements GoogleLogin {
  constructor(private readonly credentials: GoogleCredentials) {}

  async authorizationUrl(challenge: LoginChallenge, redirectUri: string): Promise<string> {
    const url = new URL(AUTHORIZATION_URL);
    url.search = new URLSearchParams({
      client_id: this.credentials.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state: challenge.state,
      nonce: challenge.nonce,
      code_challenge: await hashToken(challenge.codeVerifier),
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    return url.toString();
  }

  async fetchProfile(
    code: string,
    challenge: LoginChallenge,
    redirectUri: string,
  ): Promise<GoogleProfile> {
    try {
      const response = await fetch(TOKEN_URL, {
        method: "POST",
        body: new URLSearchParams({
          client_id: this.credentials.clientId,
          client_secret: this.credentials.clientSecret,
          code,
          code_verifier: challenge.codeVerifier,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Token endpoint menjawab ${response.status}`);

      const { id_token } = tokenSchema.parse(await response.json());
      const { payload } = await jwtVerify(id_token, googleKeys, {
        issuer: ISSUERS,
        audience: this.credentials.clientId,
        algorithms: ["RS256"],
        requiredClaims: ["exp"],
      });
      const claims = claimsSchema.parse(payload);
      if (claims.nonce !== challenge.nonce) throw new Error("Nonce tidak cocok");
      return { sub: claims.sub, email: claims.email };
    } catch (error) {
      throw new ExternalServiceError("Login Google gagal diperiksa.", { cause: error });
    }
  }
}
