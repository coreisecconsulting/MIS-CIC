import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "./Button";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** Tampilkan hanya saat dibutuhkan: `{open && <Dialog …>}`. Tombol Esc ikut menutupnya. */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-full max-w-lg rounded-lg bg-surface p-5 text-ink backdrop:bg-ink/50 max-desktop:mb-0 max-desktop:max-w-none max-desktop:rounded-b-none"
    >
      <h2 id={titleId} className="mb-4 text-xl font-semibold">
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
