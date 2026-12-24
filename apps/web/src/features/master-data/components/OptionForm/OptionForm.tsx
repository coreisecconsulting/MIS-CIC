import { type CreateOption, createOptionSchema, type Option, type OptionSet } from "@cic/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { applyServerErrors } from "@/lib/form-errors";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useCreateOption, useUpdateOption } from "../../api";

type Props = {
  set: OptionSet;
  /** Nama kelompok untuk ditampilkan, misalnya "Expertise". */
  setLabel: string;
  option: Option | null;
  onClose: () => void;
};

export function OptionForm({ set, setLabel, option, onClose }: Props) {
  const create = useCreateOption();
  const update = useUpdateOption();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<CreateOption>({
    resolver: zodResolver(createOptionSchema),
    defaultValues: { set, label: option?.label ?? "" },
  });

  const submit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      if (option) {
        await update.mutateAsync({ id: option.id, label: input.label, version: option.version });
      } else {
        await create.mutateAsync(input);
      }
      toast(option ? "Perubahan disimpan." : "Pilihan ditambahkan.");
      onClose();
    } catch (error) {
      if (isActorMismatch(error)) {
        toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
        return;
      }
      setProblem(applyServerErrors(form, error));
    }
  });

  return (
    <Dialog title={option ? "Ubah pilihan" : "Tambah pilihan"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <TextField
          label="Nama"
          autoComplete="off"
          hint={`Kelompok: ${setLabel}.`}
          error={form.formState.errors.label?.message}
          {...form.register("label")}
        />
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={create.isPending || update.isPending}>
            Simpan
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
