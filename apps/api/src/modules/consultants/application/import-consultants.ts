import type {
  ConsultantImportRequest,
  ConsultantImportResult,
  ConsultantImportRow,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { StaleVersionError } from "../../../kernel/app-error";
import { normalizeEmail } from "../../identity/public";
import { assertManagesAll, assertWritesPrivate } from "./access";
import { checkImportRow, type ImportReferences } from "./import-check";
import type { AccountChoice, ConsultantDraft } from "./ports";

export type ImportEntry = {
  draft: ConsultantDraft;
  account: Extract<AccountChoice, { kind: "new" }>["account"];
};

export interface ConsultantImportStore {
  /** Semua yang dibutuhkan untuk memeriksa satu potongan, dalam satu batch. */
  loadImportReferences(rows: readonly ConsultantImportRow[]): Promise<ImportReferences>;
  /**
   * Akun nonaktif, peran, kode, profil, dan audit untuk semua baris dalam satu batch: semuanya
   * tersimpan atau tidak ada. Gagal dengan StaleVersionError bila datanya berubah sejak diperiksa.
   */
  createMany(entries: readonly ImportEntry[], actor: Actor, at: number): Promise<string[]>;
}

type Dependencies = { store: ConsultantImportStore; newId: () => string; now: () => number };

/** Satu potongan impor. Pemeriksaan browser tidak dipercaya; semuanya diperiksa ulang di sini. */
export function createImportConsultants({ store, newId, now }: Dependencies) {
  const check = async (rows: readonly ConsultantImportRow[]) => {
    const references = await store.loadImportReferences(rows);
    const earlier = new Set<string>();
    return rows.map((row) => checkImportRow(row, normalizeEmail(row.email), references, earlier));
  };

  return async (
    actor: Actor,
    { dryRun, rows }: ConsultantImportRequest,
  ): Promise<ConsultantImportResult[]> => {
    assertManagesAll(actor);
    assertWritesPrivate(actor);
    const checked = await check(rows);
    const results = checked.map(({ result }) => result);
    // Satu baris yang gagal menahan seluruh potongan; baris lain tetap berstatus "ready".
    if (dryRun || results.some(({ status }) => status === "failed")) return results;

    const entries = checked.flatMap(({ draft }, index): ImportEntry[] => {
      const row = rows[index];
      if (!draft || !row) return [];
      const { name, email, phoneE164 } = row;
      return [
        { draft: { ...draft, id: newId() }, account: { id: newId(), name, email, phoneE164 } },
      ];
    });
    if (entries.length === 0) return results;

    let codes: string[];
    try {
      codes = await store.createMany(entries, actor, now());
    } catch (error) {
      if (!(error instanceof StaleVersionError)) throw error;
      // Orang lain menyimpan bersamaan. Pemeriksaan ulang menunjukkan baris mana yang bentrok.
      const again = (await check(rows)).map(({ result }) => result);
      if (again.some(({ status }) => status !== "ready")) return again;
      throw error;
    }
    let next = 0;
    return results.map((result) =>
      result.status === "ready"
        ? { status: "imported", code: codes[next++] ?? null, issues: [] }
        : result,
    );
  };
}
