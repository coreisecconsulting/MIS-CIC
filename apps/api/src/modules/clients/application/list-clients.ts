import type { ClientFilterOptions, ClientPage, ClientSearch } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { assertReadsList } from "../domain/fields";
import type { ClientListReader } from "./ports";

type Dependencies = { list: ClientListReader };

export function createSearchClients({ list }: Dependencies) {
  return async (actor: Actor, search: ClientSearch): Promise<ClientPage> =>
    list.search(search, { seesOwner: assertReadsList(actor).includes("identity") });
}

export function createListClientFilterOptions({ list }: Dependencies) {
  return async (actor: Actor): Promise<ClientFilterOptions> => {
    assertReadsList(actor);
    return list.listFilterOptions();
  };
}
