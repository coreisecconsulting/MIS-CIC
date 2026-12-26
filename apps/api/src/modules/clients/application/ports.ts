import type {
  ClientDetail,
  ClientFilterOptions,
  ClientFormOptions,
  ClientPage,
  ClientSearch,
  ClientStages,
  CrmBoard,
  CrmBoardQuery,
  CrmColumnQuery,
  CrmSettings,
  OptionSet,
  OrderCrmColumns,
  SimilarClient,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import type { ClientChanges, ClientField } from "../domain/changes";
import type { Client, StageEntry } from "../domain/client";
import type { FieldGroup } from "../domain/fields";
import type { ClientReferences, ReferenceDetails } from "../domain/selection";
import type { StageKey } from "../domain/stages";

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

export type ClientStageState = {
  version: number;
  stage: StageKey;
  archivedAt: number | null;
  hasAgreement: boolean;
};
export type StageHistory = {
  state: ClientStageState;
  history: ClientStages["history"];
  /** Nama sekarang untuk setiap kunci tahap. */
  labels: ReadonlyMap<string, string>;
};

export interface ClientStageStore {
  findState(clientId: string): Promise<ClientStageState | null>;
  /** Tanpa `withReason`, alasannya tidak dibaca dan tidak ada di hasilnya. */
  findHistory(clientId: string, scope: { withReason: boolean }): Promise<StageHistory | null>;
  /** Gagal dengan StaleVersionError bila versi atau tahapnya sudah berubah. */
  move(
    change: { entry: StageEntry & { from: StageKey }; version: number },
    actor: Actor,
  ): Promise<void>;
}

export type BoardCard = {
  id: string;
  code: string;
  businessName: string;
  version: number;
  createdAt: number;
  pic: string | null;
};
export type BoardColumns = {
  columns: { key: string; label: string }[];
  /** Semua tahap. `cards` sebatas batas kolomnya untuk setiap tahap, terbaru lebih dulu. */
  stages: {
    key: StageKey;
    label: string;
    columnKey: string | null;
    total: number;
    cards: BoardCard[];
  }[];
  /** Yang diminta lewat `keep` dan tidak terarsip, dengan tahapnya sekarang. */
  kept: (BoardCard & { stage: StageKey })[];
};
export type BoardData = BoardColumns & { figures: CrmBoard["figures"] };

export interface CrmBoardReader {
  /** Klien yang tidak terarsip. `newSince` adalah awal hitungan klien baru. */
  load(newSince: number, view: CrmBoardQuery): Promise<BoardData>;
  /** Hanya kolom ini. `columns` kosong bila kolomnya tidak ada. */
  loadColumn(key: string, view: CrmColumnQuery): Promise<BoardColumns>;
}

export type StageChange = {
  key: StageKey;
  version: number;
  label: string;
  columnKey: string | null;
  /** Yang benar-benar berubah, untuk Riwayat Aktivitas. */
  changed: ("label" | "columnKey")[];
};

/** Semua penulisannya gagal dengan StaleVersionError bila datanya sudah berubah. */
export interface CrmSettingsStore {
  load(): Promise<CrmSettings>;
  updateStage(change: StageChange, actor: Actor, at: number): Promise<void>;
  updateColumn(
    change: { key: string; version: number; label: string },
    actor: Actor,
    at: number,
  ): Promise<void>;
  orderColumns(columns: OrderCrmColumns["columns"], actor: Actor, at: number): Promise<void>;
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
