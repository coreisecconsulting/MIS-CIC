import type {
  LoginOptions,
  MemberDoorFailure,
  Page,
  Realm,
  Role,
  SessionQuery,
  User,
  UserDetail,
  UserListQuery,
} from "@cic/contracts";
import type { Actor, SessionActor } from "../../../kernel/actor";

export type GoogleProfile = {
  sub: string;
  /** Sudah `email_verified`, tetapi belum tentu dijamin Google. Lihat `isGoogleAuthoritative`. */
  email: string;
  /** Domain Google Workspace, atau null untuk akun pribadi. */
  hostedDomain: string | null;
  name?: string;
};

/** Yang dicatat di audit. Alasan yang hanya ada di sini tidak pernah dikirim ke browser. */
export type LoginDenial = MemberDoorFailure | "email-tidak-dijamin" | "identitas-bertabrakan";

/** Yang sudah dibuktikan Google. Emailnya sudah dinormalkan. */
export type GoogleIdentity = { sub: string; emailNormalized: string };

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
  realm: Realm;
  status: "active" | "disabled";
  googleSub: string | null;
};

export type NewSession = {
  userAgent: string | null;
  idHash: string;
  userId: string;
  realm: Realm;
  now: number;
  expiresAt: number;
};

export type StoredSession = { actor: SessionActor; lastSeenAt: number; expiresAt: number };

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
    realm: Realm,
  ): Promise<Page<DeviceRow>>;
  findActive(userId: string, locator: string, at: number, realm: Realm): Promise<SessionKey | null>;
  revokeOther(
    userId: string,
    currentHash: string,
    targetHash: string,
    at: number,
    realm: Realm,
  ): Promise<void>;
  /** Keduanya dibaca bersamaan dan tidak digabung: bila orangnya berbeda, itu tabrakan identitas. */
  findAccounts(
    identity: GoogleIdentity,
  ): Promise<{ bySub: LoginAccount | null; byEmail: LoginAccount | null }>;
  /**
   * Membuat sesi, menautkan akun Google, dan mencatat login sebagai satu kesatuan. Melempar
   * `StaleVersionError` tanpa menyimpan apa pun bila, sejak dibaca, akunnya dinonaktifkan atau
   * tertaut ke akun Google lain, atau ID Google maupun emailnya kini milik akun lain. Null hanya
   * untuk login lokal.
   */
  start(session: NewSession, identity: GoogleIdentity | null): Promise<void>;
  /** Satu catatan untuk setiap akun yang terlibat, atau satu tanpa akun bila tidak ada. */
  recordDenied(reason: LoginDenial, userIds: string[], at: number): Promise<void>;
  /** Null bila sesi tidak ada, sudah dicabut, atau akunnya nonaktif. */
  find(idHash: string): Promise<StoredSession | null>;
  touch(idHash: string, at: number): Promise<void>;
  revoke(idHash: string, at: number): Promise<void>;
  /** Mengakhiri semua sesi pengguna, termasuk yang dipakai meminta, beserta catatannya. */
  revokeAll(userId: string, at: number): Promise<void>;
  listLocalUsers(realm: Realm): Promise<LoginOptions["localUsers"]>;
}

export type UserDraft = Omit<User, "roles" | "lastLoginAt"> & {
  emailNormalized: string;
  roleIds: string[];
};

export interface UserRepository {
  list(query: UserListQuery): Promise<Page<User>>;
  findById(id: string): Promise<User | null>;
  findDetail(id: string): Promise<UserDetail | null>;
  listRoles(): Promise<Role[]>;
  /** Gagal dengan ValidationError bila emailnya sudah dipakai. */
  insert(user: UserDraft, actor: Actor, at: number): Promise<void>;
  /** `expectedVersion` lama menghasilkan StaleVersionError. Akun nonaktif kehilangan semua sesinya. */
  update(user: UserDraft, expectedVersion: number, actor: Actor, at: number): Promise<void>;
}
