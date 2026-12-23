import {
  type CreateConsultant,
  cityListResponseSchema,
  consultantDetailResponseSchema,
  consultantFormOptionsResponseSchema,
  createdConsultantResponseSchema,
  type LinkConsultant,
  linkableUserListSchema,
  provinceListResponseSchema,
} from "@cic/contracts";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";

const CONSULTANTS = ["consultants"];
const LINKABLE = [...CONSULTANTS, "linkable-users"];

export function useConsultant(id: string) {
  return useQuery({
    queryKey: [...CONSULTANTS, "detail", id],
    queryFn: ({ signal }) =>
      apiGet(`/consultants/${encodeURIComponent(id)}`, consultantDetailResponseSchema, { signal }),
    select: (response) => response.data,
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
  return useQuery({
    queryKey: [...LINKABLE, q],
    queryFn: ({ signal }) =>
      apiGet(`/consultants/linkable-users?${new URLSearchParams({ q })}`, linkableUserListSchema, {
        signal,
      }),
    select: (response) => response.data,
    placeholderData: keepPreviousData,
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
  return useMutation({
    mutationFn: (input: CreateConsultant | LinkConsultant) =>
      apiSend(
        "POST",
        "userId" in input ? "/consultants/link" : "/consultants",
        input,
        createdConsultantResponseSchema,
      ),
    // Juga saat gagal, supaya versi akun terbaru langsung terlihat.
    onSettled: () => client.invalidateQueries({ queryKey: LINKABLE }),
  });
}
