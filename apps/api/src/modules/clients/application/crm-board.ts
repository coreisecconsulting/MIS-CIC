import {
  CRM_COLUMN_LIMIT,
  type CrmBoard,
  type CrmBoardQuery,
  type CrmColumn,
  type CrmColumnQuery,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError } from "../../../kernel/app-error";
import { assertReadsList } from "../domain/fields";
import { markerOf, seesFollowUps } from "../domain/follow-ups";
import { nextStage } from "../domain/stage-moves";
import type { StageKey } from "../domain/stages";
import { dateInWib, startOfWeek } from "../domain/week";
import type { BoardCard, BoardColumns, CrmBoardReader } from "./ports";

type Dependencies = { board: CrmBoardReader; now: () => number };
type PlacedCard = BoardCard & { stage: StageKey };

/** Terbaru lebih dulu, juga bila satu kolom memuat beberapa tahap. */
const newestFirst = (a: PlacedCard, b: PlacedCard) =>
  b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1);

function columnsOf(
  { columns, stages, kept }: BoardColumns,
  limitOf: (key: string) => number,
  actor: Actor,
  today: string,
): CrmColumn[] {
  const labels = new Map(stages.map(({ key, label }) => [key, label]));
  const stageOf = (key: StageKey) => ({ key, label: labels.get(key) ?? key });
  const withFollowUps = seesFollowUps(actor);
  const cardOf = (placed: PlacedCard) => {
    const { createdAt: _, stage, activeDueOn = null, hasFollowUp, ...card } = placed;
    const next = nextStage(stage, actor);
    return {
      ...card,
      stage: stageOf(stage),
      next: next && stageOf(next),
      ...(withFollowUps && {
        followUp: markerOf({ activeDueOn, hasAny: hasFollowUp === 1 }, today),
      }),
    };
  };
  return columns.map(({ key, label }) => {
    const inColumn = stages.filter(({ columnKey }) => columnKey === key);
    const limit = Math.min(limitOf(key), CRM_COLUMN_LIMIT);
    const cards = inColumn
      .flatMap((stage) => stage.cards.map((card) => ({ ...card, stage: stage.key })))
      .sort(newestFirst)
      .slice(0, limit);
    const shown = new Set(cards.map(({ id }) => id));
    return {
      key,
      title: label,
      total: inColumn.reduce((sum, { total }) => sum + total, 0),
      limit,
      cards: cards.map(cardOf),
      // Hanya yang belum tampil, dan hanya di kolom tahapnya yang sekarang.
      kept: kept
        .filter(({ id, stage }) => !shown.has(id) && inColumn.some((item) => item.key === stage))
        .sort(newestFirst)
        .map(cardOf),
      stages: inColumn.map((stage) => ({ ...stageOf(stage.key), total: stage.total })),
    };
  });
}

/** Papan klien berjalan. Aturan tahapnya sama dengan `POST /clients/{id}/stage`. */
export function createGetCrmBoard({ board, now }: Dependencies) {
  return async (actor: Actor, { size, more, keep }: CrmBoardQuery): Promise<CrmBoard> => {
    assertReadsList(actor);
    // Ditetapkan sekali, supaya yang dibaca dari database sama dengan yang dijawab.
    const limits = Object.fromEntries(
      Object.entries(more).map(([key, limit]) => [key, Math.max(size, limit)]),
    );
    const today = dateInWib(now());
    const withFollowUps = seesFollowUps(actor);
    const view = { size, more: limits, keep, withFollowUps, today };
    const data = await board.load(startOfWeek(now()), view);
    const limitOf = (key: string) => limits[key] ?? size;
    return { figures: data.figures, columns: columnsOf(data, limitOf, actor, today) };
  };
}

/** Satu kolom dari atas dengan batas baru, tanpa membaca kolom lain dan angka utama. */
export function createGetCrmColumn({ board, now }: Dependencies) {
  return async (actor: Actor, key: string, { limit, keep }: CrmColumnQuery): Promise<CrmColumn> => {
    assertReadsList(actor);
    const data = await board.loadColumn(key, { limit, keep, withFollowUps: seesFollowUps(actor) });
    const [column] = columnsOf(data, () => limit, actor, dateInWib(now()));
    if (!column) throw new NotFoundError("Kolom ini tidak ditemukan.");
    return column;
  };
}
