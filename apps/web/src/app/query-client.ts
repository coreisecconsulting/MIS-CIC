import type { MeResponse } from "@cic/contracts";
import { type Query, QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";

/** Hanya gangguan jaringan dan server yang dicoba ulang; 4xx tidak akan berubah bila diulang. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const temporary = error instanceof ApiError && (error.status === 0 || error.status >= 500);
  return temporary && failureCount < 2;
}

/** Siapa yang masuk dan izinnya, dari hasil `/me` terakhir. Null bila belum diketahui. */
function authorizationOf({ state }: Query): string | null {
  if (state.error instanceof ApiError && state.error.status === 401) return "signed-out";
  const me = (state.data as MeResponse | undefined)?.data;
  return me ? JSON.stringify([me.id, Object.entries(me.scopes).sort()]) : null;
}

/**
 * Membuang data pribadi (`meta: { sensitive: true }`) begitu `/me` menunjukkan pengguna atau izin
 * yang berbeda, atau sesi berakhir. Permintaan yang masih berjalan ikut dibatalkan, jadi
 * jawabannya tidak bisa masuk kembali ke cache.
 */
function dropSensitiveOnAuthorizationChange(client: QueryClient): void {
  let known: string | null = null;
  client.getQueryCache().subscribe(({ type, query }) => {
    if (type !== "updated" || query.queryKey[0] !== "me") return;
    const current = authorizationOf(query);
    if (current === null || current === known) return;
    if (known !== null)
      client.removeQueries({ predicate: (cached) => cached.meta?.sensitive === true });
    known = current;
  });
}

export function createQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: shouldRetry } },
  });
  dropSensitiveOnAuthorizationChange(client);
  return client;
}
