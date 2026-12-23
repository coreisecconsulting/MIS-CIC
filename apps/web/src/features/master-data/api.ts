import {
  type CreateOption,
  type MoveOption,
  optionPageSchema,
  optionResponseSchema,
  type UpdateOption,
} from "@cic/contracts";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";

const OPTIONS = ["options"];

export function useOptions(query: string) {
  return useQuery({
    queryKey: [...OPTIONS, query],
    queryFn: ({ signal }) => apiGet(`/admin/options?${query}`, optionPageSchema, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useCreateOption() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOption) =>
      apiSend("POST", "/admin/options", input, optionResponseSchema),
    onSettled: () => client.invalidateQueries({ queryKey: OPTIONS }),
  });
}

export function useUpdateOption() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateOption & { id: string }) =>
      apiSend("PATCH", `/admin/options/${id}`, input, optionResponseSchema),
    // Juga saat gagal, supaya versi terbaru langsung terlihat.
    onSettled: () => client.invalidateQueries({ queryKey: OPTIONS }),
  });
}

export function useMoveOption() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: MoveOption & { id: string }) =>
      apiSend("POST", `/admin/options/${id}/move`, input, optionResponseSchema),
    onSettled: () => client.invalidateQueries({ queryKey: OPTIONS }),
  });
}
