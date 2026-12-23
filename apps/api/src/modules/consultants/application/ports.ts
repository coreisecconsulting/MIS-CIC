import type { ConsultantListQuery, ConsultantSummary, Page } from "@cic/contracts";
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
}
