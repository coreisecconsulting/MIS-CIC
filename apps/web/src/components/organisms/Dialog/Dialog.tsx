import { type ReactNode, useEffect, useId, useRef } from "react";

type Props = { title: string; onClose: () => void; children: ReactNode };

/**
 * Kembali ke tombol pembuka. Bila tombol itu sudah hilang, dinonaktifkan, atau tersembunyi,
 * `focus()` diam-diam gagal dan fokus jatuh ke `body`; karena itu hasilnya diperiksa, lalu
 * fokus dipindah ke isi utama halaman.
 */
function restoreFocus(opener: HTMLElement | null) {
  if (opener?.isConnected) opener.focus();
  if (opener && document.activeElement === opener) return;
  const main = document.querySelector("main");
  if (!main) return;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  main.focus();
}

/**
 * Tampilkan hanya saat dibutuhkan: `{open && <Dialog …>}`. Tombol Esc ikut menutupnya. Di HP
 * dialog menjadi lembar bawah; jarak bawahnya ditambah area aman (garis beranda iPhone).
 */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    // Dialog dilepas dari halaman sebelum close(), jadi browser tidak sempat mengembalikan fokus.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      restoreFocus(opener);
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-full max-w-lg rounded-panel bg-surface p-5 text-ink shadow-panel backdrop:bg-ink/35 max-desktop:mb-0 max-desktop:max-w-none max-desktop:rounded-t-sheet max-desktop:rounded-b-none max-desktop:pb-[calc(--spacing(5)+env(safe-area-inset-bottom))]"
    >
      <h2 id={titleId} className="mb-4 text-lg font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
