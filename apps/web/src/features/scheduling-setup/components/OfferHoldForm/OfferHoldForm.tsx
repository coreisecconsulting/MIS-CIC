import { type SchedulingSettings, schedulingSettingsSchema } from "@cic/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { TextField } from "@/components/molecules/FormField";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import { applyServerErrors } from "@/lib/form-errors";
import { ACTOR_MISMATCH_MESSAGE, isActorMismatch } from "@/session/private-data";
import { useSaveSettings } from "../../api";

/** Dipasang ulang dengan `key` versinya, jadi isiannya selalu mengikuti setelan terbaru. */
export function OfferHoldForm({ settings }: { settings: SchedulingSettings }) {
  const save = useSaveSettings();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<SchedulingSettings>({
    resolver: zodResolver(schedulingSettingsSchema),
    defaultValues: settings,
  });
  const { errors, isDirty } = form.formState;

  const submit = form.handleSubmit(async ({ offerHoldHours }) => {
    setProblem(null);
    try {
      await save.mutateAsync({ offerHoldHours, version: settings.version });
      if (save.isCurrent()) toast("Lama tawaran disimpan.");
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else setProblem(applyServerErrors(form, error));
    }
  });

  return (
    <Panel title="Lama tawaran">
      <form onSubmit={submit} noValidate className="grid max-w-sm gap-3">
        <TextField
          label="Batas jawaban (jam)"
          type="number"
          inputMode="numeric"
          min={1}
          max={168}
          hint="1 sampai 168 jam. Berlaku untuk tawaran berikutnya."
          error={errors.offerHoldHours && "Isi angka bulat dari 1 sampai 168."}
          {...form.register("offerHoldHours", { valueAsNumber: true })}
        />
        {problem && (
          <p role="alert" className="text-danger">
            {problem}
          </p>
        )}
        <div>
          <Button type="submit" busy={save.isPending} disabled={!isDirty}>
            Simpan
          </Button>
        </div>
      </form>
    </Panel>
  );
}
