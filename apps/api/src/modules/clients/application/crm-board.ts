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
import { nextStage } from "../domain/stage-moves";
import type { StageKey } from "../domain/stages";
import { startOfWeek } from "../domain/week";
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
): CrmColumn[] {
  const labels = new Map(stages.map(({ key, label }) => [key, label]));
  const stageOf = (key: StageKey) => ({ key, label: labels.get(key) ?? key });
  const cardOf = ({ createdAt: _, stage, ...card }: PlacedCard) => {
    const next = nextStage(stage, actor);
    return { ...card, stage: stageOf(stage), next: next && stageOf(next) };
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
    const data = await board.load(startOfWeek(now()), { size, more: limits, keep });
    const limitOf = (key: string) => limits[key] ?? size;
    return { figures: data.figures, columns: columnsOf(data, limitOf, actor) };
  };
}

/** Satu kolom dari atas dengan batas baru, tanpa membaca kolom lain dan angka utama. */
export function createGetCrmColumn({ board }: Pick<Dependencies, "board">) {
  return async (actor: Actor, key: string, { limit, keep }: CrmColumnQuery): Promise<CrmColumn> => {
    assertReadsList(actor);
    const [column] = columnsOf(await board.loadColumn(key, { limit, keep }), () => limit, actor);
    if (!column) throw new NotFoundError("Kolom ini tidak ditemukan.");
    return column;
  };
}
