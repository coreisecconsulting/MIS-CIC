import {
  type ConsultantAvailability,
  consultantVersionResponseSchema,
  ownConsultantResponseSchema,
  type UpdateOwnConsultant,
} from "@cic/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiSend } from "@/lib/api-client";
import {
  CONSULTANTS,
  PRIVATE_DATA,
  useAuthorizationKey,
  useConsultantWrite,
  usePrivateRead,
} from "../api";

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

/** Server menolak karena yang masuk bukan pengguna yang membuka layar ini. */
export const isActorMismatch = (error: unknown) =>
  error instanceof ApiError && error.code === "CONFLICT";

/**
 * `onActorMismatch` dipanggil begitu penolakan diterima, sebelum `/me` dimuat ulang, supaya isian
 * dibuang saat itu juga walau pengguna semula masuk kembali. Penulisan tidak pernah diulang sendiri.
 */
export function useOwnProfileWrite(onActorMismatch: () => void) {
  const client = useQueryClient();
  return useConsultantWrite({
    send: async (change: OwnChange, headers) => {
      try {
        return await (change.kind === "profile"
          ? apiSend("PATCH", PATH, change.input, consultantVersionResponseSchema, headers)
          : apiSend(
              "PUT",
              `${PATH}/availability`,
              change.input,
              consultantVersionResponseSchema,
              headers,
            ));
      } catch (error) {
        if (isActorMismatch(error)) onActorMismatch();
        throw error;
      }
    },
    // Ditunggu, supaya perubahan berikutnya sudah memakai versi terbaru.
    onSuccess: () => client.invalidateQueries({ queryKey: CONSULTANTS }),
    onSettled: (error) => {
      if (error) void client.invalidateQueries({ queryKey: OWN });
    },
  });
}

export const MISMATCH_MESSAGE =
  "Akun yang masuk berubah, jadi tidak ada yang disimpan. Buka lagi, lalu ulangi.";

export function ownProblem(error: unknown): string {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  return error.code === "STALE_VERSION"
    ? "Profil Anda baru saja diubah di tempat lain. Data terbaru sudah dimuat; coba lagi."
    : error.message;
}
