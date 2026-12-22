export interface DatabaseProbe {
  /** Gagal (reject) bila database tidak bisa dibaca. */
  ping(): Promise<void>;
}
