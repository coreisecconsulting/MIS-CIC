import type {
  ClientDetail,
  ClientFilterOptions,
  ClientFormOptions,
  ClientPage,
  ClientSearch,
  OptionSet,
  SimilarClient,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import type { ClientChanges, ClientField } from "../domain/changes";
import type { Client, StageEntry } from "../domain/client";
import type { FieldGroup } from "../domain/fields";
import type { ClientReferences, ReferenceDetails } from "../domain/selection";

export type SavedClient = { id: string; code: string };

/** Klien baru sebelum bernomor. Kodenya dialokasikan di dalam penyimpanan. */
export type NewClient = { client: Omit<Client, "code">; entry: StageEntry };

export interface ClientWriter {
  loadReferences(details: ReferenceDetails): Promise<ClientReferences>;
  /** Hasil permintaan yang sama sebelumnya, atau null. */
  findByFirstEntry(entryId: string): Promise<SavedClient | null>;
  /** Klien selain `exceptId` dengan nomor WA yang sama, paling banyak 5, termasuk yang terarsip. */
  findSamePhone(phoneE164: string, exceptId?: string): Promise<SimilarClient[]>;
  /**
   * Nomor, klien, riwayat pertama, dan audit dalam satu batch. Gagal dengan StaleVersionError bila
   * salah satu rujukannya tidak lagi sah, dan ConflictError bila permintaannya sudah pernah disimpan.
   */
  create(input: NewClient, fields: readonly string[], actor: Actor): Promise<SavedClient>;
}

export type EditableClient = {
  version: number;
  archivedAt: number | null;
  /** Hanya kolom yang diminta. */
  values: ClientChanges;
};

/** Semua penulisannya gagal dengan StaleVersionError bila versi atau rujukannya sudah berubah. */
export interface ClientEditor {
  findForEdit(id: string, fields: readonly ClientField[]): Promise<EditableClient | null>;
  /** Hanya menulis kolom di `changes`, beserta auditnya. */
  update(
    change: { id: string; version: number; changes: ClientChanges },
    actor: Actor,
    at: number,
  ): Promise<void>;
  setArchived(
    change: { id: string; version: number; archived: boolean },
    actor: Actor,
    at: number,
  ): Promise<void>;
}

export interface ClientListReader {
  /** Tanpa `seesOwner`, nama pemilik tidak dibaca dan pencarian tidak menyentuh kontak. */
  search(search: ClientSearch, scope: { seesOwner: boolean }): Promise<ClientPage>;
  listFilterOptions(): Promise<ClientFilterOptions>;
}

export interface ClientReader {
  /** Hanya kolom dari `groups` yang dibaca; kelompok lain tidak ada di hasilnya. */
  findDetail(id: string, groups: readonly FieldGroup[]): Promise<ClientDetail | null>;
  listFormOptions(sets: readonly OptionSet[]): Promise<ClientFormOptions>;
}
