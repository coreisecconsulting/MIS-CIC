import { sessionPageSchema } from "@cic/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet } from "@/lib/api-client";
import { useMe } from "@/session/session";

export function useDevices(page: number) {
  const client = useQueryClient();
  const me = useMe();
  const key = ["devices", me.data?.id];
  const sessions = useQuery({
    queryKey: [...key, page],
    queryFn: ({ signal }) =>
      apiGet(`/me/sessions?page=${page}&pageSize=10`, sessionPageSchema, { signal }),
    staleTime: 0,
    gcTime: 0,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => apiDelete(`/me/sessions/${id}`),
    retry: false,
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
  return { sessions, revoke };
}
