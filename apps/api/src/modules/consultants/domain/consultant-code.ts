/** Nomor dialokasikan oleh number_sequences dalam transaksi penyimpanan. */
export function consultantCode(sequence: number): `CIC-K-${string}` {
  if (!Number.isSafeInteger(sequence) || sequence < 1)
    throw new RangeError("Nomor konsultan harus berupa bilangan bulat positif.");
  return `CIC-K-${String(sequence).padStart(4, "0")}`;
}
