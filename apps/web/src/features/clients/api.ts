import {
  type ClientImportRow,
  type CompleteFollowUp,
  CRM_COLUMN_LIMIT,
  type CreateClientRequest,
  type CrmBoard,
  type CrmColumn,
  clientDetailResponseSchema,
  clientFilterOptionsResponseSchema,
  clientFollowUpsResponseSchema,
  clientFormOptionsResponseSchema,
  clientImportResponseSchema,
  clientPageSchema,
  clientStagesResponseSchema,
  clientVersionResponseSchema,
  consultationRequestPageSchema,
  createClientResponseSchema,
  crmBoardResponseSchema,
  crmColumnResponseSchema,
  followUpSavedResponseSchema,
  type MoveClientStage,
  requestProgramsResponseSchema,
  type ScheduleFollowUp,
  type UpdateClient,
  updateClientResponseSchema,
} from "@cic/contracts";
import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiSearch, apiSend } from "@/lib/api-client";
import { type ImportChunk, sendChunkWith } from "@/lib/import/import-chunk";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
} from "@/session/private-data";
import { type BoardRead, boardPath, mergeColumn, replaceColumn } from "./board-columns";
import { useBoardMovesStore } from "./board-moves";
import { dispatchOnce, type Press } from "./stage-dispatch";

const CLIENTS = ["clients"];
const LIST = [...CLIENTS, "list"];
const DETAIL = [...CLIENTS, "detail"];
const STAGES = [...CLIENTS, "stages"];
const BOARD = [...CLIENTS, "board"];
const REQUESTS = [...CLIENTS, "consultation-requests"];
const FOLLOW_UPS = [...CLIENTS, "follow-ups"];
const FILTER_OPTIONS = [...CLIENTS, "filter-options"];

/** `search` sama bentuknya dengan `clientSearchSchema`, sebagai teks seperti di alamat. */
export function useClients(search: Record<string, string>) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...LIST, authorization, search],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiSearch("/clients/search", search, clientPageSchema, { headers, signal }),
      ),
    // Halaman sebelumnya tetap tampil selagi memuat, kecuali milik akun atau izin lain.
    placeholderData: (previous, last) =>
      last?.queryKey[LIST.length] === authorization ? previous : undefined,
    enabled: authorization !== null,
  });
}

/** Pengajuan dari portal, tanpa jawabannya. */
export function useConsultationRequests(search: Record<string, string>) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...REQUESTS, authorization, search],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiSearch("/consultation-requests/search", search, consultationRequestPageSchema, {
          headers,
          signal,
        }),
      ),
    placeholderData: (previous, last) =>
      last?.queryKey[REQUESTS.length] === authorization ? previous : undefined,
    enabled: authorization !== null,
  });
}

/** Nama layanan dari Master Layanan, untuk saringan pengajuan. */
export function useRequestPrograms() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...REQUESTS, authorization, "programs"],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet("/consultation-requests/programs", requestProgramsResponseSchema, {
          headers,
          signal,
        }),
      ),
    enabled: authorization !== null,
  });
}

/** Memuat nama Tim Pusat, jadi diperlakukan sebagai data pribadi. */
export function useClientFilterOptions() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    // Membacanya menelusuri semua klien untuk mencari PIC, jadi tidak diulang tanpa perlu.
    staleTime: 5 * 60_000,
    queryKey: [...FILTER_OPTIONS, authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet("/clients/filter-options", clientFilterOptionsResponseSchema, { headers, signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useClient(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...DETAIL, authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet(`/clients/${encodeURIComponent(id)}`, clientDetailResponseSchema, {
          headers,
          signal,
        }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/**
 * Papan CRM. Tidak dimuat ulang berkala: membacanya menghitung semua klien. Dimuat ulang sesudah ada
 * perubahan dari tab ini, dan saat jendela difokus lagi sesudah satu menit.
 */
export function useCrmBoard(size: number) {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  const moves = useBoardMovesStore();
  return useQuery({
    ...PRIVATE_DATA,
    staleTime: 60_000,
    queryKey: [...BOARD, authorization, size],
    queryFn: async ({ queryKey, signal }): Promise<BoardRead> => {
      // Dibaca saat pembacaan dimulai, bukan saat layar digambar, supaya selalu yang terbaru.
      const shown = client.getQueryData<BoardRead>(queryKey)?.data;
      const keep = moves.kept();
      const { data } = await read(queryKey, (headers) =>
        apiGet(boardPath(size, shown, keep), crmBoardResponseSchema, { headers, signal }),
      );
      return { data, keep };
    },
    // Papan lama tetap tampil selagi jumlah kartunya diganti, kecuali milik akun atau izin lain.
    placeholderData: (previous, last) =>
      last?.queryKey[BOARD.length] === authorization ? previous : undefined,
    enabled: authorization !== null,
  });
}

/**
 * Memuat kartu berikutnya di satu kolom. Kolomnya dibaca lagi dari atas, bukan disambung, supaya
 * kartu yang berpindah di antara dua pembacaan tidak terlewat atau tampil dua kali.
 */
export function useMoreCards(size: number) {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  const moves = useBoardMovesStore();
  return async ({ key, cards }: CrmColumn): Promise<void> => {
    const queryKey = [...BOARD, authorization, size];
    const state = client.getQueryState<BoardRead>(queryKey);
    if (!state?.data || state.status !== "success" || state.fetchStatus !== "idle") return;
    // Umur papannya tidak berubah: kolom lain dan angka utamanya tidak ikut dibaca.
    // `keep` juga tetap: hanya papan utuh yang membuktikan klien tidak ada di kolom mana pun.
    const save = (shown: BoardRead, data: CrmBoard, updatedAt: number) =>
      client.setQueryData<BoardRead>(queryKey, { ...shown, data }, { updatedAt });
    const columnNow = () =>
      client.getQueryData<BoardRead>(queryKey)?.data.columns.find((column) => column.key === key);

    const shown = columnNow();
    if (!shown) return;
    const limit = Math.min(cards.length + size, CRM_COLUMN_LIMIT);
    // Dicatat lebih dulu, supaya papan yang dibaca ulang di tengah jalan memakai batas yang baru.
    save(state.data, replaceColumn(state.data.data, { ...shown, limit }), state.dataUpdatedAt);
    const started = columnNow();
    const query = new URLSearchParams({ limit: String(limit) });
    const keep = moves.kept();
    if (keep.length > 0) query.set("keep", keep.join());
    const { data: column } = await read(queryKey, (headers) =>
      apiGet(`/crm/board/columns/${encodeURIComponent(key)}?${query}`, crmColumnResponseSchema, {
        headers,
      }),
    );
    const latest = client.getQueryState<BoardRead>(queryKey);
    // Papannya sudah dibaca ulang, diganti, atau dibuang: jawaban ini lebih lama daripada itu.
    if (!latest?.data || latest.status !== "success" || columnNow() !== started) return;
    const merged = mergeColumn(latest.data.data, column);
    if (merged) save(latest.data, merged, latest.dataUpdatedAt);
    else await client.invalidateQueries({ queryKey, exact: true });
  };
}

/**
 * Membaca papan lagi, dan menunggu sampai selesai. Pembacaan yang sudah berjalan dibatalkan, karena
 * bisa dimulai sebelum perubahannya tersimpan. Bila papannya tidak sedang tampil, tidak ada yang
 * ditunggu: papan selalu dibaca lagi saat dibuka.
 */
async function refreshBoard(client: QueryClient): Promise<void> {
  await client.cancelQueries({ queryKey: BOARD });
  await client.invalidateQueries({ queryKey: BOARD });
  // Selagi koneksi terputus, pembacaannya tertunda dan baris di atas tidak menunggunya.
  const cache = client.getQueryCache();
  const isRead = () =>
    cache.findAll({ queryKey: BOARD }).every(({ state }) => state.fetchStatus === "idle");
  if (isRead()) return;
  await new Promise<void>((resolve) => {
    const stop = cache.subscribe(() => {
      if (!isRead()) return;
      stop();
      resolve();
    });
  });
}

export function useRefreshBoard() {
  const client = useQueryClient();
  return () => refreshBoard(client);
}

/** Dari `pressOnce`, supaya perpindahan yang tertahan tidak terkirim belakangan. */
type Pressed = { press: Press };

/** Tombol Maju di papan. Aturannya sama dengan memindahkan tahap dari rincian klien. */
export function useAdvanceClient() {
  const client = useQueryClient();
  return useGuardedWrite({
    send: ({ id, press, ...input }: MoveClientStage & Pressed & { id: string }, headers) =>
      dispatchOnce(press, () =>
        apiSend(
          "POST",
          `/clients/${encodeURIComponent(id)}/stage`,
          input,
          clientVersionResponseSchema,
          headers,
        ),
      ),
    // Papannya ditunggu, supaya kartunya sudah pindah dan versinya terbaru saat tombol aktif lagi.
    onSuccess: () => refreshBoard(client),
    // Sesudah gagal, papannya dimuat ulang halaman CRM sendiri, karena hasilnya menentukan pesannya.
    onSettled: () => {
      for (const queryKey of [DETAIL, STAGES, LIST]) void client.invalidateQueries({ queryKey });
    },
  });
}

/** Riwayat tahap, dan tujuan yang boleh bagi pengguna ini. */
export function useClientStages(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...STAGES, authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet(`/clients/${encodeURIComponent(id)}/stages`, clientStagesResponseSchema, {
          headers,
          signal,
        }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Isinya mengikuti hak pengguna dan memuat nama Tim Pusat, jadi diperlakukan sebagai data pribadi. */
export function useClientFormOptions() {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...CLIENTS, "form-options", authorization],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet("/clients/form-options", clientFormOptionsResponseSchema, { headers, signal }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

export function useClientFollowUps(id: string) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  return useQuery({
    ...PRIVATE_DATA,
    queryKey: [...FOLLOW_UPS, authorization, id],
    queryFn: ({ queryKey, signal }) =>
      read(queryKey, (headers) =>
        apiGet(`/clients/${encodeURIComponent(id)}/followups`, clientFollowUpsResponseSchema, {
          headers,
          signal,
        }),
      ),
    select: (response) => response.data,
    enabled: authorization !== null,
  });
}

/** Menjadwalkan bila `followUpId` null, atau menyelesaikannya beserta jadwal berikutnya. */
export function useSaveFollowUp(id: string) {
  const client = useQueryClient();
  const path = `/clients/${encodeURIComponent(id)}/followups`;
  return useGuardedWrite({
    send: (
      {
        followUpId,
        input,
        press,
      }: Pressed & { followUpId: string | null; input: ScheduleFollowUp | CompleteFollowUp },
      headers,
    ) =>
      dispatchOnce(press, () =>
        apiSend(
          "POST",
          followUpId === null ? path : `${path}/${encodeURIComponent(followUpId)}/complete`,
          input,
          followUpSavedResponseSchema,
          headers,
        ),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: FOLLOW_UPS }),
    // Juga sesudah gagal: hasilnya bisa belum pasti, atau orang lain sudah lebih dulu.
    onSettled: (error) => {
      if (error) void client.invalidateQueries({ queryKey: FOLLOW_UPS });
      void client.invalidateQueries({ queryKey: BOARD });
      void client.invalidateQueries({ queryKey: LIST });
    },
  });
}

export type ClientChange =
  | { kind: "update"; input: UpdateClient }
  | ({ kind: "stage"; input: MoveClientStage } & Pressed)
  | { kind: "archive" | "restore"; version: number };

/** Mengubah, memindahkan, mengarsipkan, atau memulihkan satu klien. Hasilnya hanya ada saat mengubah. */
export function useChangeClient(id: string) {
  const client = useQueryClient();
  const path = `/clients/${encodeURIComponent(id)}`;
  return useGuardedWrite({
    send: async (change: ClientChange, headers) => {
      if (change.kind === "update")
        return (await apiSend("PATCH", path, change.input, updateClientResponseSchema, headers))
          .data;
      const body = change.kind === "stage" ? change.input : { version: change.version };
      const post = () =>
        apiSend("POST", `${path}/${change.kind}`, body, clientVersionResponseSchema, headers);
      await (change.kind === "stage" ? dispatchOnce(change.press, post) : post());
      return null;
    },
    // Rincian ditunggu, supaya tindakan berikutnya sudah memakai versi terbaru.
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: DETAIL }),
        client.invalidateQueries({ queryKey: STAGES }),
      ]),
    onSettled: (error) => {
      void client.invalidateQueries({ queryKey: LIST });
      void client.invalidateQueries({ queryKey: BOARD });
      void client.invalidateQueries({ queryKey: FILTER_OPTIONS });
      // Jadwalnya dihentikan bila kliennya berhenti, dan PIC-nya bisa menjadi usulan baru.
      void client.invalidateQueries({ queryKey: FOLLOW_UPS });
      if (!error) return;
      void client.invalidateQueries({ queryKey: DETAIL });
      void client.invalidateQueries({ queryKey: STAGES });
    },
  });
}

export function useAddClient() {
  const client = useQueryClient();
  return useGuardedWrite({
    // Juga sesudah gagal: jawabannya bisa hilang di jalan padahal kliennya tersimpan.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: BOARD });
      void client.invalidateQueries({ queryKey: LIST });
      void client.invalidateQueries({ queryKey: FILTER_OPTIONS });
    },
    send: (input: CreateClientRequest, headers) =>
      apiSend("POST", "/clients", input, createClientResponseSchema, headers),
  });
}

export function useImportClients() {
  const client = useQueryClient();
  const { mutateAsync, isCurrent } = useGuardedWrite({
    send: async ({ dryRun, take }: ImportChunk<ClientImportRow>, headers) => {
      try {
        const { data } = await apiSend(
          "POST",
          "/clients/import",
          { dryRun, rows: take() },
          clientImportResponseSchema,
          headers,
        );
        return data;
      } finally {
        // Juga sesudah gagal: jawabannya bisa hilang di jalan padahal datanya tersimpan.
        if (!dryRun) {
          void client.invalidateQueries({ queryKey: BOARD });
          void client.invalidateQueries({ queryKey: LIST });
          void client.invalidateQueries({ queryKey: FILTER_OPTIONS });
        }
      }
    },
  });
  return { isCurrent, send: sendChunkWith(mutateAsync) };
}
