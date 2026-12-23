import {
  type CreateConsultant,
  cityListResponseSchema,
  consultantDetailResponseSchema,
  consultantFilterOptionsResponseSchema,
  consultantFormOptionsResponseSchema,
  consultantPageSchema,
  createdConsultantResponseSchema,
  type LinkConsultant,
  linkableUserListSchema,
  type MeResponse,
  meResponseSchema,
  provinceListResponseSchema,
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

const CONSULTANTS = ["consultants"];
const LIST = [...CONSULTANTS, "list"];
const LINKABLE = [...CONSULTANTS, "linkable-users"];

/**
 * Data pribadi: selalu diperiksa ulang ke server saat dibuka, dan tidak disimpan setelah ditutup.
 * `sensitive` membuatnya dibuang saat pengguna atau izin berubah (app/query-client.ts).
 */
const PRIVATE_DATA = { staleTime: 0, gcTime: 0, meta: { sensitive: true } } as const;

const authorizationKeyOf = (me: MeResponse["data"]) =>
  JSON.stringify([me.id, [...me.permissions].sort()]);

/**
 * Pengguna dan izinnya. Dipakai di kunci cache dan sebagai `key` formulir, supaya data dan isian
 * satu akun tidak terbawa ke akun lain, walau izinnya sama persis.
 *
 * Dibaca langsung dari cache `/me` (dimuat AppLayout), bukan lewat `useMe`: hasilnya berubah saat
 * itu juga, dan menjadi null begitu cache dikosongkan saat keluar.
 */
export function useAuthorizationKey(): string | null {
  const client = useQueryClient();
  const subscribe = useCallback(
    (notify: () => void) =>
      // Hanya perubahan `/me`. Query lain juga memberi kabar saat React sedang menggambar.
      client.getQueryCache().subscribe(({ type, query }) => {
        if (query.queryKey[0] === "me" && (type === "updated" || type === "removed")) notify();
      }),
    [client],
  );
  return useSyncExternalStore(subscribe, () => currentAuthorization(client));
}

function currentAuthorization(client: QueryClient): string | null {
  const me = client.getQueryData<MeResponse>(["me"]);
  return me ? authorizationKeyOf(me.data) : null;
}

/** 404 termasuk, karena data di luar cakupan dijawab sama dengan data yang tidak ada. */
const isAccessError = (error: unknown) =>
  error instanceof ApiError && [401, 403, 404].includes(error.status);

/** Membaca data pribadi, dan membuang data lamanya dari cache bila server menolak akses. */
function usePrivateRead() {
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
    queryKey: [...CONSULTANTS, "detail", authorization, id],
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

/**
 * Payload dengan `userId` menautkan akun yang dipilih; selain itu membuat akun baru.
 *
 * Cookie sesi dipakai bersama semua tab, jadi akun bisa berganti di tab lain tanpa diketahui tab
 * ini. Karena itu `/me` diperiksa sekali tepat sebelum menyimpan, dan isian milik akun sebelumnya
 * tidak dikirim atas nama akun yang baru.
 */
export function useAddConsultant() {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const mutation = useMutation({
    mutationFn: async (input: CreateConsultant | LinkConsultant) => {
      const me = await apiGet("/me", meResponseSchema);
      if (authorizationKeyOf(me.data) !== authorization) {
        // Mengosongkan formulir dan membuang cache pribadi, seperti perubahan akun lainnya.
        client.setQueryData(["me"], me);
        throw new ApiError("Akun atau izin Anda berubah. Isi formulir lagi.", 409, "AUTH_CHANGED");
      }
      return apiSend(
        "POST",
        "userId" in input ? "/consultants/link" : "/consultants",
        input,
        createdConsultantResponseSchema,
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: LIST }),
    onError: (error) => {
      if (isAccessError(error)) void client.invalidateQueries({ queryKey: ["me"], exact: true });
    },
    // Juga saat gagal, supaya versi akun terbaru langsung terlihat. Setelah ditolak, daftar lama
    // dikosongkan dulu dan baru terisi oleh jawaban baru.
    // Tidak ditunggu, supaya pesannya tidak tertahan oleh pemuatan daftar.
    onSettled: (_data, error) => {
      if (isAccessError(error)) void client.resetQueries({ queryKey: LINKABLE });
      else void client.invalidateQueries({ queryKey: LINKABLE });
    },
  });
  return {
    ...mutation,
    /** False bila pengguna atau izin sudah berganti atau keluar: jawabannya bukan untuk layar ini. */
    isCurrent: () => authorization !== null && currentAuthorization(client) === authorization,
  };
}
