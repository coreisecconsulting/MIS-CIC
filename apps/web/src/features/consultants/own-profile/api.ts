import {
  type ConsultantAvailability,
  consultantVersionResponseSchema,
  ownConsultantResponseSchema,
  type UpdateOwnConsultant,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiSend } from "@/lib/api-client";
import {
  ACTOR_MISMATCH_MESSAGE,
  isActorMismatch,
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";
import { CONSULTANTS } from "../api";

const PATH = "/me/consultant-profile";
const OWN = [...CONSULTANTS, "own"];

/** Profil milik pengguna yang masuk, atau null bila belum ada. Dipakai halaman dan sakelar header. */
export function useOwnProfile() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    // Header dan halaman membaca data yang sama; membuka halaman tidak meminta dua kali.
    staleTime: 30_000,
    queryKey: [...OWN, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, () => apiGet(PATH, ownConsultantResponseSchema, { signal })),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export type OwnChange =
  | { kind: "profile"; input: UpdateOwnConsultant }
  | { kind: "availability"; input: ConsultantAvailability };

/** Pembuangan isian saat pengguna berganti sepenuhnya diurus `useGuardedWrite`. */
export function useOwnProfileWrite() {
  const client = useQueryClient();
  return useGuardedWrite({
    send: (change: OwnChange, headers) =>
      change.kind === "profile"
        ? apiSend("PATCH", PATH, change.input, consultantVersionResponseSchema, headers)
        : apiSend(
            "PUT",
            `${PATH}/availability`,
            change.input,
            consultantVersionResponseSchema,
            headers,
          ),
    // Ditunggu, supaya perubahan berikutnya sudah memakai versi terbaru.
    onSuccess: () => client.invalidateQueries({ queryKey: CONSULTANTS }),
    onSettled: (error) => {
      if (error) void client.invalidateQueries({ queryKey: OWN });
    },
  });
}

/** Bila pengguna berganti, layarnya sudah dibuang, jadi pemakainya menampilkan ini lewat toast. */
export function ownProblem(error: unknown): string {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  if (isActorMismatch(error)) return ACTOR_MISMATCH_MESSAGE;
  return error.code === "STALE_VERSION"
    ? "Profil Anda baru saja diubah di tempat lain. Data terbaru sudah dimuat; coba lagi."
    : error.message;
}
