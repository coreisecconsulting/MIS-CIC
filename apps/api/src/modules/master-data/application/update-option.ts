import type { Option, UpdateOption } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError } from "../../../kernel/app-error";
import type { OptionRepository } from "./ports";

type Dependencies = { options: OptionRepository; now: () => number };

/** Kode tidak ikut berubah saat nama diganti, supaya data lama dan file impor tetap cocok. */
export function createUpdateOption({ options, now }: Dependencies) {
  return async (actor: Actor, id: string, input: UpdateOption): Promise<Option> => {
    const current = await options.findById(id);
    if (!current) throw new NotFoundError("Pilihan ini tidak ditemukan.");

    const label = input.label ?? current.label;
    const isActive = input.isActive ?? current.isActive;
    await options.update(
      {
        id,
        label,
        isActive,
        expectedVersion: input.version,
        updatedAt: now(),
      },
      actor,
    );
    return { ...current, label, isActive, version: input.version + 1 };
  };
}
