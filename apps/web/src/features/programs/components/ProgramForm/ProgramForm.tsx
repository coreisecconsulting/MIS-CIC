import {
  type CreateProgram,
  createProgramSchema,
  type Program,
  serviceIconSchema,
} from "@cic/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { SelectField, TextAreaField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { applyServerErrors } from "@/lib/form-errors";
import { serviceIcons } from "@/lib/service-icons";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useCreateProgram, useUpdateProgram } from "../../api";

const icons = serviceIconSchema.options.map((value) => ({
  value,
  label: serviceIcons[value].label,
}));

/** Bawaannya tertutup: layanan baru tidak langsung terlihat orang luar. */
const empty: CreateProgram = {
  name: "",
  summary: "",
  icon: "briefcase",
  isPublic: false,
  isRequestable: false,
};

export function ProgramForm({
  program,
  onClose,
}: {
  program: Program | null;
  onClose: () => void;
}) {
  const create = useCreateProgram();
  const update = useUpdateProgram();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<CreateProgram>({
    resolver: zodResolver(createProgramSchema),
    defaultValues: program
      ? {
          name: program.name,
          summary: program.summary ?? "",
          icon: program.icon,
          isPublic: program.isPublic,
          isRequestable: program.isRequestable,
        }
      : empty,
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      if (program) await update.mutateAsync({ id: program.id, ...input, version: program.version });
      else await create.mutateAsync(input);
      toast(program ? "Perubahan disimpan." : "Layanan ditambahkan.");
      onClose();
    } catch (error) {
      if (isActorMismatch(error)) {
        toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
        return;
      }
      setProblem(applyServerErrors(form, error));
    }
  });

  const checkbox = (field: "isPublic" | "isRequestable", label: string) => (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" className="size-5 shrink-0 accent-brand" {...form.register(field)} />
      {label}
    </label>
  );

  return (
    <Dialog title={program ? "Ubah layanan" : "Tambah layanan"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        <TextField
          label="Nama"
          autoComplete="off"
          error={errors.name?.message}
          {...form.register("name")}
        />
        <TextAreaField
          label="Keterangan"
          hint="Boleh kosong. Tampil di bawah nama layanan di halaman depan."
          error={errors.summary?.message}
          {...form.register("summary")}
        />
        <SelectField
          label="Ikon"
          choices={icons}
          error={errors.icon?.message}
          {...form.register("icon")}
        />
        <fieldset>
          <legend className="mb-1 font-medium">Dipakai di</legend>
          {checkbox("isPublic", "Tampil di halaman depan")}
          {checkbox("isRequestable", "Bisa diajukan member")}
        </fieldset>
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
