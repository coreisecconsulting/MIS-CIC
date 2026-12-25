import { EXPECTED_ACTOR_HEADER, type MeResponse } from "@cic/contracts";
import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { type To, useNavigate } from "react-router";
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

/** ID pengguna yang masuk. Null bila belum diketahui, sudah keluar, atau sesinya berakhir. */
export const useAccountId = () => useMeCache(currentActorId);

/**
 * Pengganti `useNavigate` untuk fitur. Tidak melakukan apa pun bila akun yang membuka layarnya sudah
 * berganti, supaya tindakan yang selesai belakangan tidak memindahkan layar akun lain.
 */
export function useAccountNavigate(): (to: To) => void {
  const client = useQueryClient();
  const navigate = useNavigate();
  const account = useAccountId();
  return (to) => {
    if (account !== null && currentActorId(client) === account) void navigate(to);
  };
}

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

/** Null juga setelah sesi berakhir: TanStack Query masih menyimpan `/me` lama di samping galatnya. */
function currentMe(client: QueryClient): MeResponse["data"] | null {
  const state = client.getQueryState<MeResponse>(["me"]);
  const expired = state?.error instanceof ApiError && state.error.status === 401;
  return expired ? null : (state?.data?.data ?? null);
}

const currentActorId = (client: QueryClient) => currentMe(client)?.id ?? null;

function currentAuthorization(client: QueryClient): string | null {
  const me = currentMe(client);
  return me ? JSON.stringify([authorizationKeyOf(me), recoveryKey(client)]) : null;
}

/** 404 termasuk, karena data di luar cakupan dijawab sama dengan data yang tidak ada. */
export const isAccessError = (error: unknown) =>
  error instanceof ApiError && [401, 403, 404].includes(error.status);

/** Akun yang pembacaannya terakhir ditolak karena dianggap berganti, sampai ada yang berhasil. */
const mismatchedReader = new WeakMap<QueryClient, string | null>();

/**
 * Membaca data pribadi, dan membuang data lamanya dari cache bila server menolak akses.
 *
 * `actorHeaders` hanya untuk pembacaan lewat POST, misalnya pencarian yang isinya tidak boleh ada di
 * alamat: server memeriksanya seperti penulisan, dan akun yang berganti ditangani sama.
 */
export function usePrivateRead() {
  const client = useQueryClient();
  const actorId = useAccountId();
  return async <T>(
    queryKey: QueryKey,
    read: (actorHeaders: () => Record<string, string>) => Promise<T>,
  ): Promise<T> => {
    let named = false;
    const actorHeaders = () => {
      named = true;
      return { [EXPECTED_ACTOR_HEADER]: sameActorOrCancel(client, actorId) };
    };
    try {
      const result = await read(actorHeaders);
      // Hanya pembacaan yang menyebut penggunanya yang membuktikan server setuju lagi.
      if (named) mismatchedReader.delete(client);
      return result;
    } catch (error) {
      if (isActorMismatch(error)) {
        // Penolakan untuk akun yang sudah ditinggalkan tidak mengganggu akun yang sekarang. Satu
        // pemulihan per akun: bila server tetap menolak, galatnya ditampilkan, bukan dicoba terus.
        if (currentActorId(client) !== actorId) throw error;
        if (mismatchedReader.get(client) !== actorId) {
          mismatchedReader.set(client, actorId);
          recoverFromMismatch(client);
        }
        // Identitasnya tetap diperiksa sekali, supaya "Coba lagi" berhasil bila akunnya berganti lagi.
        // Tanpa pergantian, layarnya tidak dibuat ulang, jadi tidak berputar.
        else void client.invalidateQueries({ queryKey: ["me"], exact: true });
      } else if (isAccessError(error)) {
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
 * Semua yang diikat pada saat penulisan dimulai. Dibawa di `variables`, karena hanya itu yang tidak
 * diganti TanStack Query: fungsi di opsinya diambil dari gambar layar terakhir, dan bisa berjalan
 * lama sesudahnya (misalnya setelah koneksi pulih). Tanpa ini, isian satu akun bisa terkirim atas
 * nama akun lain, atau ke data yang sedang dibuka kemudian.
 */
type Bound<Input, Result> = {
  input: Input;
  actorId: string | null;
  authorization: string | null;
  options: WriteOptions<Input, Result>;
};

/** Pengguna yang masuk berganti, menurut server atau menurut tab ini sebelum mengirim. */
export const isActorMismatch = (error: unknown): boolean =>
  error instanceof ApiError && error.code === "ACTOR_MISMATCH";

/** Membuang semua data akun lama, lalu memuat identitas yang baru. */
function recoverFromMismatch(client: QueryClient): void {
  recoveryKeys.set(client, (recoveryKeys.get(client) ?? 0) + 1);
  client.removeQueries({ predicate: (query) => query.meta?.sensitive === true });
  // Hapus identitas lama dan batalkan pembacaan lama sebelum memuat identitas baru.
  void client.resetQueries({ queryKey: ["me"], exact: true });
}

/** Untuk toast dengan `forAnyOwner`, karena layar yang menampilkan galatnya sudah dibuang. */
export const ACTOR_MISMATCH_MESSAGE =
  "Akun yang masuk berubah, jadi tidak ada yang disimpan. Buka lagi, lalu ulangi.";

/** Pengguna yang memulai penulisan, bila masih dia yang masuk. */
function sameActorOrCancel(client: QueryClient, started: string | null): string {
  const current = currentActorId(client);
  if (started === null || current === null)
    throw new ApiError("Sesi Anda sudah berakhir. Masuk lagi.", 401, "UNAUTHENTICATED");
  if (current !== started) throw new ApiError(ACTOR_MISMATCH_MESSAGE, 409, "ACTOR_MISMATCH");
  return started;
}

/**
 * Semua penulisan data pribadi lewat sini. Route-nya di server wajib memakai `sameActor`.
 *
 * Cookie sesi dipakai bersama semua tab, jadi akun bisa berganti di tab lain tanpa diketahui tab
 * ini. Setiap penulisan menyebut pengguna yang membuka layarnya, dan server menolaknya (409
 * `ACTOR_MISMATCH`) bila yang masuk orang lain. Isian dan cache dibuang sebelum `/me` dimuat ulang.
 *
 * Penandanya bukan bukti identitas; server tetap memakai sesi. Bila akunnya sudah berganti sebelum
 * terkirim, server tidak bisa membedakannya dari penulisan yang sah, jadi dibatalkan di sini.
 *
 * Formulir tetap wajib dipasang dengan `key={useAuthorizationKey()}`: fungsi ini menjaga pengiriman
 * dan jawabannya, `key` membuang isian akun lama. Sesudah `await mutateAsync(...)`, periksa
 * `isCurrent()` sebelum menampilkan apa pun.
 */
export function useGuardedWrite<Input, Result>(options: WriteOptions<Input, Result>) {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const actorId = useAccountId();
  const isStill = (started: string | null) =>
    started !== null && currentAuthorization(client) === started;
  const mutation = useMutation({
    retry: false,
    // Isian dan jawabannya tidak tertinggal di memori sesudah layarnya ditutup.
    gcTime: 0,
    mutationFn: async ({ input, actorId, options }: Bound<Input, Result>) =>
      options.send(input, { [EXPECTED_ACTOR_HEADER]: sameActorOrCancel(client, actorId) }),
    onSuccess: (_data, { authorization, options }) =>
      isStill(authorization) ? options.onSuccess?.() : undefined,
    onError: (error, { authorization }) => {
      if (!isStill(authorization)) return;
      if (isActorMismatch(error)) recoverFromMismatch(client);
      else if (isAccessError(error))
        void client.invalidateQueries({ queryKey: ["me"], exact: true });
    },
    onSettled: (_data, error, { authorization, options }) => {
      if (isStill(authorization)) options.onSettled?.(error);
    },
  });

  const { variables: last, reset } = mutation;
  const isOwn = last !== undefined && isStill(last.authorization);
  const isForeign = last !== undefined && !isOwn;
  // Dilepas, bukan hanya disembunyikan, supaya hasil akun lama juga keluar dari memori.
  useEffect(() => {
    if (isForeign) reset();
  }, [isForeign, reset]);

  const bind = (input: Input) => ({ input, actorId, authorization, options });
  return {
    mutate: (input: Input) => mutation.mutate(bind(input)),
    mutateAsync: (input: Input) => mutation.mutateAsync(bind(input)),
    // Keadaan penulisan akun lain tidak pernah tampil, juga sebelum efek di atas sempat berjalan.
    isPending: isOwn && mutation.isPending,
    data: isOwn ? mutation.data : undefined,
    error: isOwn ? mutation.error : null,
    /** Melupakan hasil terakhir, misalnya sebelum membuka konfirmasi baru. */
    reset,
    /** False bila pengguna atau izin sudah berganti atau keluar: jawabannya bukan untuk layar ini. */
    isCurrent: () => isStill(authorization),
  };
}
