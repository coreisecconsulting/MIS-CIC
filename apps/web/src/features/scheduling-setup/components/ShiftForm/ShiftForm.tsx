import { type ConsultationShift, type CreateShift, createShiftSchema } from "@cic/contracts";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { CheckboxGroup, FieldRow, SelectField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { applyServerErrors } from "@/lib/form-errors";
import { clock, shiftHours, WEEKDAYS } from "@/lib/shifts";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useCreateShift, useUpdateShift } from "../../api";

const halfHours = (from: number, to: number) =>
  Array.from({ length: (to - from) / 30 + 1 }, (_, index) => from + index * 30).map((minute) => ({
    value: String(minute),
    label: clock(minute),
  }));
const starts = halfHours(0, 1410);
const ends = halfHours(30, 1440);
const days = WEEKDAYS.map(({ value, label }) => ({ value: String(value), label }));

/** Kotak centang di browser selalu berisi teks, jadi diubah ke angka sebelum diperiksa. */
type Values = Omit<CreateShift, "weekdays"> & { weekdays: string[] };

type Props = { shift: ConsultationShift | null; onClose: () => void };

export function ShiftForm({ shift, onClose }: Props) {
  const create = useCreateShift();
  const update = useUpdateShift();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<Values>({
    defaultValues: {
      name: shift?.name ?? "",
      startMinute: shift?.startMinute ?? 420,
      endMinute: shift?.endMinute ?? 540,
      weekdays: (shift?.weekdays ?? WEEKDAYS.map(({ value }) => value)).map(String),
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setProblem(null);
    const parsed = createShiftSchema.safeParse({
      ...values,
      weekdays: values.weekdays.map(Number),
    });
    if (!parsed.success) {
      for (const { path, message } of parsed.error.issues)
        form.setError(path[0] as keyof Values, { message }, { shouldFocus: true });
      return;
    }
    const input = parsed.data;
    try {
      if (shift) {
        const { name, weekdays } = input;
        await update.mutateAsync({ id: shift.id, version: shift.version, name, weekdays });
      } else {
        await create.mutateAsync(input);
      }
      toast(shift ? "Perubahan disimpan." : "Shift ditambahkan.");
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
    <Dialog title={shift ? "Ubah shift" : "Tambah shift"} onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <TextField
          label="Nama"
          autoComplete="off"
          error={errors.name?.message}
          {...form.register("name")}
        />
        {shift ? (
          <p className="text-sm text-ink-soft">
            Jam: {shiftHours(shift, "WIB")}, tidak bisa diubah.
          </p>
        ) : (
          <FieldRow>
            <SelectField
              label="Mulai (WIB)"
              choices={starts}
              error={errors.startMinute?.message}
              {...form.register("startMinute", { valueAsNumber: true })}
            />
            <SelectField
              label="Selesai (WIB)"
              choices={ends}
              error={errors.endMinute?.message}
              {...form.register("endMinute", { valueAsNumber: true })}
            />
          </FieldRow>
        )}
        <CheckboxGroup
          label="Hari berlaku"
          choices={days}
          error={errors.weekdays?.message}
          {...form.register("weekdays")}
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
