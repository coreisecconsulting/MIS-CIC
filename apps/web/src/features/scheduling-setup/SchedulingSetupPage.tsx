import type { ConsultationShift } from "@cic/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { useToast } from "@/components/molecules/Toast";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { shiftHours, weekdayNames } from "@/lib/shifts";
import {
  ACTOR_MISMATCH_MESSAGE,
  isActorMismatch,
  useAuthorizationKey,
} from "@/session/private-data";
import { useSchedulingSetup, useUpdateShift } from "./api";
import { OfferHoldForm } from "./components/OfferHoldForm";
import { ShiftForm } from "./components/ShiftForm";

/** Shift, hari berlakunya, dan lama tawaran. Hanya Super Admin. */
export default function SchedulingSetupPage() {
  const authorization = useAuthorizationKey();
  return <SchedulingSetup key={authorization} />;
}

function SchedulingSetup() {
  const setup = useSchedulingSetup();
  return (
    <>
      <PageHeader
        title="Setelan Penjadwalan"
        description="Shift yang bisa dipilih konsultan dan lama tawaran jadwal. Sesi yang sudah ada tidak berubah."
      />
      {setup.isPending && <LoadingSkeleton label="Memuat setelan penjadwalan…" rows={8} />}
      {setup.isError && <ErrorNotice error={setup.error} onRetry={() => setup.refetch()} />}
      {setup.data && (
        <div className="grid max-w-3xl gap-4">
          <Shifts shifts={setup.data.shifts} />
          <OfferHoldForm key={setup.data.settings.version} settings={setup.data.settings} />
        </div>
      )}
    </>
  );
}

function Shifts({ shifts }: { shifts: readonly ConsultationShift[] }) {
  const [editing, setEditing] = useState<ConsultationShift | "new" | null>(null);
  const [disabling, setDisabling] = useState<ConsultationShift | null>(null);
  const update = useUpdateShift();
  const toast = useToast();

  async function setActive({ id, version }: ConsultationShift, isActive: boolean) {
    try {
      await update.mutateAsync({ id, version, isActive });
      if (update.isCurrent()) toast(isActive ? "Shift diaktifkan." : "Shift dinonaktifkan.");
    } catch (error) {
      // Galat lain tampil di atas daftar lewat `update.error`.
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
    }
    setDisabling(null);
  }

  return (
    <Panel
      title="Shift"
      actions={
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" className="size-4" />
          Tambah shift
        </Button>
      }
    >
      <p className="mb-3 text-sm text-ink-soft">
        Jam shift tidak bisa diubah. Nonaktifkan shift lama, lalu buat yang baru.
      </p>
      {update.error && <ErrorNotice error={update.error} />}
      <ul className="divide-y divide-line">
        {shifts.map((shift) => (
          <li key={shift.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {shift.name} <StatusBadge active={shift.isActive} />
              </p>
              <p className="text-sm text-ink-soft">
                {shiftHours(shift, "WIB")} · {weekdayNames(shift.weekdays)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Ubah ${shift.name}`}
                onClick={() => setEditing(shift)}
              >
                Ubah
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`${shift.isActive ? "Nonaktifkan" : "Aktifkan"} ${shift.name}`}
                disabled={update.isPending}
                onClick={() => (shift.isActive ? setDisabling(shift) : setActive(shift, true))}
              >
                {shift.isActive ? "Nonaktifkan" : "Aktifkan"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <ShiftForm shift={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
      {disabling && (
        <ConfirmDialog
          title={`Nonaktifkan ${disabling.name}?`}
          message="Konsultan tidak bisa memilih shift ini lagi, dan pilihan mereka di shift ini tidak dipakai. Sesi yang sudah ada tetap berjalan. Anda bisa mengaktifkannya kembali."
          confirmLabel="Nonaktifkan"
          busy={update.isPending}
          onConfirm={() => setActive(disabling, false)}
          onClose={() => setDisabling(null)}
        />
      )}
    </Panel>
  );
}
