/** Menyimpan semua perintah tulis yang terkumpul sebagai satu transaksi. */
export interface UnitOfWork {
  commit(): Promise<void>;
}
