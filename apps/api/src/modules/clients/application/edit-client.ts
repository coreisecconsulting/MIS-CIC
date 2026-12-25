import type { ClientVersion, UpdateClient, UpdateClientResult } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { type ClientField, changedDetails } from "../domain/changes";
import { assertArchivable, assertEditable, assertRestorable } from "../domain/client";
import { assertArchives, assertWritable } from "../domain/fields";
import { referencesOf, validateReferences } from "../domain/selection";
import type { ClientEditor, ClientWriter } from "./ports";

type Dependencies = {
  clients: Pick<ClientWriter, "loadReferences" | "findSamePhone">;
  editor: ClientEditor;
  now: () => number;
};

/** Versi diperiksa lebih dulu: layar yang usang perlu dimuat ulang sebelum aturan lain berarti. */
async function loadCurrent(
  { editor }: Dependencies,
  id: string,
  version: number,
  fields: readonly ClientField[],
) {
  const current = await editor.findForEdit(id, fields);
  if (!current) throw new NotFoundError("Klien ini tidak ditemukan.");
  if (current.version !== version) throw new StaleVersionError();
  return current;
}

export function createUpdateClient(deps: Dependencies) {
  return async (
    actor: Actor,
    id: string,
    { version, confirmSamePhone, ...sent }: UpdateClient,
  ): Promise<UpdateClientResult> => {
    const fields = Object.keys(sent) as ClientField[];
    // Juga untuk isian yang dikosongkan: kolom di luar haknya tidak boleh disebut sama sekali.
    assertWritable(actor, fields);
    const current = await loadCurrent(deps, id, version, fields);
    assertEditable(current);
    const changes = changedDetails(current.values, sent as Partial<typeof current.values>);
    if (Object.keys(changes).length === 0) return { status: "updated", version };

    // Hanya rujukan yang berubah: pilihan lama yang sudah nonaktif boleh dipertahankan.
    const references = referencesOf(changes);
    const validate = async () =>
      validateReferences(references, await deps.clients.loadReferences(references));
    await validate();
    if (changes.ownerPhoneE164 !== undefined && !confirmSamePhone) {
      const matches = await deps.clients.findSamePhone(changes.ownerPhoneE164, id);
      if (matches.length > 0) return { status: "same-phone", matches };
    }
    try {
      await deps.editor.update({ id, version, changes }, actor, deps.now());
    } catch (error) {
      // Rujukan berubah sesudah diperiksa: pemeriksaan ulang menyebut isian yang tepat.
      if (error instanceof StaleVersionError) await validate();
      throw error;
    }
    return { status: "updated", version: version + 1 };
  };
}

/** Untuk data salah atau ganda. Tahap dan riwayatnya tidak pernah disentuh. */
function createSetArchived(deps: Dependencies, archived: boolean) {
  return async (actor: Actor, id: string, version: number): Promise<ClientVersion> => {
    assertArchives(actor);
    const current = await loadCurrent(deps, id, version, []);
    if (archived) assertArchivable(current);
    else assertRestorable(current);
    await deps.editor.setArchived({ id, version, archived }, actor, deps.now());
    return { version: version + 1 };
  };
}

export const createArchiveClient = (deps: Dependencies) => createSetArchived(deps, true);
export const createRestoreClient = (deps: Dependencies) => createSetArchived(deps, false);
