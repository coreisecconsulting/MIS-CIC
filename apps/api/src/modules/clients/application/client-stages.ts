import type { ClientStages, ClientVersion, MoveClientStage } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { readableGroups } from "../domain/fields";
import { allowedMoves, assertMove, assertMovesStages } from "../domain/stage-moves";
import type { ClientStageStore } from "./ports";

type Dependencies = { stages: ClientStageStore; newId: () => string; now: () => number };

const NOT_FOUND = "Klien ini tidak ditemukan.";

export function createMoveClientStage({ stages, newId, now }: Dependencies) {
  return async (
    actor: Actor,
    clientId: string,
    { version, to, reason }: MoveClientStage,
  ): Promise<ClientVersion> => {
    assertMovesStages(actor);
    const client = await stages.findState(clientId);
    if (!client) throw new NotFoundError(NOT_FOUND);
    if (client.version !== version) throw new StaleVersionError();
    const checked = assertMove(client, to, reason ?? null, actor);
    const entry = {
      id: newId(),
      clientId,
      from: client.stage,
      to,
      reason: checked.reason,
      changedBy: actor.userId,
      changedAt: now(),
    };
    await stages.move({ entry, version }, actor);
    return { version: version + 1 };
  };
}

/** Riwayat, dan tujuan yang boleh bagi pengguna ini. Layar tidak menyalin aturannya. */
export function createGetClientStages({ stages }: Pick<Dependencies, "stages">) {
  return async (actor: Actor, clientId: string): Promise<ClientStages> => {
    const groups = readableGroups(actor);
    const found = groups.includes("origin")
      ? await stages.findHistory(clientId, { withReason: groups.includes("notes") })
      : null;
    if (!found) throw new NotFoundError(NOT_FOUND);
    const { state, history, labels } = found;
    return {
      version: state.version,
      history,
      moves: allowedMoves(state, actor).map((move) => ({
        ...move,
        label: labels.get(move.key) ?? move.key,
      })),
    };
  };
}
