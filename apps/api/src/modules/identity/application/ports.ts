import type {
  LoginFailure,
  LoginOptions,
  Page,
  Role,
  SessionQuery,
  User,
  UserListQuery,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";

export type GoogleProfile = { sub: string; email: string };

export type LoginChallenge = { state: string; nonce: string; codeVerifier: string };

export interface GoogleLogin {
  authorizationUrl(challenge: LoginChallenge, redirectUri: string): Promise<string>;
  /** Menukar kode dengan profil yang tanda tangannya sudah diperiksa. */
  fetchProfile(
    code: string,
    challenge: LoginChallenge,
    redirectUri: string,
  ): Promise<GoogleProfile>;
}

export type LoginAccount = {
  id: string;
  realm: "member" | "internal";
  status: "active" | "disabled";
  googleSub: string | null;
};

export type NewSession = {
  userAgent: string | null;
  idHash: string;
  userId: string;
  now: number;
  expiresAt: number;
};

export type StoredSession = { actor: Actor; lastSeenAt: number; expiresAt: number };

export type SessionKey = { locator: string; idHash: string };
export type DeviceRow = SessionKey & {
  createdAt: number;
  lastSeenAt: number;
  userAgent: string | null;
};
export interface SessionRepository {
  listActive(
    userId: string,
    currentHash: string,
    at: number,
    query: SessionQuery,
  ): Promise<Page<DeviceRow>>;
  findActive(userId: string, locator: string, at: number): Promise<SessionKey | null>;
  revokeOther(userId: string, currentHash: string, targetHash: string, at: number): Promise<void>;
  findAccount(sub: string, emailNormalized: string): Promise<LoginAccount | null>;
  /** Membuat sesi, menautkan akun Google, dan mencatat login sebagai satu kesatuan. */
  start(session: NewSession, googleSub: string | null): Promise<void>;
  recordDenied(reason: LoginFailure, userId: string | null, at: number): Promise<void>;
  /** Null bila sesi tidak ada, sudah dicabut, atau akunnya nonaktif. */
  find(idHash: string): Promise<StoredSession | null>;
  touch(idHash: string, at: number): Promise<void>;
  revoke(idHash: string, at: number): Promise<void>;
  revokeAll(userId: string, at: number): Promise<void>;
  listLocalUsers(): Promise<LoginOptions["localUsers"]>;
}

export type UserDraft = Omit<User, "roles" | "lastLoginAt"> & {
  emailNormalized: string;
  roleIds: string[];
};

export interface UserRepository {
  list(query: UserListQuery): Promise<Page<User>>;
  findById(id: string): Promise<User | null>;
  listRoles(): Promise<Role[]>;
  /** Gagal dengan ValidationError bila emailnya sudah dipakai. */
  insert(user: UserDraft, actor: Actor, at: number): Promise<void>;
  /** `expectedVersion` lama menghasilkan StaleVersionError. Akun nonaktif kehilangan semua sesinya. */
  update(user: UserDraft, expectedVersion: number, actor: Actor, at: number): Promise<void>;
}
