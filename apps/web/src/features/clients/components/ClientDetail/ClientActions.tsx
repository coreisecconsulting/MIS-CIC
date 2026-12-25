import type { ClientDetail } from "@cic/contracts";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { useIsOpen } from "@/lib/use-is-open";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useChangeClient } from "../../api";
import { useForgetBoardProblem } from "../../board-moves";
import { problemAfterLeaving, problemOf } from "../../write-problems";

type Props = {
  client: ClientDetail;
  /** Null bila pengguna tidak boleh mengubah. */
  onEdit: (() => void) | null;
  canArchive: boolean;
  onMessage: (message: string | null) => void;
};

/** Ubah, arsipkan, dan pulihkan. Klien terarsip hanya bisa dipulihkan. */
export function ClientActions({ client, onEdit, canArchive, onMessage }: Props) {
  const { id, version, groups } = client;
  const change = useChangeClient(id);
  const toast = useToast();
  const isOpen = useIsOpen();
  const forgetBoardProblem = useForgetBoardProblem();
  const [confirming, setConfirming] = useState<"archive" | "restore" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const isArchived = groups.origin?.archivedAt != null;
  const name = groups.summary?.businessName ?? "klien ini";
  const close = () => !change.isPending && setConfirming(null);

  async function run(kind: "archive" | "restore", done: string) {
    onMessage(null);
    setProblem(null);
    try {
      await change.mutateAsync({ kind, version });
      if (!change.isCurrent()) return;
      forgetBoardProblem(id);
      if (isOpen.current) onMessage(done);
      else toast(done);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (!change.isCurrent()) return;
      else if (isOpen.current) setProblem(problemOf(error));
      else toast(problemAfterLeaving(error));
    }
    setConfirming(null);
  }

  if (!canArchive && (isArchived || !onEdit)) return null;
  return (
    <section aria-label="Kelola klien" className="mt-5 grid gap-3">
      {problem && (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        {!isArchived && onEdit && (
          <Button
            disabled={change.isPending}
            onClick={() => {
              setProblem(null);
              onEdit();
            }}
          >
            Ubah
          </Button>
        )}
        {canArchive && (
          <Button
            variant={isArchived ? "primary" : "secondary"}
            disabled={change.isPending}
            onClick={() => setConfirming(isArchived ? "restore" : "archive")}
          >
            {isArchived ? "Pulihkan" : "Arsipkan"}
          </Button>
        )}
      </div>
      {confirming === "archive" && (
        <ConfirmDialog
          title={`Arsipkan ${name}?`}
          message={`${groups.origin?.status === "active" ? "Klien ini sedang didampingi. " : ""}Arsip dipakai untuk data yang salah atau ganda, bukan untuk klien yang tidak lanjut. Klien disembunyikan dari daftar dan tidak bisa diubah sampai dipulihkan. Tahap dan riwayatnya tetap.`}
          confirmLabel="Arsipkan"
          busy={change.isPending}
          onClose={close}
          onConfirm={() => run("archive", "Klien diarsipkan.")}
        />
      )}
      {confirming === "restore" && (
        <ConfirmDialog
          title={`Pulihkan ${name}?`}
          message="Klien kembali tampil di daftar dan bisa diubah lagi, di tahap yang sama seperti sebelum diarsipkan."
          confirmLabel="Pulihkan"
          variant="primary"
          busy={change.isPending}
          onClose={close}
          onConfirm={() => run("restore", "Klien dipulihkan.")}
        />
      )}
    </section>
  );
}
