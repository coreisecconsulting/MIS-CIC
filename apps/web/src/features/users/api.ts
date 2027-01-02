import {
  type CreateUser,
  roleListSchema,
  type UpdateUser,
  type UserImportRow,
  userDetailResponseSchema,
  userImportResponseSchema,
  userPageSchema,
  userResponseSchema,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";
import { type ImportChunk, sendChunkWith } from "@/lib/import/import-chunk";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const USERS = ["users"];

export function useUsers(query: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    // Berisi nama dan email: dibuang saat pengguna atau izinnya berganti.
    ...PRIVATE_DATA,
    staleTime: 30_000,
    queryKey: [...USERS, authorization, query],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet(`/admin/users?${query}`, userPageSchema, { headers, signal }),
      ),
    // Halaman sebelumnya tetap tampil selagi memuat, kecuali milik akun atau izin lain.
    placeholderData: (previous, last) =>
      last?.queryKey[USERS.length] === authorization ? previous : undefined,
    enabled: authorization !== null,
  });
}

export function useUser(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...USERS, authorization, "detail", id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet(`/admin/users/${encodeURIComponent(id)}`, userDetailResponseSchema, {
          headers,
          signal,
        }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useRoles() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    meta: PRIVATE_DATA.meta,
    queryKey: ["roles", authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) => apiGet("/admin/roles", roleListSchema, { headers, signal })),
    select: (response) => response.data,
    staleTime: Number.POSITIVE_INFINITY,
    enabled: authorization !== null,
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

export function useImportUsers() {
  const client = useQueryClient();
  const { mutateAsync, isCurrent } = useGuardedWrite({
    send: async ({ dryRun, take }: ImportChunk<UserImportRow>, headers) => {
      try {
        const { data } = await apiSend(
          "POST",
          "/admin/users/import",
          { dryRun, rows: take() },
          userImportResponseSchema,
          headers,
        );
        return data;
      } finally {
        // Juga sesudah gagal: jawabannya bisa hilang di jalan padahal datanya tersimpan.
        if (!dryRun) {
          void client.invalidateQueries({ queryKey: USERS });
        }
      }
    },
  });
  return { isCurrent, send: sendChunkWith(mutateAsync) };
}
