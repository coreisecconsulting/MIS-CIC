import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

type Owner = string | null;
type Options = {
  /** Tetap tampil walau pemiliknya berganti. Hanya untuk pesan tentang pergantian itu sendiri. */
  forAnyOwner?: boolean;
};
type ShowToast = (message: string, options?: Options) => void;
type Toast = { message: string; owner: Owner; forAnyOwner: boolean };

const ToastContext = createContext<ShowToast>(() => {});

/**
 * Pemberitahuan singkat setelah berhasil. Kesalahan ditampilkan di tempatnya, bukan di sini.
 *
 * Fungsinya terikat pada pemilik saat komponennya digambar. Jawaban yang datang sesudah pemiliknya
 * berganti tidak akan tampil.
 */
export const useToast = () => useContext(ToastContext);

/** `owner`: siapa yang sedang memakai layar. Pesan milik pemilik lama hilang saat ini berganti. */
export function ToastProvider({ owner = null, children }: { owner?: Owner; children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback<ShowToast>(
    (message, { forAnyOwner = false } = {}) => setToast({ message, owner, forAnyOwner }),
    [owner],
  );
  const isVisible = toast !== null && (toast.forAnyOwner || toast.owner === owner);

  useEffect(() => {
    if (!toast) return;
    // Milik orang lain: langsung dilepas, bukan hanya disembunyikan.
    const timer = setTimeout(() => setToast(null), isVisible ? 5000 : 0);
    return () => clearTimeout(timer);
  }, [toast, isVisible]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center desktop:bottom-6"
      >
        {isVisible && (
          <p className="rounded-xl bg-ink px-4 py-3 text-sm text-surface shadow-float">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
