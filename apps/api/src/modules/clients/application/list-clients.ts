import type { ClientFilterOptions, ClientPage, ClientSearch } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ForbiddenError } from "../../../kernel/app-error";
import { type FieldGroup, readableGroups } from "../domain/fields";
import type { ClientListReader } from "./ports";

type Dependencies = { list: ClientListReader };

/** Semua saringan dan urutan memakai kelompok ini, jadi tanpa salah satunya daftar ditolak. */
const NEEDED: readonly FieldGroup[] = ["summary", "business", "system", "origin"];

function readableList(actor: Actor): FieldGroup[] {
  const groups = readableGroups(actor);
  if (!NEEDED.every((group) => groups.includes(group)))
    throw new ForbiddenError("Anda tidak punya izin melihat daftar klien.");
  return groups;
}

export function createSearchClients({ list }: Dependencies) {
  return async (actor: Actor, search: ClientSearch): Promise<ClientPage> =>
    list.search(search, { seesOwner: readableList(actor).includes("identity") });
}

export function createListClientFilterOptions({ list }: Dependencies) {
  return async (actor: Actor): Promise<ClientFilterOptions> => {
    readableList(actor);
    return list.listFilterOptions();
  };
}
