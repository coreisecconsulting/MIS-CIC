import type { MoveOption, Option } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ConflictError, NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import type { OptionRepository } from "./ports";

export function createMoveOption({
  options,
  now,
}: {
  options: OptionRepository;
  now: () => number;
}) {
  return async (actor: Actor, id: string, input: MoveOption): Promise<Option> => {
    const pair = await options.findPair(id, input.direction);
    if (!pair) throw new NotFoundError("Pilihan ini tidak ditemukan.");
    const { current, sortOrder, neighbor } = pair;
    if (
      current.version !== input.version ||
      (input.neighbor &&
        (neighbor?.id !== input.neighbor.id || neighbor.version !== input.neighbor.version))
    )
      throw new StaleVersionError();
    if (!neighbor) throw new ConflictError("Pilihan sudah berada di batas urutan.");
    if (sortOrder === neighbor.sortOrder)
      throw new ConflictError("Dua pilihan memiliki urutan yang sama. Hubungi administrator.");
    await options.swap(
      { current: { id, version: current.version, sortOrder }, neighbor, updatedAt: now() },
      actor,
    );
    return { ...current, version: current.version + 1 };
  };
}
