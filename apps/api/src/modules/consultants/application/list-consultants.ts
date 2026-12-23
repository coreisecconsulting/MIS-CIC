import type {
  ConsultantFilterOption,
  ConsultantListQuery,
  ConsultantSummary,
  Page,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { assertReadsAll, readsPrivate } from "./access";
import type { ConsultantListReader } from "./ports";

type Dependencies = { reader: ConsultantListReader };

/** Tanpa izin kolom, kontak tidak dicocokkan, jadi baris maupun jumlahnya tidak membocorkannya. */
export function createListConsultants({ reader }: Dependencies) {
  return async (actor: Actor, query: ConsultantListQuery): Promise<Page<ConsultantSummary>> => {
    assertReadsAll(actor);
    return reader.list(query, { searchContacts: readsPrivate(actor) });
  };
}

export function createListFilterOptions({ reader }: Dependencies) {
  return async (actor: Actor): Promise<ConsultantFilterOption[]> => {
    assertReadsAll(actor);
    return reader.listFilterOptions();
  };
}
