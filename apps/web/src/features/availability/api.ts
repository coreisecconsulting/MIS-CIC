import {
  type CreateDateException,
  dateExceptionResponseSchema,
  myAvailabilityResponseSchema,
  type UpdateWeeklySchedule,
  weeklyScheduleSavedSchema,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiSend } from "@/lib/api-client";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";

const PATH = "/me/availability";
const KEY = ["my-availability"];

/** Jadwal konsultan yang sedang masuk. Galat 404 berarti belum punya profil yang aktif. */
export function useMyAvailability() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...KEY, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) => apiGet(PATH, myAvailabilityResponseSchema, { headers, signal })),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Jadwalnya dimuat ulang juga saat gagal, supaya versi terbaru langsung terlihat. */
function useAvailabilityWrite<Input, Result>(
  send: (input: Input, headers: Record<string, string>) => Promise<Result>,
) {
  const client = useQueryClient();
  const reload = () => client.invalidateQueries({ queryKey: KEY });
  return useGuardedWrite({
    send,
    // Ditunggu, supaya perubahan berikutnya sudah memakai versi terbaru.
    onSuccess: reload,
    onSettled: (error) => {
      if (error) void reload();
    },
  });
}

export const useSaveWeekly = () =>
  useAvailabilityWrite((input: UpdateWeeklySchedule, headers) =>
    apiSend("PUT", `${PATH}/weekly`, input, weeklyScheduleSavedSchema, headers),
  );

export const useAddException = () =>
  useAvailabilityWrite((input: CreateDateException, headers) =>
    apiSend("POST", `${PATH}/exceptions`, input, dateExceptionResponseSchema, headers),
  );

export const useRevokeException = () =>
  useAvailabilityWrite((id: string, headers) =>
    apiDelete(`${PATH}/exceptions/${encodeURIComponent(id)}`, headers),
  );
