import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ToastProvider, useToast } from "@/components/molecules/Toast";
import { useAccountId } from "@/session/private-data";

/** Akun terakhir yang ditampilkan, dan pemilik setiap alamat di riwayat tab ini. */
type History = { account: string | null; owners: Map<string, string> };
// Di luar komponen, karena halaman masuk membuang `AppLayout` sedangkan riwayat tabnya tetap ada.
const histories = new WeakMap<QueryClient, History>();
function historyOf(client: QueryClient): History {
  const known = histories.get(client);
  if (known) return known;
  const created: History = { account: null, owners: new Map() };
  histories.set(client, created);
  return created;
}

/** Menandai alamat yang dibuka oleh batas ini sendiri untuk akun baru. */
type StartState = { startedFor?: string } | null;

/**
 * Batas satu akun. Saat pengguna yang masuk berganti di tab lain, seluruh isinya dibuang dan dibuat
 * ulang: dialog, pilihan, isian, dan pesan milik akun lama tidak ada yang tersisa, termasuk di
 * header. Layar baru di bawah `AppLayout` ikut terlindungi tanpa melakukan apa pun.
 *
 * Alamatnya selalu dimulai ulang dari halaman utama menu itu, karena pencarian dan data yang sedang
 * dibuka juga milik akun lama. Perpindahan halaman yang dimulai akun lama bisa selesai belakangan,
 * jadi isinya baru tampil di alamat yang dibuka batas ini sendiri. Tombol Kembali ke alamat akun
 * lama juga berakhir di halaman utama menunya.
 *
 * Izin yang berubah pada akun yang sama tidak membuang apa pun di sini; itu diurus
 * `useAuthorizationKey` di fiturnya.
 */
export function AccountBoundary({ children }: { children: ReactNode }) {
  const account = useAccountId();
  const history = historyOf(useQueryClient());
  const [shownFor, setShownFor] = useState(history.account);
  const { key, pathname, state } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const owner = history.owners.get(key) ?? (state as StartState)?.startedFor;
  const isFirst = shownFor === null;
  const isOwn = isFirst || (owner === undefined ? shownFor === account : owner === account);

  // Sebelum layar digambar, jadi keadaan peralihannya tidak sempat terlihat.
  useLayoutEffect(() => {
    if (account === null) return;
    if (!isOwn) {
      // `/app/konsultan/<id>` menjadi `/app/konsultan`.
      const root = pathname.split("/").slice(0, 3).join("/");
      navigate(root, { replace: true, state: { startedFor: account } satisfies StartState });
      return;
    }
    history.owners.set(key, account);
    history.account = account;
    if (shownFor === account) return;
    if (!isFirst)
      toast("Akun yang masuk berubah. Isian yang belum disimpan dibuang.", { forAnyOwner: true });
    setShownFor(account);
  }, [account, isOwn, isFirst, key, pathname, history, shownFor, navigate, toast]);

  // `shownFor` ikut diperiksa supaya isi akun lama selalu dibuang sebelum isi akun baru dibuat.
  if (account !== null && !isFirst && (!isOwn || shownFor !== account)) {
    return (
      <p role="status" className="p-6">
        Memuat…
      </p>
    );
  }
  return children;
}

/** Pemberitahuan milik satu akun tidak pernah tampil di akun lain. */
export function AccountToasts({ children }: { children: ReactNode }) {
  return <ToastProvider owner={useAccountId()}>{children}</ToastProvider>;
}
