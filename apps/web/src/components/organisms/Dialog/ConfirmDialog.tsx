import { Button } from "@/components/atoms/Button";
import { Dialog } from "./Dialog";
import { DialogActions } from "./DialogActions";

type ConfirmProps = {
  title: string;
  /** Jelaskan akibatnya, dan apakah bisa dibatalkan. */
  message: string;
  confirmLabel: string;
  /** Merah untuk tindakan yang menyembunyikan atau mencabut; `primary` untuk yang memulihkan. */
  variant?: "danger" | "primary";
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog(props: ConfirmProps) {
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <p className="mb-5">{props.message}</p>
      <DialogActions onClose={props.onClose}>
        <Button variant={props.variant ?? "danger"} busy={props.busy} onClick={props.onConfirm}>
          {props.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
