import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../lib/api-client";

/** Hanya gangguan jaringan dan server yang dicoba ulang; 4xx tidak akan berubah bila diulang. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  const temporary = error instanceof ApiError && (error.status === 0 || error.status >= 500);
  return temporary && failureCount < 2;
}

export const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: shouldRetry } } });
