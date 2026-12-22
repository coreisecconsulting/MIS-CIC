import { healthResponseSchema } from "@cic/contracts";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "../../lib/api-client";

export function useSystemHealth() {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: ({ signal }) =>
      apiGet("/health", healthResponseSchema, { signal, acceptStatus: [503] }),
    select: (response) => response.data,
  });
}
