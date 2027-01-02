import {
  type CreateProgram,
  type MoveProgram,
  type Program,
  programPageSchema,
  programResponseSchema,
  type UpdateProgram,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSend } from "@/lib/api-client";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const PROGRAMS = ["programs"];

export function usePrograms() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    meta: PRIVATE_DATA.meta,
    queryKey: [...PROGRAMS, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) => apiGet("/programs", programPageSchema, { headers, signal })),
    enabled: authorization !== null,
  });
}

/** Dimuat ulang juga saat gagal, supaya versi terbaru langsung terlihat. */
function useProgramWrite<Input>(
  send: (input: Input, headers: Record<string, string>) => Promise<{ data: Program }>,
) {
  const client = useQueryClient();
  return useGuardedWrite({
    send,
    onSettled: () => void client.invalidateQueries({ queryKey: PROGRAMS }),
  });
}

export const useCreateProgram = () =>
  useProgramWrite((input: CreateProgram, headers) =>
    apiSend("POST", "/programs", input, programResponseSchema, headers),
  );

export const useUpdateProgram = () =>
  useProgramWrite(({ id, ...input }: UpdateProgram & { id: string }, headers) =>
    apiSend("PATCH", `/programs/${id}`, input, programResponseSchema, headers),
  );

export const useMoveProgram = () =>
  useProgramWrite(({ id, ...input }: MoveProgram & { id: string }, headers) =>
    apiSend("POST", `/programs/${id}/move`, input, programResponseSchema, headers),
  );
