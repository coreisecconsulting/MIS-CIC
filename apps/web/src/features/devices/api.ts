import { sessionPageSchema } from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet } from "@/lib/api-client";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const DEVICES = ["devices"];

export function useDevices(page: number) {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  const sessions = useQuery({
    ...PRIVATE_DATA,
    queryKey: [...DEVICES, authorization, page],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet(`/me/sessions?page=${page}&pageSize=10`, sessionPageSchema, { headers, signal }),
      ),
    enabled: authorization !== null,
  });
  const revoke = useGuardedWrite({
    send: (id: string, headers) => apiDelete(`/me/sessions/${id}`, headers),
    onSettled: () => void client.invalidateQueries({ queryKey: DEVICES }),
  });
  return { sessions, revoke };
}
