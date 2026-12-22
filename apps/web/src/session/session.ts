import { meResponseSchema, type Permission } from "@cic/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, authPost } from "../lib/api-client";

const ME = ["me"];

/** Pengguna yang sedang login. Error 401 berarti belum login. */
export function useMe() {
  return useQuery({
    queryKey: ME,
    queryFn: ({ signal }) => apiGet("/me", meResponseSchema, { signal }),
    select: (response) => response.data,
    staleTime: 60_000,
  });
}

/**
 * Hanya untuk menyembunyikan menu dan tombol. Pengaman sebenarnya adalah `requires()` di API.
 */
export function useCan(): (permission: Permission) => boolean {
  const { data } = useMe();
  return (permission) => data?.permissions.includes(permission) ?? false;
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => authPost("/logout"),
    // Data pengguna sebelumnya tidak boleh tertinggal di layar atau di memori.
    onSuccess: () => {
      client.clear();
      window.location.assign("/app/masuk");
    },
  });
}
