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
  EXPECTED_ACTOR_HEADER,
  type LinkConsultant,
  linkableUserListSchema,
  type MeResponse,
  provinceListResponseSchema,
  type UpdateConsultant,
} from "@cic/contracts";
import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import { ApiError, apiGet, apiSend } from "@/lib/api-client";

export const CONSULTANTS = ["consultants"];
const LIST = [...CONSULTANTS, "list"];
const DETAIL = [...CONSULTANTS, "detail"];
const LINKABLE = [...CONSULTANTS, "linkable-users"];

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
export const useConsultantRecoveryKey = () => useMeCache(recoveryKey);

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

/** Kelompok kejadian yang sama untuk semua penulisan. */
type WriteOptions<Input, Result> = {
  send: (input: Input, headers: Record<string, string>) => Promise<Result>;
  onSuccess?: () => Promise<unknown>;
  onSettled?: (error: Error | null) => void;
};

/**
 * Semua penulisan data konsultan lewat sini.
 *
 * Cookie sesi dipakai bersama semua tab, jadi akun bisa berganti di tab lain tanpa diketahui tab
 * ini. Setiap penulisan menyebut pengguna yang membuka layarnya, dan server menolaknya (409
 * `CONFLICT`) bila yang masuk orang lain. Isian dan cache dibuang sebelum `/me` dimuat ulang.
 */
export function useConsultantWrite<Input, Result>(options: WriteOptions<Input, Result>) {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const actorId = useActorId();
  const isCurrent = () => authorization !== null && currentAuthorization(client) === authorization;
  const mutation = useMutation({
    retry: false,
    mutationFn: (input: Input) => options.send(input, { [EXPECTED_ACTOR_HEADER]: actorId ?? "" }),
    onSuccess: () => (isCurrent() ? options.onSuccess?.() : undefined),
    onError: (error) => {
      if (!isCurrent()) return;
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
    onSettled: (_data, error) => {
      if (isCurrent()) options.onSettled?.(error);
    },
  });
  return {
    ...mutation,
    /** False bila pengguna atau izin sudah berganti atau keluar: jawabannya bukan untuk layar ini. */
    isCurrent,
  };
}

/** Payload dengan `userId` menautkan akun yang dipilih; selain itu membuat akun baru. */
export function useAddConsultant() {
  const client = useQueryClient();
  return useConsultantWrite({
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
  return useConsultantWrite({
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
  const { mutateAsync, isCurrent } = useConsultantWrite({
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
