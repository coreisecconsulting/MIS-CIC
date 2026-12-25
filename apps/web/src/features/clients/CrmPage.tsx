import type { CrmBoard, CrmCard } from "@cic/contracts";
import { ChartNoAxesColumn, UserPlus } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { StatCard } from "@/components/molecules/StatCard";
import { useToast } from "@/components/molecules/Toast";
import { KanbanBoard } from "@/components/organisms/KanbanBoard";
import { useIsOpen } from "@/lib/use-is-open";
import {
  ACTOR_MISMATCH_MESSAGE,
  isActorMismatch,
  useAccountNavigate,
  useAuthorizationKey,
  useRecoveryKey,
} from "@/session/private-data";
import { useAdvanceClient, useCrmBoard, useRefreshBoard } from "./api";
import { type BoardProblem, boardProblemOf, findCard, settleProblem } from "./board-problem";
import { ClientDetailPanel } from "./components/ClientDetail";
import { CrmCardContent } from "./components/CrmCardContent";
import { problemAfterLeaving } from "./write-problems";

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
/**
 * Tanpa klien sama sekali tampil tanda pisah, bukan 0% (PHASE_4_PLAN 2E). Pembulatan tidak pernah
 * menyebut 0% atau 100% bila sebenarnya bukan.
 */
function conversionOf({ reached, total }: CrmBoard["figures"]["agreement"]): string {
  if (total === 0) return "–";
  const isPartial = reached > 0 && reached < total;
  const share = reached / total;
  return percent.format(isPartial ? Math.min(0.999, Math.max(0.001, share)) : share);
}

/** Papan klien berjalan. Rinciannya dibuka di atas papan lewat `/app/crm/:id`. */
export default function CrmPage() {
  const recovery = useRecoveryKey();
  const authorization = useAuthorizationKey();
  return <CrmScreen key={`${recovery} ${authorization}`} />;
}

function CrmScreen() {
  const { id } = useParams();
  const navigate = useAccountNavigate();
  const authorization = useAuthorizationKey();
  const board = useCrmBoard();
  const refreshBoard = useRefreshBoard();
  const advance = useAdvanceClient();
  const toast = useToast();
  const isOpen = useIsOpen();
  const [movingId, setMovingId] = useState<string | null>(null);
  const [failure, setFailure] = useState<BoardProblem | null>(null);

  async function move(card: CrmCard) {
    if (!card.next || movingId !== null) return;
    setFailure(null);
    setMovingId(card.id);
    try {
      await advance.mutateAsync({ id: card.id, version: card.version, to: card.next.key });
      if (advance.isCurrent()) toast(`${card.businessName} dipindahkan ke ${card.next.label}.`);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (!advance.isCurrent()) return;
      else {
        // Alasannya langsung tampil. Tombolnya baru aktif lagi sesudah papan terbaru dibaca.
        if (isOpen.current) {
          setFailure(boardProblemOf(card, error, undefined));
          await board.refetch();
        }
        if (isOpen.current || !advance.isCurrent()) return;
        // Pengguna mungkin sudah kembali ke papan yang masih memuat tahap lama.
        void refreshBoard();
        toast(problemAfterLeaving(error));
      }
    } finally {
      setMovingId(null);
    }
  }

  const figures = board.data?.figures;
  const columns = board.data?.columns ?? [];
  const problem =
    failure && movingId === null
      ? settleProblem(failure, board.isError ? undefined : board.data)
      : failure;
  if (problem !== failure) setFailure(problem);
  // Kartunya bisa sudah hilang dari papan, misalnya diarsipkan orang lain, atau papannya gagal dimuat.
  // Pesannya tidak ikut hilang.
  const isOnCard = problem !== null && !board.isError && findCard(board.data, problem.card.id);
  return (
    <>
      <PageHeader
        title="CRM"
        description="Klien yang sedang berjalan, menurut tahapnya. Klien yang selesai atau tidak lanjut ada di Data Klien."
      />
      {problem && !isOnCard && (
        <p role="alert" className="mb-3 text-danger">
          {problem.card.businessName}: {problem.text}
        </p>
      )}
      {board.isError ? (
        <ErrorNotice error={board.error} onRetry={() => board.refetch()} />
      ) : (
        <>
          <div className="mb-4 grid-figures">
            <StatCard
              label="Klien baru minggu ini"
              value={figures?.newThisWeek ?? 0}
              icon={UserPlus}
              loading={board.isPending}
            />
            <StatCard
              label="Konversi Lead ke Akad"
              value={figures ? conversionOf(figures.agreement) : ""}
              icon={ChartNoAxesColumn}
              loading={board.isPending}
            />
          </div>
          {/* Di atas permukaan terang, supaya batas kolomnya terlihat. */}
          <Panel>
            <KanbanBoard
              label="Papan CRM"
              loading={board.isPending}
              columns={columns.map(({ cards, ...column }) => ({ ...column, items: cards }))}
              itemKey={(card) => card.id}
              renderCard={(card) => (
                <CrmCardContent
                  card={card}
                  detail={`/app/crm/${card.id}`}
                  isMoving={movingId === card.id}
                  isBlocked={movingId !== null}
                  problem={problem?.card.id === card.id ? problem.text : null}
                  onAdvance={move}
                />
              )}
            />
          </Panel>
        </>
      )}
      {id && (
        <ClientDetailPanel
          key={`${authorization} ${id}`}
          id={id}
          notice={null}
          onClose={() => navigate("/app/crm")}
        />
      )}
    </>
  );
}
