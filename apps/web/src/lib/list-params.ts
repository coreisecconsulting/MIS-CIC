import { useSearchParams } from "react-router";

/**
 * Menyimpan pencarian, filter, dan halaman di alamat URL, sehingga tampilan bisa dibagikan dan
 * tidak hilang saat dimuat ulang. Nilai yang sama dengan bawaan tidak ditulis ke URL.
 */
export function useListParams<Filters extends Record<string, string>>(defaults: Filters) {
  const [search, setSearch] = useSearchParams();
  const params: Record<string, string> = { page: "1", q: "", ...defaults };
  for (const key of Object.keys(params)) params[key] = search.get(key) ?? params[key] ?? "";

  function update(changes: Partial<Filters & { page: string; q: string }>) {
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        // Filter baru selalu dimulai dari halaman pertama.
        if (!("page" in changes)) next.delete("page");
        for (const [key, value] of Object.entries(changes)) {
          if (value && value !== defaults[key]) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  return {
    params: params as Filters & { page: string; q: string },
    /** Siap ditempel ke alamat API. */
    query: new URLSearchParams(params).toString(),
    update,
  };
}
