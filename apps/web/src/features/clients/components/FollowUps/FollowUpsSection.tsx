import { useId } from "react";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { useClientFollowUps } from "../../api";
import { formatDay } from "../../labels";
import { FollowUpBadge } from "../FollowUpBadge";
import { FollowUpForm } from "./FollowUpForm";
import { FollowUpHistory } from "./FollowUpHistory";
import type { FollowUpDraft } from "./follow-up-draft";

type Props = {
  clientId: string;
  draft: FollowUpDraft;
  onDraft: (change: Partial<FollowUpDraft>) => void;
};

/** Follow up klien di panel rincian. Hanya dipasang untuk yang boleh melihat catatan klien. */
export function FollowUpsSection({ clientId, draft, onDraft }: Props) {
  const followUps = useClientFollowUps(clientId);
  const titleId = useId();
  const { marker, active, history = [], form, today = "" } = followUps.data ?? {};
  const stopped = !active && history[0]?.state === "stopped" ? history[0] : null;
  const canPlan = Boolean(form && marker);
  const target = active?.id ?? "new";
  const isOpen = draft.openFor === target;

  /** Jadwal lama hanya diusulkan. Baru berlaku lagi sesudah disimpan pengguna. */
  const start = () =>
    onDraft({
      openFor: target,
      message: null,
      problem: null,
      errors: {},
      ...(stopped && {
        dueOn: stopped.dueOn >= today ? stopped.dueOn : "",
        picUserId: form?.pics.some(({ id }) => id === stopped.pic.id) ? stopped.pic.id : null,
      }),
    });

  return (
    <section aria-labelledby={titleId} className="mt-5">
      <h4 id={titleId} className="mb-2.5 font-display font-bold text-brand">
        Follow up
      </h4>
      {draft.message && (
        <p role="status" className="mb-3 rounded-control bg-brand-soft px-3 py-2 text-brand">
          {draft.message}
        </p>
      )}
      {draft.problem && (
        <p role="alert" className="mb-3 text-danger">
          {draft.problem}
        </p>
      )}
      {followUps.isPending && <LoadingSkeleton label="Memuat follow up…" rows={2} />}
      {followUps.isError && (
        <ErrorNotice error={followUps.error} onRetry={() => followUps.refetch()} />
      )}
      {followUps.isSuccess && (
        <>
          {marker ? (
            <FollowUpBadge marker={marker} />
          ) : (
            <p className="text-ink-soft">Klien ini tidak sedang berjalan.</p>
          )}
          {active && (
            <p className="mt-1.5 text-small text-ink-soft">
              Jatuh tempo {formatDay(active.dueOn)}. PIC {active.pic.label}. Dijadwalkan oleh{" "}
              {active.createdBy}.
            </p>
          )}
          {marker && stopped && (
            <p className="mt-1.5 text-small text-ink-soft">
              Jadwal {formatDay(stopped.dueOn)} dihentikan saat klien ini berhenti, dan tidak aktif
              lagi dengan sendirinya.
            </p>
          )}
          {canPlan && !isOpen && (
            <Button variant="secondary" size="sm" className="mt-3" onClick={start}>
              {active ? "Selesaikan follow up" : "Jadwalkan follow up"}
            </Button>
          )}
          {canPlan && isOpen && form && (
            <FollowUpForm
              key={target}
              clientId={clientId}
              activeId={active?.id ?? null}
              form={form}
              today={today}
              draft={draft}
              onDraft={onDraft}
            />
          )}
          <FollowUpHistory history={history} />
        </>
      )}
    </section>
  );
}
