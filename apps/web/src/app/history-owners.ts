import type { QueryClient } from "@tanstack/react-query";
import type { DataRouter } from "react-router";

/** Menandai alamat yang dibuka `AccountBoundary` sendiri untuk akun baru. */
export type StartState = { startedFor?: string } | null;

/** Pemilik setiap alamat di riwayat tab ini. Null: dibuka sebelum ada akun yang diketahui. */
type HistoryOwners = {
  /** Akun yang layarnya terakhir ditampilkan. */
  account: string | null;
  owners: Map<string, string | null>;
};
const histories = new WeakMap<QueryClient, HistoryOwners>();

export function historyOwnersOf(client: QueryClient): HistoryOwners {
  const known = histories.get(client);
  if (known) return known;
  const created: HistoryOwners = { account: null, owners: new Map() };
  histories.set(client, created);
  return created;
}

/**
 * Mencatat pemilik alamat saat alamatnya masuk ke riwayat, bukan saat layarnya digambar. React bisa
 * melewati alamat yang langsung disusul alamat lain (misalnya dua klik cepat), dan alamat seperti
 * itu tetap bisa dibuka lewat tombol Kembali.
 *
 * Pemiliknya akun yang layarnya sedang tampil, bukan yang terbaru masuk: selama layar lama belum
 * dibuang, yang diklik di sana masih kehendak akun lama. Alamat yang sudah punya pemilik tidak
 * pernah berpindah tangan.
 */
export function trackHistoryOwners(router: DataRouter, client: QueryClient): void {
  const history = historyOwnersOf(client);
  const record = ({ key, state }: DataRouter["state"]["location"]) => {
    if (history.owners.has(key)) return;
    history.owners.set(key, (state as StartState)?.startedFor ?? history.account);
  };
  record(router.state.location);
  router.subscribe(({ location }) => record(location));
}

/** Akun pertama yang diketahui memiliki semua alamat yang dibuka sebelum ia dikenal. */
export function showFor(history: HistoryOwners, account: string, key: string): void {
  if (history.account === null)
    for (const [opened, owner] of history.owners)
      if (owner === null) history.owners.set(opened, account);
  history.owners.set(key, account);
  history.account = account;
}
