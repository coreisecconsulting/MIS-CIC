import {
  type CreateDateException,
  createDateExceptionSchema,
  type MyAvailabilityResponse,
} from "@cic/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { FieldRow, SelectField, TextField } from "@/components/molecules/FormField";
import { useToast } from "@/components/molecules/Toast";
import { Dialog, DialogActions } from "@/components/organisms/Dialog";
import { todayInWib } from "@/lib/calendar-day";
import { applyServerErrors } from "@/lib/form-errors";
import { shiftHours } from "@/lib/shifts";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useAddException } from "../../api";

const kinds = [
  { value: "unavailable", label: "Cuti, tidak bisa menerima sesi" },
  { value: "available", label: "Buka khusus, di luar jadwal mingguan" },
];

type Props = { availability: MyAvailabilityResponse["data"]; onClose: () => void };

export function ExceptionForm({ availability, onClose }: Props) {
  const add = useAddException();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const today = todayInWib();
  const form = useForm<CreateDateException>({
    resolver: zodResolver(createDateExceptionSchema),
    defaultValues: { kind: "unavailable", startsOn: "", endsOn: "", shiftId: undefined },
  });
  const { errors } = form.formState;
  const shifts = [
    { value: "", label: "Sepanjang hari" },
    ...availability.shifts
      .filter(({ isActive }) => isActive)
      .map((shift) => ({
        value: shift.id,
        label: `${shift.name}, ${shiftHours(shift, availability.timeZone)}`,
      })),
  ];

  const submit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      await add.mutateAsync(input);
      if (!add.isCurrent()) return;
      toast(input.kind === "unavailable" ? "Cuti disimpan." : "Buka khusus disimpan.");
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
    <Dialog title="Tambah tanggal" onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <SelectField
          label="Jenis"
          choices={kinds}
          hint="Alasan cuti tidak perlu ditulis."
          error={errors.kind?.message}
          {...form.register("kind")}
        />
        <FieldRow>
          <TextField
            label="Mulai"
            type="date"
            min={today}
            error={errors.startsOn?.message}
            {...form.register("startsOn")}
          />
          <TextField
            label="Sampai"
            type="date"
            min={today}
            hint="Isi tanggal yang sama untuk satu hari."
            error={errors.endsOn?.message}
            {...form.register("endsOn")}
          />
        </FieldRow>
        <SelectField
          label="Waktu"
          choices={shifts}
          error={errors.shiftId?.message}
          {...form.register("shiftId", { setValueAs: (value: string) => value || undefined })}
        />
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <DialogActions onClose={onClose}>
          <Button type="submit" busy={add.isPending}>
            Simpan
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
