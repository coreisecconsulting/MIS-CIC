import type {
  ConsultantDetail,
  ConsultantFilterOption,
  ConsultantFormOption,
  ConsultantListQuery,
  ConsultantSummary,
  LinkableUser,
  OwnConsultant,
  Page,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import type { EditableField } from "../domain/changes";
import type { AccountCandidate, Consultant } from "../domain/consultant";
import type { ConsultantReferences, ConsultantSelection } from "../domain/selection";

/** Baca untuk penulisan oleh pengelola. Mutasi hanya melalui transaksi milik modul. */
export interface ConsultantRepository {
  findAccountCandidate(userId: string): Promise<AccountCandidate | null>;
  findById(id: string): Promise<Consultant | null>;
  findByUserId(userId: string): Promise<Consultant | null>;
  /** Termasuk pilihan lama nonaktif untuk validasi saat penyuntingan. */
  loadReferences(selection: ConsultantSelection): Promise<ConsultantReferences>;
}

/** Daftar selalu tanpa kontak. Hak pencarian kontak ditentukan oleh use case, di luar input HTTP. */
export interface ConsultantListReader {
  list(
    query: ConsultantListQuery,
    scope: { searchContacts: boolean },
  ): Promise<Page<ConsultantSummary>>;
  listFilterOptions(): Promise<ConsultantFilterOption[]>;
}

/** Baca untuk layar. Hak atas kolom pribadi diputuskan use case; tanpa hak, kolomnya tidak dibaca. */
export interface ConsultantScreenReader {
  findDetail(id: string, access: { includePrivate: boolean }): Promise<ConsultantDetail | null>;
  /** Profil milik akun ini, dengan kontaknya tetapi tanpa kolom khusus pengelola. */
  findOwn(userId: string): Promise<OwnConsultant | null>;
  /** Akun internal tanpa profil, paling banyak 20 baris. */
  listLinkableUsers(q: string, access: { includeEmail: boolean }): Promise<LinkableUser[]>;
  listFormOptions(): Promise<ConsultantFormOption[]>;
}

/** Data profil yang disimpan; kode, akun, dan waktu diisi saat penyimpanan. */
export type ConsultantDraft = Omit<
  Consultant,
  | "code"
  | "userId"
  | "availabilityConfirmedAt"
  | "availabilityPromptedAt"
  | "archivedAt"
  | "createdAt"
  | "updatedAt"
  | "version"
>;

/** Akun baru yang nonaktif, atau akun internal lama yang dipilih eksplisit. Tidak pernah dari email. */
export type AccountChoice =
  | {
      kind: "new";
      account: { id: string; name: string; email: string; phoneE164: string | null };
    }
  | { kind: "existing"; userId: string; userVersion: number };

export type ConsultantUpdate = {
  current: Consultant;
  next: Consultant;
  /** Kolom profil yang berubah, untuk audit. */
  fields: readonly EditableField[];
  /** Disimpan di akun lewat identity. */
  contact: { name?: string; phoneE164?: string };
};

/** Setiap metode atomik, dan gagal dengan StaleVersionError bila profilnya sudah berubah. */
export interface ConsultantEditor {
  update(update: ConsultantUpdate, actor: Actor, at: number): Promise<void>;
  setArchived(
    target: { id: string; version: number; archived: boolean },
    actor: Actor,
    at: number,
  ): Promise<void>;
}

export interface ConsultantWriter {
  /**
   * Akun (baru atau tautan), peran Konsultan, nomor kode, profil, pilihan, wilayah tugas, dan
   * audit dalam satu batch: semuanya tersimpan atau tidak ada yang tersimpan. Gagal dengan
   * StaleVersionError bila akun tautan atau salah satu pilihan berubah sejak diperiksa.
   */
  create(
    draft: ConsultantDraft,
    choice: AccountChoice,
    actor: Actor,
    at: number,
  ): Promise<{ code: string; userId: string }>;
}
