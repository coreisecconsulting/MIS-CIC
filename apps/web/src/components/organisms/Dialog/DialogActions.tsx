import type { ReactNode } from "react";
import { Button } from "@/components/atoms/Button";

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
