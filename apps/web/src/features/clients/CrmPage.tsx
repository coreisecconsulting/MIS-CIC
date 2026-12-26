import { CRM_COLUMN_SIZES, type CrmBoard, type CrmCard } from "@cic/contracts";
import { CalendarClock, ChartNoAxesColumn, PhoneOff, UserPlus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useParams, useSearchParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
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
import { useAdvanceClient, useCrmBoard, useMoreCards, useRefreshBoard } from "./api";
import { cardsOf } from "./board-columns";
import { useBoardMoves } from "./board-moves";
import { findCard } from "./board-problem";
import { ClientDetailPanel } from "./components/ClientDetail";
import { CrmCardContent } from "./components/CrmCardContent";
import { CrmColumnFooter } from "./components/CrmColumnFooter";
import { isNotSent, isOffline, LAST_NOT_SENT, OFFLINE_REASON, pressOnce } from "./stage-dispatch";
import { problemAfterLeaving } from "./write-problems";

/** Perpindahan yang lebih lama dari ini dijelaskan. Yang biasa selesai sebelumnya, tanpa kedipan. */
const SLOW_MOVE_MS = 1000;
const [DEFAULT_SIZE] = CRM_COLUMN_SIZES;
const sizeChoices = CRM_COLUMN_SIZES.map((size) => ({
  value: String(size),
  label: `${size} kartu per kolom`,
}));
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
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  // Ukuran yang tidak dikenal, misalnya dari alamat yang diketik, kembali ke bawaan.
  const size =
    CRM_COLUMN_SIZES.find((item) => String(item) === params.get("kartu")) ?? DEFAULT_SIZE;
  const board = useCrmBoard(size);
  const loadMore = useMoreCards(size);
  const refreshBoard = useRefreshBoard();
  const advance = useAdvanceClient();
  const toast = useToast();
  const isOpen = useIsOpen();
  const latest = board.isError ? undefined : board.data;
  const { store, pending, problems } = useBoardMoves(latest);
  const token = pending?.token;
  const [isSlow, setIsSlow] = useState(false);
  const wasShown = useRef(false);
  const warnings = useRef<HTMLDivElement>(null);
  const boardArea = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (latest) wasShown.current = true;
  }, [latest]);
  // Pengguna yang kembali sebelum halaman lain sempat dimuat tetap melihat papan yang sama, jadi
  // `wasLeft` tidak cukup untuk menjelaskan mengapa semua tombolnya terkunci (TD-15).
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => setIsSlow(true), SLOW_MOVE_MS);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [token]);
  // Peringatan yang baru saja tampil bisa belum sempat terbaca, jadi disampaikan sekali lagi.
  useLayoutEffect(
    () => () => {
      const told = store.leave(wasShown.current);
      if (told) toast(problemAfterLeaving(told.error));
    },
    [store, toast],
  );

  async function move(card: CrmCard) {
    if (!card.next || !advance.isCurrent()) return;
    // Sebelum dicatat, supaya peringatan lama yang belum pasti di kartu ini tidak ikut terhapus.
    if (isOffline())
      return toast(
        store.isUncertain(card.id)
          ? `${card.businessName}: ${LAST_NOT_SENT}`
          : `${card.businessName} belum dipindahkan. ${OFFLINE_REASON}`,
      );
    const token = store.start(card);
    if (!token) return;
    try {
      const { id, version, next } = card;
      await pressOnce(
        () => store.owns(token),
        (press) => advance.mutateAsync({ id, version, to: next.key, press }),
      );
      if (advance.isCurrent() && store.owns(token))
        toast(`${card.businessName} dipindahkan ke ${card.next.label}.`);
      if (store.owns(token)) store.follow(card.id);
    } catch (error) {
      if (isActorMismatch(error)) toast(ACTOR_MISMATCH_MESSAGE, { forAnyOwner: true });
      else if (advance.isCurrent() && store.fail(token, error)) {
        // Papannya mungkin sudah dibuka lagi, tetapi pengguna belum tentu sedang melihatnya.
        const told = isOpen.current ? null : store.tell();
        if (told) toast(problemAfterLeaving(told.error));
        // Alasannya langsung tampil. Tombolnya baru aktif lagi sesudah papan terbaru dibaca.
        if (!isNotSent(error)) await refreshBoard();
        else if (store.isUncertain(card.id)) toast(`${card.businessName}: ${LAST_NOT_SENT}`);
      }
    } finally {
      store.finish(token);
    }
  }

  /** Tombolnya ikut hilang, jadi fokusnya dipindahkan dulu: ke peringatan berikutnya, atau ke papan. */
  function dismiss(clientId: string, pressed: HTMLButtonElement) {
    const buttons = [...(warnings.current?.querySelectorAll("button") ?? [])];
    const index = buttons.indexOf(pressed);
    const next =
      buttons[index + 1] ??
      buttons[index - 1] ??
      boardArea.current?.querySelector<HTMLElement>("section");
    next?.focus({ preventScroll: true });
    store.forget(clientId);
  }

  const figures = board.data?.data.figures;
  const columns = board.data?.data.columns ?? [];
  const keptIds = new Set(columns.flatMap(({ kept }) => kept.map(({ id }) => id)));
  // Kartunya bisa sudah hilang dari papan, misalnya diarsipkan orang lain, atau papannya gagal dimuat.
  // Pesannya tidak ikut hilang.
  const offBoard = problems.filter(({ card }) => !findCard(latest?.data, card.id));
  return (
    <>
      <PageHeader
        title="CRM"
        description="Klien yang sedang berjalan, menurut tahapnya. Klien yang selesai atau tidak lanjut ada di Data Klien."
      />
      {pending && (pending.wasLeft || isSlow) && (
        <p role="status" className="mb-3 rounded-control bg-accent-soft px-3 py-2 text-accent-ink">
          {pending.card.businessName}: perpindahan ke {pending.card.next?.label} masih menunggu
          jawaban server. Tombol Maju aktif lagi sesudah hasilnya jelas. Bila lama, muat ulang
          halaman ini, lalu periksa tahapnya sebelum memindahkannya lagi.
        </p>
      )}
      <div ref={warnings}>
        {offBoard.map(({ card, text }) => (
          <div key={card.id} className="mb-3 flex flex-wrap items-center gap-3">
            <p role="alert" className="text-danger">
              {card.businessName}: {text}
            </p>
            {latest && !pending && (
              <Button
                variant="secondary"
                size="sm"
                aria-label={`${card.businessName} sudah diperiksa`}
                onClick={({ currentTarget }) => dismiss(card.id, currentTarget)}
              >
                Sudah diperiksa
              </Button>
            )}
          </div>
        ))}
      </div>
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
            {figures?.followUps && (
              <>
                <StatCard
                  label="Belum di-follow up"
                  value={figures.followUps.never}
                  icon={PhoneOff}
                  tone={figures.followUps.never > 0 ? "attention" : "neutral"}
                />
                <StatCard
                  label="Follow up terlambat"
                  value={figures.followUps.overdue}
                  icon={CalendarClock}
                  tone={figures.followUps.overdue > 0 ? "attention" : "neutral"}
                />
              </>
            )}
          </div>
          <div className="mb-3 flex justify-end">
            <FilterSelect
              label="Jumlah kartu awal per kolom"
              value={String(size)}
              choices={sizeChoices}
              onChange={(value) =>
                setParams(value === String(DEFAULT_SIZE) ? {} : { kartu: value }, { replace: true })
              }
            />
          </div>
          {/* Di atas permukaan terang, supaya batas kolomnya terlihat. */}
          <div ref={boardArea}>
            <Panel>
              <KanbanBoard
                label="Papan CRM"
                loading={board.isPending}
                columns={columns.map((column) => ({
                  key: column.key,
                  title: column.title,
                  total: column.total,
                  items: cardsOf(column),
                }))}
                itemKey={(card) => card.id}
                renderCard={(card) => (
                  <CrmCardContent
                    card={card}
                    detail={{ pathname: `/app/crm/${card.id}`, search }}
                    isKept={keptIds.has(card.id)}
                    isMoving={pending?.card.id === card.id}
                    isBlocked={pending !== null}
                    problem={problems.find((item) => item.card.id === card.id)?.text ?? null}
                    onAdvance={move}
                  />
                )}
                renderFooter={(key) => {
                  const column = columns.find((item) => item.key === key);
                  return (
                    column && (
                      <CrmColumnFooter
                        column={column}
                        isBlocked={pending !== null || board.isFetching}
                        onMore={loadMore}
                      />
                    )
                  );
                }}
              />
            </Panel>
          </div>
        </>
      )}
      {id && (
        <ClientDetailPanel
          key={`${authorization} ${id}`}
          id={id}
          notice={null}
          onClose={() => {
            // Rinciannya mungkin sudah menampilkan tahap yang lebih baru daripada papan. Selagi ada
            // perpindahan yang belum selesai, papannya dibaca olehnya sendiri; membacanya dari sini
            // membatalkan pembacaan itu, dan tombol Maju aktif sebelum papan terbaru tampil.
            if (!pending && problems.length > 0) void refreshBoard();
            navigate({ pathname: "/app/crm", search });
          }}
        />
      )}
    </>
  );
}
