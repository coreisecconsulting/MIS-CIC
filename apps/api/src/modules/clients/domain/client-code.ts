/** Nomor dialokasikan oleh number_sequences dalam transaksi penyimpanan. */
export function clientCode(sequence: number): `CIC-C-${string}` {
  if (!Number.isSafeInteger(sequence) || sequence < 1)
    throw new RangeError("Nomor klien harus berupa bilangan bulat positif.");
  return `CIC-C-${String(sequence).padStart(4, "0")}`;
}
