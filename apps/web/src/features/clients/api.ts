import {
  type CreateClientRequest,
  clientDetailResponseSchema,
  clientFormOptionsResponseSchema,
  createClientResponseSchema,
} from "@cic/contracts";
import { useQuery } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const CLIENTS = ["clients"];

export function useClient(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...CLIENTS, "detail", authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet(`/clients/${encodeURIComponent(id)}`, clientDetailResponseSchema, { signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Isinya mengikuti hak pengguna dan memuat nama Tim Pusat, jadi diperlakukan sebagai data pribadi. */
export function useClientFormOptions() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...CLIENTS, "form-options", authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet("/clients/form-options", clientFormOptionsResponseSchema, { signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useAddClient() {
  return useGuardedWrite({
    send: (input: CreateClientRequest, headers) =>
      apiSend("POST", "/clients", input, createClientResponseSchema, headers),
  });
}
