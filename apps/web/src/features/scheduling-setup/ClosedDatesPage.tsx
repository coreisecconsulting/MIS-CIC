import { type ClosedDate, closedDateSchema } from "@cic/contracts";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarOff, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { TextField } from "@/components/molecules/FormField";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog, Dialog, DialogActions } from "@/components/organisms/Dialog";
import { formatDay, todayInWib } from "@/lib/calendar-day";
import { applyServerErrors } from "@/lib/form-errors";
import {
  ACTOR_MISMATCH_MESSAGE,
  isActorMismatch,
  useAuthorizationKey,
} from "@/session/private-data";
import { useCan } from "@/session/session";
import { useAddClosedDate, useClosedDates, useRemoveClosedDate } from "./api";

/** Tanggal tutup lembaga. Mengalahkan semua jadwal konsultan. */
export default function ClosedDatesPage() {
  const authorization = useAuthorizationKey();
  return <ClosedDates key={authorization} />;
}

function ClosedDates() {
  const dates = useClosedDates();
  const remove = useRemoveClosedDate();
  const toast = useToast();
  const canChange = useCan()("scheduling.needs.manage", "all");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ClosedDate | null>(null);

  async function confirm() {
    if (!removing || remove.isPending) return;
    try {
      await remove.mutateAsync(removing.closedOn);
      if (remove.isCurrent()) toast("Tanggal tutup dihapus.");
    } catch (error) {
      // Galat lain tampil di atas daftar lewat `remove.error`.
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
    }
    setRemoving(null);
  }

  return (
    <>
      <PageHeader
        title="Tanggal Tutup"
        description="Tanggal tanpa layanan untuk semua konsultan, menurut WIB. Sesi baru tidak bisa dijadwalkan di tanggal ini."
        actions={
          canChange && (
            <Button
              onClick={() => {
                remove.reset();
                setAdding(true);
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
              Tambah tanggal
            </Button>
          )
        }
      />
      {remove.error && <ErrorNotice error={remove.error} />}
      {dates.isPending && <LoadingSkeleton label="Memuat tanggal tutup…" rows={4} />}
      {dates.isError && <ErrorNotice error={dates.error} onRetry={() => dates.refetch()} />}
      {dates.data?.length === 0 && (
        <EmptyState icon={CalendarOff} title="Belum ada tanggal tutup mulai hari ini" />
      )}
      {dates.data && dates.data.length > 0 && (
        <Panel>
          <ul className="divide-y divide-line">
            {dates.data.map((date) => (
              <li
                key={date.closedOn}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{formatDay(date.closedOn)}</p>
                  <p className="text-sm text-ink-soft">{date.label}</p>
                </div>
                {canChange && (
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Hapus tanggal tutup ${formatDay(date.closedOn)}`}
                    disabled={remove.isPending}
                    onClick={() => {
                      remove.reset();
                      setRemoving(date);
                    }}
                  >
                    Hapus
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {adding && <ClosedDateForm onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          title="Hapus tanggal tutup?"
          message={`${formatDay(removing.closedOn)}, ${removing.label}. Jadwal konsultan di tanggal itu berlaku lagi.`}
          confirmLabel="Hapus"
          busy={remove.isPending}
          onConfirm={confirm}
          onClose={() => {
            if (!remove.isPending) setRemoving(null);
          }}
        />
      )}
    </>
  );
}

function ClosedDateForm({ onClose }: { onClose: () => void }) {
  const add = useAddClosedDate();
  const toast = useToast();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<ClosedDate>({
    resolver: zodResolver(closedDateSchema),
    defaultValues: { closedOn: "", label: "" },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    setProblem(null);
    try {
      await add.mutateAsync(input);
      if (!add.isCurrent()) return;
      toast("Tanggal tutup ditambahkan.");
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
    <Dialog title="Tambah tanggal tutup" onClose={onClose}>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <TextField
          label="Tanggal"
          type="date"
          min={todayInWib()}
          error={errors.closedOn?.message}
          {...form.register("closedOn")}
        />
        <TextField
          label="Keterangan"
          autoComplete="off"
          hint="Misalnya nama hari liburnya."
          error={errors.label?.message}
          {...form.register("label")}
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
