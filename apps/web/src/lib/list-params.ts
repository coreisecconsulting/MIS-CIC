import { PAGE_SIZES } from "@cic/contracts";
import { useSearchParams } from "react-router";

/** Bawaan yang sama dengan `listQuerySchema` di API. */
const common = { page: "1", pageSize: "25", q: "" };
type Common = typeof common;

/**
 * Menyimpan pencarian, filter, halaman, dan jumlah baris per halaman di alamat URL, sehingga
 * tampilan bisa dibagikan dan tidak hilang saat dimuat ulang. Nilai yang sama dengan bawaan tidak
 * ditulis ke URL.
 */
export function useListParams<Filters extends Record<string, string>>(defaults: Filters) {
  const [search, setSearch] = useSearchParams();
  const all: Record<string, string> = { ...common, ...defaults };
  const params: Record<string, string> = {};
  for (const key of Object.keys(all)) params[key] = search.get(key) ?? all[key] ?? "";
  // Ukuran yang tidak dikenal API (misalnya dari URL yang diketik tangan) kembali ke bawaan.
  if (!PAGE_SIZES.some((size) => String(size) === params.pageSize))
    params.pageSize = common.pageSize;

  function update(changes: Partial<Filters & Common>) {
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        // Filter baru dan ukuran halaman baru selalu dimulai dari halaman pertama.
        if (!("page" in changes)) next.delete("page");
        for (const [key, value] of Object.entries(changes)) {
          if (value && value !== all[key]) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  return {
    params: params as Filters & Common,
    /** Siap ditempel ke alamat API. */
    query: new URLSearchParams(params).toString(),
    update,
  };
}
