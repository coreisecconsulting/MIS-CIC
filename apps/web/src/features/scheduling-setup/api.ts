import {
  type ClosedDate,
  type CreateShift,
  closedDateResponseSchema,
  closedDatesResponseSchema,
  type SchedulingSettings,
  schedulingSettingsResponseSchema,
  schedulingSetupResponseSchema,
  shiftResponseSchema,
  type UpdateShift,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiSend } from "@/lib/api-client";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const SETUP = ["scheduling-setup"];
const CLOSED = ["scheduling-closed-dates"];

export function useSchedulingSetup() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...SETUP, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet("/scheduling/settings", schedulingSetupResponseSchema, { headers, signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useClosedDates() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...CLOSED, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet("/scheduling/closed-dates", closedDatesResponseSchema, { headers, signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Datanya dimuat ulang juga saat gagal, supaya versi terbaru langsung terlihat. */
function useSetupWrite<Input, Result>(
  queryKey: string[],
  send: (input: Input, headers: Record<string, string>) => Promise<Result>,
) {
  const client = useQueryClient();
  return useGuardedWrite({
    send,
    onSettled: () => void client.invalidateQueries({ queryKey }),
  });
}

export const useSaveSettings = () =>
  useSetupWrite(SETUP, (input: SchedulingSettings, headers) =>
    apiSend("PATCH", "/scheduling/settings", input, schedulingSettingsResponseSchema, headers),
  );

export const useCreateShift = () =>
  useSetupWrite(SETUP, (input: CreateShift, headers) =>
    apiSend("POST", "/scheduling/shifts", input, shiftResponseSchema, headers),
  );

export const useUpdateShift = () =>
  useSetupWrite(SETUP, ({ id, ...input }: UpdateShift & { id: string }, headers) =>
    apiSend("PATCH", `/scheduling/shifts/${id}`, input, shiftResponseSchema, headers),
  );

export const useAddClosedDate = () =>
  useSetupWrite(CLOSED, (input: ClosedDate, headers) =>
    apiSend("POST", "/scheduling/closed-dates", input, closedDateResponseSchema, headers),
  );

export const useRemoveClosedDate = () =>
  useSetupWrite(CLOSED, (closedOn: string, headers) =>
    apiDelete(`/scheduling/closed-dates/${closedOn}`, headers),
  );
