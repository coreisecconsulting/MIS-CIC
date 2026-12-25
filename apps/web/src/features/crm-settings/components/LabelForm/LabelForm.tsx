import { type CrmSettings, updateCrmColumnSchema } from "@cic/contracts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { SelectField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { applyServerErrors } from "@/lib/form-errors";
import { useIsOpen } from "@/lib/use-is-open";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useChangeCrmSettings } from "../../api";

export type Editing =
  | { kind: "stage"; item: CrmSettings["stages"][number] }
  | { kind: "column"; item: CrmSettings["columns"][number] };
type Props = { editing: Editing; columns: CrmSettings["columns"]; onClose: () => void };

/** Mengganti nama tahap atau kolom, dan kolom tempat tahap itu tampil. */
export function LabelForm({ editing, columns, onClose }: Props) {
  const change = useChangeCrmSettings();
  const toast = useToast();
  const isOpen = useIsOpen();
  const [problem, setProblem] = useState<string | null>(null);
  const [isStale, setIsStale] = useState(false);
  const { kind, item } = editing;
  const savedColumn = editing.kind === "stage" ? editing.item.columnKey : null;
  const form = useForm({ defaultValues: { label: item.label, columnKey: savedColumn ?? "" } });

  const submit = form.handleSubmit(async ({ label, columnKey }) => {
    setProblem(null);
    const checked = updateCrmColumnSchema.safeParse({ version: item.version, label });
    if (!checked.success) {
      form.setError("label", { message: checked.error.issues[0]?.message ?? "Periksa namanya." });
      return;
    }
    try {
      await change.mutateAsync(
        kind === "stage"
          ? {
              kind,
              key: item.key,
              input: { ...checked.data, columnKey: savedColumn === null ? null : columnKey },
            }
          : { kind, key: item.key, input: checked.data },
      );
      if (!change.isCurrent()) return;
      toast("Perubahan disimpan.");
      // Formulir lain mungkin sudah dibuka menggantikan yang ini.
      if (isOpen.current) onClose();
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (!change.isCurrent()) return;
      else if (!isOpen.current)
        toast(`Perubahan "${item.label}" belum pasti tersimpan. Periksa daftarnya.`);
      else if (error instanceof ApiError && error.code === "STALE_VERSION") setIsStale(true);
      else setProblem(applyServerErrors(form, error));
    }
  });

  return (
    <Dialog title={kind === "stage" ? "Ubah tahap" : "Ubah kolom papan"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <TextField
          label="Nama"
          autoComplete="off"
          hint="Hanya nama yang tampil. Aturan perpindahan tahap tidak berubah."
          error={form.formState.errors.label?.message}
          {...form.register("label")}
        />
        {savedColumn !== null && (
          <SelectField
            label="Kolom papan"
            choices={columns.map(({ key, label }) => ({ value: key, label }))}
            error={form.formState.errors.columnKey?.message}
            {...form.register("columnKey")}
          />
        )}
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        {isStale && (
          <p role="alert" className="text-danger">
            Belum disimpan: sudah diubah orang lain. Tutup, lalu buka lagi untuk melihat data
            terbaru.
          </p>
        )}
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={change.isPending} disabled={isStale}>
            Simpan
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
