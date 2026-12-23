import type {
  ConsultantDetail,
  ConsultantFormOption,
  LinkableUser,
  LinkableUserQuery,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError } from "../../../kernel/app-error";
import { assertManagesAll, readsAll, readsPrivate } from "./access";
import type { ConsultantScreenReader } from "./ports";

type Dependencies = { reader: ConsultantScreenReader };

export function createGetConsultant({ reader }: Dependencies) {
  return async (actor: Actor, id: string): Promise<ConsultantDetail> => {
    const detail = readsAll(actor)
      ? await reader.findDetail(id, { includePrivate: readsPrivate(actor) })
      : null;
    if (!detail) throw new NotFoundError("Konsultan ini tidak ditemukan.");
    return detail;
  };
}

export function createListLinkableUsers({ reader }: Dependencies) {
  return async (actor: Actor, { q }: LinkableUserQuery): Promise<LinkableUser[]> => {
    assertManagesAll(actor);
    return reader.listLinkableUsers(q, { includeEmail: readsPrivate(actor) });
  };
}

export function createListFormOptions({ reader }: Dependencies) {
  return async (actor: Actor): Promise<ConsultantFormOption[]> => {
    assertManagesAll(actor);
    return reader.listFormOptions();
  };
}
