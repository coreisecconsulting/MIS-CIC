import {
  type ConsultantImportRow,
  type CreateConsultant,
  cityListResponseSchema,
  consultantDetailResponseSchema,
  consultantFilterOptionsResponseSchema,
  consultantFormOptionsResponseSchema,
  consultantImportResponseSchema,
  consultantPageSchema,
  consultantVersionResponseSchema,
  createdConsultantResponseSchema,
  type LinkConsultant,
  linkableUserListSchema,
  provinceListResponseSchema,
  type UpdateConsultant,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";
import {
  isAccessError,
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

export const CONSULTANTS = ["consultants"];
const LIST = [...CONSULTANTS, "list"];
const DETAIL = [...CONSULTANTS, "detail"];
const LINKABLE = [...CONSULTANTS, "linkable-users"];

/** `query` berisi parameter yang sama dengan alamat halaman. */
export function useConsultants(query: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    // Isinya tanpa kontak, jadi tidak perlu diminta ulang setiap jendela difokus.
    staleTime: 30_000,
    queryKey: [...LIST, authorization, query],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () => apiGet(`/consultants?${query}`, consultantPageSchema, { signal })),
    placeholderData: (previous, last) =>
      last?.queryKey[LIST.length] === authorization ? previous : undefined,
    enabled: authorization !== null,
  });
}

export function useFilterOptions() {
  return useQuery({
    queryKey: [...CONSULTANTS, "filter-options"],
    queryFn: ({ signal }) =>
      apiGet("/consultants/filter-options", consultantFilterOptionsResponseSchema, { signal }),
    select: (response) => response.data,
    staleTime: 5 * 60_000,
  });
}

export function useConsultant(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...DETAIL, authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet(`/consultants/${encodeURIComponent(id)}`, consultantDetailResponseSchema, {
          signal,
        }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useFormOptions() {
  return useQuery({
    queryKey: [...CONSULTANTS, "form-options"],
    queryFn: ({ signal }) =>
      apiGet("/consultants/form-options", consultantFormOptionsResponseSchema, { signal }),
    select: (response) => response.data,
  });
}

/** Akun internal yang belum punya profil. Hasilnya paling banyak 20, jadi pencarian mempersempitnya. */
export function useLinkableUsers(q: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...LINKABLE, authorization, q],
    // Tanpa placeholderData: hasil pencarian sebelumnya bisa muncul lagi setelah akses ditolak.
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () =>
        apiGet(
          `/consultants/linkable-users?${new URLSearchParams({ q })}`,
          linkableUserListSchema,
          {
            signal,
          },
        ),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Data wilayah tidak berubah selama aplikasi terbuka. */
export function useProvinces() {
  return useQuery({
    queryKey: ["provinces"],
    queryFn: ({ signal }) => apiGet("/regions/provinces", provinceListResponseSchema, { signal }),
    select: (response) => response.data,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useCities(province: string) {
  return useQuery({
    queryKey: ["cities", province],
    queryFn: ({ signal }) =>
      apiGet(`/regions/cities?province=${province}`, cityListResponseSchema, { signal }),
    select: (response) => response.data,
    staleTime: Number.POSITIVE_INFINITY,
    enabled: province !== "",
  });
}

/** Payload dengan `userId` menautkan akun yang dipilih; selain itu membuat akun baru. */
export function useAddConsultant() {
  const client = useQueryClient();
  return useGuardedWrite({
    send: (input: CreateConsultant | LinkConsultant, headers) =>
      apiSend(
        "POST",
        "userId" in input ? "/consultants/link" : "/consultants",
        input,
        createdConsultantResponseSchema,
        headers,
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: LIST }),
    // Juga saat gagal, supaya versi akun terbaru langsung terlihat. Setelah ditolak, daftar lama
    // dikosongkan dulu dan baru terisi oleh jawaban baru.
    onSettled: (error) => {
      if (isAccessError(error)) void client.resetQueries({ queryKey: LINKABLE });
      else void client.invalidateQueries({ queryKey: LINKABLE });
    },
  });
}

export type ConsultantChange =
  { kind: "update"; input: UpdateConsultant } | { kind: "archive" | "restore"; version: number };

/** Mengubah, mengarsipkan, atau memulihkan satu profil. */
export function useChangeConsultant(id: string) {
  const client = useQueryClient();
  const path = `/consultants/${encodeURIComponent(id)}`;
  return useGuardedWrite({
    send: (change: ConsultantChange, headers) =>
      change.kind === "update"
        ? apiSend("PATCH", path, change.input, consultantVersionResponseSchema, headers)
        : apiSend(
            "POST",
            `${path}/${change.kind}`,
            { version: change.version },
            consultantVersionResponseSchema,
            headers,
          ),
    // Rincian ditunggu, supaya tindakan berikutnya sudah memakai versi terbaru.
    onSuccess: () => client.invalidateQueries({ queryKey: DETAIL }),
    onSettled: (error) => {
      void client.invalidateQueries({ queryKey: LIST });
      if (error) void client.invalidateQueries({ queryKey: DETAIL });
    },
  });
}

/**
 * Satu potongan impor. Baris dibaca lewat fungsi yang langsung dikosongkan, supaya email dan WA
 * tidak tertinggal di cache mutasi setelah dialog ditutup.
 */
export function useImportConsultants() {
  const client = useQueryClient();
  const { mutateAsync, isCurrent } = useGuardedWrite({
    send: async (
      { dryRun, take }: { dryRun: boolean; take: () => ConsultantImportRow[] },
      headers,
    ) => {
      const { data } = await apiSend(
        "POST",
        "/consultants/import",
        { dryRun, rows: take() },
        consultantImportResponseSchema,
        headers,
      );
      // Tidak ditunggu: potongan berikutnya tidak bergantung pada daftar di belakang dialog.
      if (!dryRun) void client.invalidateQueries({ queryKey: LIST });
      return data;
    },
  });
  return {
    isCurrent,
    send: (dryRun: boolean, rows: ConsultantImportRow[]) => {
      let held = rows;
      const take = () => {
        const taken = held;
        held = [];
        return taken;
      };
      return mutateAsync({ dryRun, take });
    },
  };
}
