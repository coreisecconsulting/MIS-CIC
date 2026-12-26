import type { ClientFilterOptions, ClientPage, ClientSearch } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { assertReadsList } from "../domain/fields";
import { seesFollowUps } from "../domain/follow-ups";
import { dateInWib } from "../domain/week";
import type { ClientListReader } from "./ports";

type Dependencies = { list: ClientListReader };

export function createSearchClients({ list, now }: Dependencies & { now: () => number }) {
  return async (actor: Actor, search: ClientSearch): Promise<ClientPage> =>
    list.search(search, {
      seesOwner: assertReadsList(actor).includes("identity"),
      seesFollowUps: seesFollowUps(actor),
      today: dateInWib(now()),
    });
}

export function createListClientFilterOptions({ list }: Dependencies) {
  return async (actor: Actor): Promise<ClientFilterOptions> => {
    assertReadsList(actor);
    return list.listFilterOptions();
  };
}
