import {
  type CreateUser,
  roleListSchema,
  type UpdateUser,
  userPageSchema,
  userResponseSchema,
} from "@cic/contracts";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "../../lib/api-client";

const USERS = ["users"];

export function useUsers(query: string) {
  return useQuery({
    queryKey: [...USERS, query],
    queryFn: ({ signal }) => apiGet(`/admin/users?${query}`, userPageSchema, { signal }),
    placeholderData: keepPreviousData,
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
  return useMutation({
    mutationFn: (input: CreateUser | UpdateUser) =>
      id
        ? apiSend("PATCH", `/admin/users/${id}`, input, userResponseSchema)
        : apiSend("POST", "/admin/users", input, userResponseSchema),
    onSettled: () => client.invalidateQueries({ queryKey: USERS }),
  });
}
