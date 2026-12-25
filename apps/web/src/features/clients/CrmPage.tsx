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
import { useAdvanceClient, useCrmBoard } from "./api";
import { ClientDetailPanel } from "./components/ClientDetail";
import { CrmCardContent } from "./components/CrmCardContent";
import { problemAfterLeaving, problemOf } from "./write-problems";

const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
/** Tanpa klien sama sekali tampil tanda pisah, bukan 0% (PHASE_4_PLAN 2E). */
const conversionOf = ({ reached, total }: CrmBoard["figures"]["agreement"]) =>
  total === 0 ? "–" : percent.format(reached / total);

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
  const advance = useAdvanceClient();
  const toast = useToast();
  const isOpen = useIsOpen();
  const [movingId, setMovingId] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ card: CrmCard; text: string } | null>(null);

  async function move(card: CrmCard) {
    if (!card.next || movingId !== null) return;
    setProblem(null);
    setMovingId(card.id);
    try {
      await advance.mutateAsync({ id: card.id, version: card.version, to: card.next.key });
      if (advance.isCurrent()) toast(`${card.businessName} dipindahkan ke ${card.next.label}.`);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (!advance.isCurrent()) return;
      else if (isOpen.current) setProblem({ card, text: problemOf(error) });
      else toast(problemAfterLeaving(error));
    } finally {
      setMovingId(null);
    }
  }

  const figures = board.data?.figures;
  const columns = board.data?.columns ?? [];
  // Kartunya bisa sudah hilang dari papan, misalnya diarsipkan orang lain. Pesannya tidak ikut hilang.
  const isOnBoard = columns.some(({ cards }) => cards.some(({ id }) => id === problem?.card.id));
  return (
    <>
      <PageHeader
        title="CRM"
        description="Klien yang sedang berjalan, menurut tahapnya. Klien yang selesai atau tidak lanjut ada di Data Klien."
      />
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
          {problem && !isOnBoard && (
            <p role="alert" className="mb-3 text-danger">
              {problem.card.businessName}: {problem.text}
            </p>
          )}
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
