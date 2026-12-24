import { EXPECTED_ACTOR_HEADER, type MeResponse } from "@cic/contracts";
import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api-client";

/**
 * Perlindungan untuk fitur yang menampilkan atau menyimpan data pribadi. Dipakai semua modul, supaya
 * data satu akun tidak pernah terlihat atau tersimpan oleh akun lain di browser yang sama.
 */

/**
 * Data pribadi: selalu diperiksa ulang ke server saat dibuka, dan tidak disimpan setelah ditutup.
 * `sensitive` membuatnya dibuang saat pengguna atau izin berubah (app/query-client.ts).
 */
export const PRIVATE_DATA = { staleTime: 0, gcTime: 0, meta: { sensitive: true } } as const;

const authorizationKeyOf = (me: MeResponse["data"]) =>
  JSON.stringify([me.id, Object.entries(me.scopes).sort()]);

/**
 * Pengguna dan izinnya. Dipakai di kunci cache dan sebagai `key` formulir, supaya data dan isian
 * satu akun tidak terbawa ke akun lain, walau izinnya sama persis.
 *
 * Dibaca langsung dari cache `/me` (dimuat AppLayout), bukan lewat `useMe`: hasilnya berubah saat
 * itu juga, dan menjadi null begitu cache dikosongkan saat keluar.
 */
export function useAuthorizationKey(): string | null {
  return useMeCache(currentAuthorization);
}

// Penolakan tetap membatalkan layar lama walau /me kembali dengan identitas yang sama.
const recoveryKeys = new WeakMap<QueryClient, number>();
const recoveryKey = (client: QueryClient) => String(recoveryKeys.get(client) ?? 0);

/** Kunci untuk membuang juga state pembuka formulir, bukan hanya isi formulirnya. */
export const useRecoveryKey = () => useMeCache(recoveryKey);

const useActorId = () => useMeCache(currentActorId);

function useMeCache(read: (client: QueryClient) => string | null): string | null {
  const client = useQueryClient();
  const subscribe = useCallback(
    (notify: () => void) =>
      // Hanya perubahan `/me`. Query lain juga memberi kabar saat React sedang menggambar.
      client.getQueryCache().subscribe(({ type, query }) => {
        if (query.queryKey[0] === "me" && (type === "updated" || type === "removed")) notify();
      }),
    [client],
  );
  return useSyncExternalStore(subscribe, () => read(client));
}

const currentActorId = (client: QueryClient) =>
  client.getQueryData<MeResponse>(["me"])?.data.id ?? null;

function currentAuthorization(client: QueryClient): string | null {
  const me = client.getQueryData<MeResponse>(["me"]);
  return me ? JSON.stringify([authorizationKeyOf(me.data), recoveryKey(client)]) : null;
}

/** 404 termasuk, karena data di luar cakupan dijawab sama dengan data yang tidak ada. */
export const isAccessError = (error: unknown) =>
  error instanceof ApiError && [401, 403, 404].includes(error.status);

/** Membaca data pribadi, dan membuang data lamanya dari cache bila server menolak akses. */
export function usePrivateRead() {
  const client = useQueryClient();
  return async <T>(queryKey: QueryKey, read: () => Promise<T>): Promise<T> => {
    try {
      return await read();
    } catch (error) {
      if (isAccessError(error)) {
        // TanStack Query menyimpan data lama saat pemuatan ulang gagal, jadi dihapus di sini.
        client
          .getQueryCache()
          .find({ queryKey, exact: true })
          ?.setState({ data: undefined, dataUpdatedAt: 0 });
        // Izin mungkin baru saja berubah. Menu, tombol, dan cache lain mengikuti hasilnya.
        void client.invalidateQueries({ queryKey: ["me"], exact: true });
      }
      throw error;
    }
  };
}

/** Kelompok kejadian yang sama untuk semua penulisan. */
type WriteOptions<Input, Result> = {
  /** `headers` wajib diteruskan ke server; di sanalah pengguna yang membuka layar disebut. */
  send: (input: Input, headers: Record<string, string>) => Promise<Result>;
  onSuccess?: () => Promise<unknown>;
  onSettled?: (error: Error | null) => void;
};

/**
 * Semua penulisan data pribadi lewat sini. Route-nya di server wajib memakai `sameActor`.
 *
 * Cookie sesi dipakai bersama semua tab, jadi akun bisa berganti di tab lain tanpa diketahui tab
 * ini. Setiap penulisan menyebut pengguna yang membuka layarnya, dan server menolaknya (409
 * `CONFLICT`) bila yang masuk orang lain. Isian dan cache dibuang sebelum `/me` dimuat ulang.
 *
 * Formulir tetap wajib dipasang dengan `key={useAuthorizationKey()}`. Fungsi ini menjaga pengiriman
 * dan jawabannya; `key` yang membuang isian akun lama dari layar.
 */
export function useGuardedWrite<Input, Result>(options: WriteOptions<Input, Result>) {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const actorId = useActorId();
  const isStill = (started: string | null | undefined) =>
    started != null && currentAuthorization(client) === started;
  const isCurrent = () => isStill(authorization);
  const mutation = useMutation({
    retry: false,
    mutationFn: (input: Input) => options.send(input, { [EXPECTED_ACTOR_HEADER]: actorId ?? "" }),
    // Diingat saat penulisan dimulai. TanStack Query memakai fungsi dari gambar layar terakhir, jadi
    // tanpa ini jawaban untuk akun lama dianggap milik akun baru bila layarnya tidak dibuat ulang.
    onMutate: () => authorization,
    onSuccess: (_data, _input, started) => (isStill(started) ? options.onSuccess?.() : undefined),
    onError: (error, _input, started) => {
      if (!isStill(started)) return;
      const me = { queryKey: ["me"], exact: true };
      if (error instanceof ApiError && error.status === 409 && error.code === "CONFLICT") {
        recoveryKeys.set(client, (recoveryKeys.get(client) ?? 0) + 1);
        client.removeQueries({ predicate: (query) => query.meta?.sensitive === true });
        // Hapus identitas lama dan batalkan pembacaan lama sebelum memuat identitas baru.
        void client.resetQueries(me);
      } else if (isAccessError(error)) {
        void client.invalidateQueries(me);
      }
    },
    onSettled: (_data, error, _input, started) => {
      if (isStill(started)) options.onSettled?.(error);
    },
  });
  return {
    ...mutation,
    /** False bila pengguna atau izin sudah berganti atau keluar: jawabannya bukan untuk layar ini. */
    isCurrent,
  };
}
