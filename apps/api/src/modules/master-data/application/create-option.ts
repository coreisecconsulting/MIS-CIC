import type { CreateOption, Option } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { optionCode } from "../domain/option-code";
import type { OptionRepository } from "./ports";

type Dependencies = { options: OptionRepository; newId: () => string; now: () => number };

export function createCreateOption({ options, newId, now }: Dependencies) {
  return async (actor: Actor, { set, label }: CreateOption): Promise<Option> => {
    const option = { id: newId(), set, code: optionCode(label), label };
    await options.insert({ ...option, createdAt: now() }, actor);
    return { ...option, isActive: true, version: 1 };
  };
}
