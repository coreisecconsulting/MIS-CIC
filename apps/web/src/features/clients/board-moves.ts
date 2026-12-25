import type { CrmBoard, CrmCard } from "@cic/contracts";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { PRIVATE_DATA, useAuthorizationKey } from "@/session/private-data";
import { type BoardProblem, boardProblemOf, mayHaveMoved, settleProblem } from "./board-problem";

/** Perpindahan yang belum selesai: jawabannya ditunggu, atau papan terbarunya belum terbaca. */
type PendingMove = {
  /** Membedakan perpindahan ini dari yang dimulai sesudah catatannya sempat dibuang. */
  token: symbol;
  card: CrmCard;
  /** Papannya sudah pernah ditutup selama menunggu. */
  wasLeft: boolean;
};
/** `isTold`: pemberitahuannya sudah pernah tampil sesudah papan ditutup. */
type Problem = BoardProblem & { isTold: boolean };
export type BoardMoves = { pending: PendingMove | null; problems: Problem[] };

const MOVES = ["clients", "board-moves"];
const NOTHING: BoardMoves = { pending: null, problems: [] };

const settleAll = (problems: Problem[], board: CrmBoard | undefined): Problem[] =>
  problems.flatMap((item) => {
    const next = settleProblem(item, board);
    if (next === item) return item;
    return next ? { ...next, isTold: item.isTold } : [];
  });

/** Papan terbaru sudah menunjukkan tahapnya yang sebenarnya. */
const isResolved = ({ seen, card }: Problem) => typeof seen === "number" && seen !== card.version;

/**
 * Catatan tombol Maju milik satu akun dan izinnya. Hidup lebih lama daripada halaman CRM, karena
 * penulisannya juga begitu. Hanya di memori: hilang saat halaman dimuat ulang, dan tidak diketahui
 * tab lain.
 *
 * Disimpan di cache dengan tanda data pribadi yang sama seperti data lain, jadi ikut dibuang saat
 * akun, izin, atau sesinya berganti. Sesudah dibuang, `token` lama tidak dikenali lagi, sehingga
 * jawaban yang datang belakangan tidak bisa membuatnya kembali.
 */
function boardMovesOf(client: QueryClient, authorization: string | null) {
  const queryKey = [...MOVES, authorization];
  const read = () => client.getQueryData<BoardMoves>(queryKey) ?? NOTHING;
  const write = (next: BoardMoves) => {
    if (next.pending === null && next.problems.length === 0)
      return client.removeQueries({ queryKey, exact: true });
    // Tanpa batas waktu: yang belum pasti tidak menjadi pasti karena didiamkan.
    client
      .getQueryCache()
      .build<BoardMoves>(client, { ...PRIVATE_DATA, queryKey, gcTime: Number.POSITIVE_INFINITY })
      .setData(next);
  };
  const owns = (token: symbol) => read().pending?.token === token;

  /** Menandai yang belum disampaikan, dan mengembalikan galatnya. Satu pemberitahuan untuk semua. */
  function tell(): { error: unknown } | null {
    const { pending, problems } = read();
    const isUntold = (item: Problem) =>
      !item.isTold && (mayHaveMoved(item) || item.card.id === pending?.card.id);
    const last = problems.findLast(isUntold);
    if (!last) return null;
    write({
      pending,
      problems: problems.map((item) => (isUntold(item) ? { ...item, isTold: true } : item)),
    });
    return { error: last.error };
  }

  return {
    queryKey,
    read,
    owns,
    tell,
    /**
     * Satu perpindahan pada satu waktu. Diperiksa di sini, bukan hanya lewat tombol yang nonaktif:
     * null bila masih ada yang belum selesai, juga yang dimulai sebelum papannya ditutup.
     */
    start(card: CrmCard): symbol | null {
      const { pending, problems } = read();
      if (pending) return null;
      const token = Symbol(card.id);
      write({
        pending: { token, card, wasLeft: false },
        problems: problems.filter((item) => item.card.id !== card.id && mayHaveMoved(item)),
      });
      return token;
    },
    /** False bila catatannya sudah dibuang: hasilnya bukan lagi untuk pengguna ini. */
    fail(token: symbol, error: unknown): boolean {
      const { pending, problems } = read();
      if (pending?.token !== token) return false;
      const problem = { ...boardProblemOf(pending.card, error, undefined), isTold: false };
      write({ pending, problems: [...problems, problem] });
      return true;
    },
    /** Dipanggil sesudah papan terbaru terbaca, supaya Maju tidak ditekan dari tahap yang lama. */
    finish(token: symbol) {
      if (owns(token)) write({ ...read(), pending: null });
    },
    /** Menyesuaikan peringatan dengan papan terbaru. */
    settle(board: CrmBoard | undefined) {
      const { pending, problems } = read();
      const next = settleAll(problems, board);
      if (next.length !== problems.length || next.some((item, i) => item !== problems[i]))
        write({ pending, problems: next });
    },
    /** Hasilnya sudah pasti dari jalan lain: dipindahkan dari rincian, atau diperiksa pengguna. */
    forget(clientId: string) {
      const { pending, problems } = read();
      if (problems.some(({ card }) => card.id === clientId))
        write({ pending, problems: problems.filter(({ card }) => card.id !== clientId) });
    },
    /**
     * Papannya ditutup. Peringatan yang belum pasti tetap disimpan. Yang sudah jelas dilepas, asal
     * papannya sempat tampil dan pemberitahuannya pernah disampaikan.
     */
    leave(wasShown: boolean): { error: unknown } | null {
      const { pending, problems } = read();
      write({
        pending: pending && { ...pending, wasLeft: true },
        problems: problems.filter(
          (item) =>
            !wasShown ||
            item.card.id === pending?.card.id ||
            (mayHaveMoved(item) && !(item.isTold && isResolved(item))),
        ),
      });
      return tell();
    },
  };
}

function useBoardMovesStore() {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  return useMemo(() => boardMovesOf(client, authorization), [client, authorization]);
}

/** Catatan untuk ditampilkan, sudah disesuaikan dengan `board`, beserta cara mengubahnya. */
export function useBoardMoves(board: CrmBoard | undefined) {
  const client = useQueryClient();
  const store = useBoardMovesStore();
  const subscribe = useCallback(
    (notify: () => void) =>
      client.getQueryCache().subscribe(({ query }) => {
        if (query.queryKey[1] === MOVES[1]) notify();
      }),
    [client],
  );
  const { pending, problems } = useSyncExternalStore(subscribe, store.read);
  // Selama menunggu, papannya belum tentu memuat hasilnya.
  useEffect(() => {
    if (!pending) store.settle(board);
  }, [store, board, pending]);
  return { store, pending, problems: pending ? problems : settleAll(problems, board) };
}

/** Untuk rincian klien: tindakan yang berhasil di sana menggantikan peringatan di papan. */
export const useForgetBoardProblem = () => useBoardMovesStore().forget;
