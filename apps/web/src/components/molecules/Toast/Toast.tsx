import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

const ToastContext = createContext<(message: string) => void>(() => {});

/** Pemberitahuan singkat setelah berhasil. Kesalahan ditampilkan di tempatnya, bukan di sini. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const show = useCallback((message: string) => setToast({ message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center desktop:bottom-6"
      >
        {toast && (
          <p className="rounded-xl bg-ink px-4 py-3 text-sm text-surface shadow-float">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
