import type { ClientDetail, ClientFormOptions } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError } from "../../../kernel/app-error";
import { assertCreatesClients, isWritable, readableGroups } from "../domain/fields";
import { OPTION_FIELDS, OPTION_SETS } from "../domain/selection";
import type { ClientReader } from "./ports";

type Dependencies = { reader: ClientReader };

export function createGetClient({ reader }: Dependencies) {
  return async (actor: Actor, id: string): Promise<ClientDetail> => {
    const groups = readableGroups(actor);
    const detail = groups.length > 0 ? await reader.findDetail(id, groups) : null;
    if (!detail) throw new NotFoundError("Klien ini tidak ditemukan.");
    return detail;
  };
}

/**
 * Hanya pilihan untuk isian yang boleh diisi pengguna ini. Memuat nama Tim Pusat, jadi ditolak bagi
 * yang tidak bisa membuat klien.
 */
export function createListClientFormOptions({ reader }: Dependencies) {
  return async (actor: Actor): Promise<ClientFormOptions> => {
    assertCreatesClients(actor);
    return reader.listFormOptions(
      OPTION_FIELDS.filter((field) => isWritable(actor, field)).map((field) => OPTION_SETS[field]),
    );
  };
}
