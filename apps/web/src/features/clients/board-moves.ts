import { CRM_KEPT_LIMIT, type CrmCard } from "@cic/contracts";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { PRIVATE_DATA, useAuthorizationKey } from "@/session/private-data";
import type { BoardRead } from "./board-columns";
import {
  type BoardProblem,
  boardProblemOf,
  findCard,
  mayHaveMoved,
  settleProblem,
} from "./board-problem";
import { isNotSent } from "./stage-dispatch";

/** Perpindahan yang belum selesai: jawabannya ditunggu, atau papan terbarunya belum terbaca. */
type PendingMove = {
  /** Membedakan perpindahan ini dari yang dimulai sesudah catatannya sempat dibuang. */
  token: symbol;
  card: CrmCard;
  /** Papannya sudah pernah ditutup selama menunggu. */
  wasLeft: boolean;
  /** Peringatan belum pasti yang digantikannya. Kembali bila perpindahan ini tidak sempat dikirim. */
  replaced: Problem | undefined;
};
/** `isTold`: pemberitahuannya sudah pernah tampil sesudah papan ditutup. */
type Problem = BoardProblem & { isTold: boolean };
export type BoardMoves = {
  pending: PendingMove | null;
  problems: Problem[];
  /** ID klien yang baru dipindahkan, terbaru lebih dulu. Dilupakan saat papan ditutup. */
  recent: string[];
};

const MOVES = ["clients", "board-moves"];
const NOTHING: BoardMoves = { pending: null, problems: [], recent: [] };
const RECENT_LIMIT = 5;

/**
 * Klien yang diminta tetap tampil walau berada di luar batas kolomnya, menurut kepentingannya: yang
 * sedang berpindah, yang diperingatkan (terbaru lebih dulu), lalu yang baru dipindahkan. Server tetap
 * memutuskan mana yang boleh dan masih ada di papan.
 */
const keptIds = ({ pending, problems, recent }: BoardMoves): string[] =>
  [
    ...new Set([
      ...(pending ? [pending.card.id] : []),
      ...problems.map(({ card }) => card.id).reverse(),
      ...recent,
    ]),
  ].slice(0, CRM_KEPT_LIMIT);

/**
 * Papan ini membuktikan keadaan kliennya: kartunya tampil, atau diminta tetapi tidak dikirim. Yang
 * tidak sempat diminta belum tentu hilang dari papan. Dibandingkan dengan yang benar-benar dikirim
 * saat papannya dibaca, karena catatannya bisa sudah berubah sesudah itu.
 */
const isKnown = ({ data, keep }: BoardRead, id: string) =>
  keep.includes(id) || findCard(data, id) !== undefined;

function settleAll(problems: Problem[], board: BoardRead | undefined): Problem[] {
  return problems.flatMap((item) => {
    if (!board || !isKnown(board, item.card.id)) return item;
    const next = settleProblem(item, board.data);
    if (next === item) return item;
    return next ? { ...next, isTold: item.isTold } : [];
  });
}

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
    if (next.pending === null && next.problems.length === 0 && next.recent.length === 0)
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
    const moves = read();
    const { pending, problems } = moves;
    const isUntold = (item: Problem) =>
      !item.isTold && (mayHaveMoved(item) || item.card.id === pending?.card.id);
    const last = problems.findLast(isUntold);
    if (!last) return null;
    write({
      ...moves,
      problems: problems.map((item) => (isUntold(item) ? { ...item, isTold: true } : item)),
    });
    return { error: last.error };
  }

  return {
    queryKey,
    read,
    owns,
    tell,
    kept: () => keptIds(read()),
    /** Perpindahan sebelumnya di kartu ini masih bisa tersimpan. */
    isUncertain: (clientId: string) =>
      read().problems.some((item) => item.card.id === clientId && mayHaveMoved(item)),
    /** Kartunya tetap bisa ditemukan sesudah berpindah. Dipanggil sebelum papan dibaca ulang. */
    follow(clientId: string) {
      const moves = read();
      const recent = [clientId, ...moves.recent.filter((id) => id !== clientId)];
      write({ ...moves, recent: recent.slice(0, RECENT_LIMIT) });
    },
    /**
     * Satu perpindahan pada satu waktu. Diperiksa di sini, bukan hanya lewat tombol yang nonaktif:
     * null bila masih ada yang belum selesai, juga yang dimulai sebelum papannya ditutup.
     */
    start(card: CrmCard): symbol | null {
      const { pending, problems, recent } = read();
      if (pending) return null;
      const token = Symbol(card.id);
      const replaced = problems.find((item) => item.card.id === card.id && mayHaveMoved(item));
      write({
        pending: { token, card, wasLeft: false, replaced },
        problems: problems.filter((item) => item.card.id !== card.id && mayHaveMoved(item)),
        recent,
      });
      return token;
    },
    /** False bila catatannya sudah dibuang: hasilnya bukan lagi untuk pengguna ini. */
    fail(token: symbol, error: unknown): boolean {
      const moves = read();
      const { pending, problems } = moves;
      if (pending?.token !== token) return false;
      // Yang tidak terkirim tidak membuktikan apa pun tentang perpindahan sebelumnya.
      const problem = (isNotSent(error) && pending.replaced) || {
        ...boardProblemOf(pending.card, error, undefined),
        isTold: false,
      };
      write({ ...moves, problems: [...problems, problem] });
      return true;
    },
    /** Dipanggil sesudah papan terbaru terbaca, supaya Maju tidak ditekan dari tahap yang lama. */
    finish(token: symbol) {
      if (owns(token)) write({ ...read(), pending: null });
    },
    /** Menyesuaikan peringatan dengan papan terbaru. */
    settle(board: BoardRead | undefined) {
      if (!board) return;
      const moves = read();
      const { problems } = moves;
      const next = settleAll(problems, board);
      // Yang diarsipkan, selesai, atau tidak boleh dilihat lagi tidak diminta terus.
      const recent = moves.recent.filter((id) => !isKnown(board, id) || findCard(board.data, id));
      if (
        recent.length !== moves.recent.length ||
        next.length !== problems.length ||
        next.some((item, i) => item !== problems[i])
      )
        write({ ...moves, problems: next, recent });
    },
    /** Hasilnya sudah pasti dari jalan lain: dipindahkan dari rincian, atau diperiksa pengguna. */
    forget(clientId: string) {
      const moves = read();
      const { problems } = moves;
      if (problems.some(({ card }) => card.id === clientId))
        write({ ...moves, problems: problems.filter(({ card }) => card.id !== clientId) });
    },
    /**
     * Papannya ditutup. Peringatan yang belum pasti tetap disimpan. Yang sudah jelas dilepas, asal
     * papannya sempat tampil dan pemberitahuannya pernah disampaikan.
     */
    leave(wasShown: boolean): { error: unknown } | null {
      const { pending, problems } = read();
      write({
        recent: [],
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

export function useBoardMovesStore() {
  const client = useQueryClient();
  const authorization = useAuthorizationKey();
  return useMemo(() => boardMovesOf(client, authorization), [client, authorization]);
}

function useMoves(store: ReturnType<typeof useBoardMovesStore>): BoardMoves {
  const client = useQueryClient();
  const subscribe = useCallback(
    (notify: () => void) =>
      client.getQueryCache().subscribe(({ query }) => {
        if (query.queryKey[1] === MOVES[1]) notify();
      }),
    [client],
  );
  return useSyncExternalStore(subscribe, store.read);
}

/** Catatan untuk ditampilkan, sudah disesuaikan dengan `board`, beserta cara mengubahnya. */
export function useBoardMoves(board: BoardRead | undefined) {
  const store = useBoardMovesStore();
  const { pending, problems } = useMoves(store);
  // Selama menunggu, papannya belum tentu memuat hasilnya.
  useEffect(() => {
    if (!pending) store.settle(board);
  }, [store, board, pending]);
  return { store, pending, problems: pending ? problems : settleAll(problems, board) };
}

/** Untuk rincian klien: tindakan yang berhasil di sana menggantikan peringatan di papan. */
export const useForgetBoardProblem = () => useBoardMovesStore().forget;
/** Untuk rincian klien: kartu yang akan dipindahkan dari sana tetap bisa ditemukan di papan. */
export const useFollowOnBoard = () => useBoardMovesStore().follow;
/** Untuk rincian klien: perpindahan dari papan yang masih menunggu, di klien mana pun. */
export function usePendingMove() {
  const store = useBoardMovesStore();
  const { pending } = useMoves(store);
  /** `isWaiting` dibaca saat dipanggil, untuk penanganan yang dibuat sebelum layarnya diperbarui. */
  return { pending, isWaiting: () => store.read().pending !== null };
}
