import { useId, useState } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { useClientStages } from "../../api";
import { StageHistory } from "./StageHistory";
import { StageMover } from "./StageMover";

type Props = {
  clientId: string;
  /** Dipanggil saat perpindahan dimulai, untuk menghapus pesan lama di atas panel. */
  onStart: () => void;
};

/** Pindah tahap dan riwayatnya, di panel rincian yang sudah terikat pada akun dan kliennya. */
export function ClientStagesSection({ clientId, onStart }: Props) {
  const stages = useClientStages(clientId);
  const titleId = useId();
  /** Di sini, bukan di atas panel, supaya terlihat di dekat tombolnya. */
  const [message, setMessage] = useState<string | null>(null);
  return (
    <section aria-labelledby={titleId} className="mt-5">
      <h4 id={titleId} className="mb-2.5 font-display font-bold text-brand">
        Tahap klien
      </h4>
      {stages.isPending && <LoadingSkeleton label="Memuat riwayat tahap…" rows={3} />}
      {stages.isError && <ErrorNotice error={stages.error} onRetry={() => stages.refetch()} />}
      {stages.isSuccess && (
        <>
          {message && (
            <p role="status" className="mb-3 rounded-control bg-brand-soft px-3 py-2 text-brand">
              {message}
            </p>
          )}
          <StageMover
            clientId={clientId}
            stages={stages.data}
            onMessage={(text) => {
              onStart();
              setMessage(text);
            }}
          />
          <StageHistory history={stages.data.history} />
        </>
      )}
    </section>
  );
}
