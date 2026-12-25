import {
  type CreateClientRequest,
  clientDetailResponseSchema,
  clientFilterOptionsResponseSchema,
  clientFormOptionsResponseSchema,
  clientPageSchema,
  clientStagesResponseSchema,
  clientVersionResponseSchema,
  createClientResponseSchema,
  type MoveClientStage,
  type UpdateClient,
  updateClientResponseSchema,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSearch, apiSend } from "@/lib/api-client";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const CLIENTS = ["clients"];
const LIST = [...CLIENTS, "list"];
const DETAIL = [...CLIENTS, "detail"];
const STAGES = [...CLIENTS, "stages"];
const FILTER_OPTIONS = [...CLIENTS, "filter-options"];

/** `search` sama bentuknya dengan `clientSearchSchema`, sebagai teks seperti di alamat. */
export function useClients(search: Record<string, string>) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...LIST, authorization, search],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (actorHeaders) =>
        apiSearch("/clients/search", search, clientPageSchema, { headers: actorHeaders(), signal }),
      ),
    // Halaman sebelumnya tetap tampil selagi memuat, kecuali milik akun atau izin lain.
    placeholderData: (previous, last) =>
      last?.queryKey[LIST.length] === authorization ? previous : undefined,
    enabled: authorization !== null,
  });
}

/** Memuat nama Tim Pusat, jadi diperlakukan sebagai data pribadi. */
export function useClientFilterOptions() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    // Membacanya menelusuri semua klien untuk mencari PIC, jadi tidak diulang tanpa perlu.
    staleTime: 5 * 60_000,
    queryKey: [...FILTER_OPTIONS, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet("/clients/filter-options", clientFilterOptionsResponseSchema, { signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useClient(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...DETAIL, authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet(`/clients/${encodeURIComponent(id)}`, clientDetailResponseSchema, { signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Riwayat tahap, dan tujuan yang boleh bagi pengguna ini. */
export function useClientStages(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...STAGES, authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet(`/clients/${encodeURIComponent(id)}/stages`, clientStagesResponseSchema, { signal }),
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

export type ClientChange =
  | { kind: "update"; input: UpdateClient }
  | { kind: "stage"; input: MoveClientStage }
  | { kind: "archive" | "restore"; version: number };

/** Mengubah, memindahkan, mengarsipkan, atau memulihkan satu klien. Hasilnya hanya ada saat mengubah. */
export function useChangeClient(id: string) {
  const client = useQueryClient();
  const path = `/clients/${encodeURIComponent(id)}`;
  return useGuardedWrite({
    send: async (change: ClientChange, headers) => {
      if (change.kind === "update")
        return (await apiSend("PATCH", path, change.input, updateClientResponseSchema, headers))
          .data;
      const body = change.kind === "stage" ? change.input : { version: change.version };
      await apiSend("POST", `${path}/${change.kind}`, body, clientVersionResponseSchema, headers);
      return null;
    },
    // Rincian ditunggu, supaya tindakan berikutnya sudah memakai versi terbaru.
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: DETAIL }),
        client.invalidateQueries({ queryKey: STAGES }),
      ]),
    onSettled: (error) => {
      void client.invalidateQueries({ queryKey: LIST });
      void client.invalidateQueries({ queryKey: FILTER_OPTIONS });
      if (!error) return;
      void client.invalidateQueries({ queryKey: DETAIL });
      void client.invalidateQueries({ queryKey: STAGES });
    },
  });
}

export function useAddClient() {
  const client = useQueryClient();
  return useGuardedWrite({
    // Juga sesudah gagal: jawabannya bisa hilang di jalan padahal kliennya tersimpan.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: LIST });
      void client.invalidateQueries({ queryKey: FILTER_OPTIONS });
    },
    send: (input: CreateClientRequest, headers) =>
      apiSend("POST", "/clients", input, createClientResponseSchema, headers),
  });
}
