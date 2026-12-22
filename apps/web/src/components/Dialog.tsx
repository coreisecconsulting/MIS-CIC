import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "./Button";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** Kembali ke tombol pembuka; bila tombol itu sudah hilang, ke isi utama halaman. */
function restoreFocus(opener: HTMLElement | null) {
  if (opener?.isConnected) return opener.focus();
  const main = document.querySelector("main");
  if (!main) return;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  main.focus();
}

/** Tampilkan hanya saat dibutuhkan: `{open && <Dialog …>}`. Tombol Esc ikut menutupnya. */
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
      className="m-auto w-full max-w-lg rounded-panel bg-surface p-5 text-ink shadow-panel backdrop:bg-ink/35 max-desktop:mb-0 max-desktop:max-w-none max-desktop:rounded-t-sheet max-desktop:rounded-b-none"
    >
      <h2 id={titleId} className="mb-4 text-lg font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

type ConfirmProps = {
  title: string;
  /** Jelaskan akibatnya, dan apakah bisa dibatalkan. */
  message: string;
  confirmLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog(props: ConfirmProps) {
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <p className="mb-5">{props.message}</p>
      <DialogActions onClose={props.onClose}>
        <Button variant="danger" busy={props.busy} onClick={props.onConfirm}>
          {props.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function DialogActions({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="mt-6 flex justify-end gap-3">
      <Button variant="secondary" onClick={onClose}>
        Batal
      </Button>
      {children}
    </div>
  );
}
