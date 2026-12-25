import { CRM_COLUMN_LIMIT, type CrmBoard } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { assertReadsList } from "../domain/fields";
import { nextStage } from "../domain/stage-moves";
import type { StageKey } from "../domain/stages";
import { startOfWeek } from "../domain/week";
import type { CrmBoardReader } from "./ports";

type Dependencies = { board: CrmBoardReader; now: () => number };

/** Papan klien berjalan. Aturan tahapnya sama dengan `POST /clients/{id}/stage`. */
export function createGetCrmBoard({ board, now }: Dependencies) {
  return async (actor: Actor): Promise<CrmBoard> => {
    assertReadsList(actor);
    const { columns, stages, figures } = await board.load(startOfWeek(now()));
    const labels = new Map(stages.map(({ key, label }) => [key, label]));
    const stageOf = (key: StageKey) => ({ key, label: labels.get(key) ?? key });
    return {
      figures,
      columns: columns.map(({ key, label }) => {
        const inColumn = stages.filter(({ columnKey }) => columnKey === key);
        const cards = inColumn
          .flatMap((stage) => stage.cards.map((card) => ({ ...card, stage: stage.key })))
          // Terbaru lebih dulu, juga bila satu kolom memuat beberapa tahap.
          .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1))
          .slice(0, CRM_COLUMN_LIMIT);
        return {
          key,
          title: label,
          total: inColumn.reduce((sum, { total }) => sum + total, 0),
          cards: cards.map(({ createdAt: _, stage, ...card }) => {
            const next = nextStage(stage, actor);
            return { ...card, stage: stageOf(stage), next: next && stageOf(next) };
          }),
        };
      }),
    };
  };
}
