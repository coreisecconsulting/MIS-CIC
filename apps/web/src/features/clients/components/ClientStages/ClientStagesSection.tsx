import { useId } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { useClientStages } from "../../api";
import { StageHistory } from "./StageHistory";
import { StageMover } from "./StageMover";
import type { StageDraft } from "./stage-draft";

type Props = {
  clientId: string;
  draft: StageDraft;
  onDraft: (change: Partial<StageDraft>) => void;
};

/** Pindah tahap dan riwayatnya, di panel rincian yang sudah terikat pada akun dan kliennya. */
export function ClientStagesSection({ clientId, draft, onDraft }: Props) {
  const stages = useClientStages(clientId);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="mt-5">
      <h4 id={titleId} className="mb-2.5 font-display font-bold text-brand">
        Tahap klien
      </h4>
      {/* Di sini, bukan di dalam formulir: tetap tampil bila tidak ada lagi tujuan yang boleh. */}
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
      {stages.isPending && <LoadingSkeleton label="Memuat riwayat tahap…" rows={3} />}
      {stages.isError && <ErrorNotice error={stages.error} onRetry={() => stages.refetch()} />}
      {stages.isSuccess && (
        <>
          <StageMover clientId={clientId} stages={stages.data} draft={draft} onDraft={onDraft} />
          <StageHistory history={stages.data.history} />
        </>
      )}
    </section>
  );
}
