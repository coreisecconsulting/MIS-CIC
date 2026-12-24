import { sessionPageSchema } from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet } from "@/lib/api-client";
import { PRIVATE_DATA, useGuardedWrite } from "@/session/private-data";
import { useMe } from "@/session/session";

export function useDevices(page: number) {
  const client = useQueryClient();
  const me = useMe();
  const key = ["devices", me.data?.id];
  const sessions = useQuery({
    ...PRIVATE_DATA,
    queryKey: [...key, page],
    queryFn: ({ signal }) =>
      apiGet(`/me/sessions?page=${page}&pageSize=10`, sessionPageSchema, { signal }),
  });
  const revoke = useGuardedWrite({
    send: (id: string, headers) => apiDelete(`/me/sessions/${id}`, headers),
    onSettled: () => void client.invalidateQueries({ queryKey: key }),
  });
  return { sessions, revoke };
}
