import {
  type CreateUser,
  roleListSchema,
  type UpdateUser,
  userPageSchema,
  userResponseSchema,
} from "@cic/contracts";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";
import { useGuardedWrite } from "@/session/private-data";

const USERS = ["users"];

export function useUsers(query: string) {
  return useQuery({
    queryKey: [...USERS, query],
    queryFn: ({ signal }) => apiGet(`/admin/users?${query}`, userPageSchema, { signal }),
    placeholderData: keepPreviousData,
    // Berisi nama dan email: dibuang saat pengguna atau izinnya berganti.
    meta: { sensitive: true },
  });
}

export function useRoles() {
  return useQuery({
    queryKey: ["roles"],
    queryFn: ({ signal }) => apiGet("/admin/roles", roleListSchema, { signal }),
    select: (response) => response.data,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Tanpa `id` berarti membuat pengguna baru. */
export function useSaveUser(id: string | null) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: USERS });
  return useGuardedWrite({
    send: (input: CreateUser | UpdateUser, headers) =>
      id
        ? apiSend("PATCH", `/admin/users/${id}`, input, userResponseSchema, headers)
        : apiSend("POST", "/admin/users", input, userResponseSchema, headers),
    onSuccess: refresh,
    onSettled: (error) => {
      if (error) void refresh();
    },
  });
}
