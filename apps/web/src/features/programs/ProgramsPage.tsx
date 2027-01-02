import type { Program } from "@cic/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useMoveProgram, usePrograms, useUpdateProgram } from "./api";
import { ProgramForm } from "./components/ProgramForm";
import { ProgramTable } from "./components/ProgramTable";

export default function ProgramsPage() {
  const programs = usePrograms();
  const move = useMoveProgram();
  const toggle = useUpdateProgram();
  const toast = useToast();
  const [editing, setEditing] = useState<Program | "new" | null>(null);
  const [disabling, setDisabling] = useState<Program | null>(null);

  /** Galat selain pergantian akun tampil di atas tabel. */
  async function announce(write: Promise<unknown>, message: string) {
    try {
      await write;
      toast(message);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
    }
  }

  async function setActive({ id, version }: Program, isActive: boolean) {
    await announce(
      toggle.mutateAsync({ id, isActive, version }),
      isActive ? "Layanan diaktifkan." : "Layanan dinonaktifkan.",
    );
    setDisabling(null);
  }

  return (
    <>
      <PageHeader
        title="Master Layanan"
        description="Satu daftar untuk halaman depan, formulir pengajuan, dan daftar pengajuan. Layanan lama dinonaktifkan, tidak dihapus."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            Tambah layanan
          </Button>
        }
      />
      {toggle.error && <ErrorNotice error={toggle.error} />}
      {move.error && <ErrorNotice error={move.error} />}
      <ProgramTable
        query={programs}
        busy={move.isPending || toggle.isPending}
        onMove={({ id, version }, direction) =>
          void announce(move.mutateAsync({ id, version, direction }), "Urutan layanan disimpan.")
        }
        onEdit={setEditing}
        onToggle={(program) =>
          program.isActive ? setDisabling(program) : void setActive(program, true)
        }
      />
      {editing && (
        <ProgramForm
          program={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {disabling && (
        <ConfirmDialog
          title={`Nonaktifkan ${disabling.name}?`}
          message="Layanan ini hilang dari halaman depan dan formulir pengajuan. Pengajuan lama tetap menampilkannya, dan Anda bisa mengaktifkannya kembali."
          confirmLabel="Nonaktifkan"
          busy={toggle.isPending}
          onConfirm={() => void setActive(disabling, false)}
          onClose={() => setDisabling(null)}
        />
      )}
    </>
  );
}
