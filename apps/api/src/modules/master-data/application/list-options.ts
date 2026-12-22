import type { OptionListQuery } from "@cic/contracts";
import type { OptionRepository } from "./ports";

export function createListOptions(deps: { options: OptionRepository }) {
  return (query: OptionListQuery) => deps.options.list(query);
}
