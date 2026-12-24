import { type ReactNode, useLayoutEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ToastProvider, useToast } from "@/components/molecules/Toast";
import { useAccountId } from "@/session/private-data";

/**
 * Batas satu akun. Saat pengguna yang masuk berganti di tab lain, seluruh isinya dibuang dan dibuat
 * ulang: dialog, pilihan, isian, dan pesan milik akun lama tidak ada yang tersisa, termasuk di
 * header. Layar baru di bawah `AppLayout` ikut terlindungi tanpa melakukan apa pun.
 *
 * Alamatnya kembali ke halaman utama menu itu, karena pencarian dan data yang sedang dibuka juga
 * milik akun lama. Izin yang berubah pada akun yang sama tidak membuang apa pun di sini; itu diurus
 * `useAuthorizationKey` di fiturnya.
 */
export function AccountBoundary({ children }: { children: ReactNode }) {
  const account = useAccountId();
  const [shownFor, setShownFor] = useState(account);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const switched = account !== null && shownFor !== null && account !== shownFor;
  // `/app/konsultan/<id>` menjadi `/app/konsultan`.
  const root = pathname.split("/").slice(0, 3).join("/");
  const isAtRoot = pathname === root && search === "";

  // Sebelum layar digambar, jadi keadaan peralihannya tidak sempat terlihat.
  useLayoutEffect(() => {
    if (account === null || account === shownFor) return;
    if (switched && !isAtRoot) {
      navigate(root, { replace: true });
      return;
    }
    if (switched)
      toast("Akun yang masuk berubah. Isian yang belum disimpan dibuang.", { forAnyOwner: true });
    setShownFor(account);
  }, [account, shownFor, switched, isAtRoot, root, navigate, toast]);

  if (switched) {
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
