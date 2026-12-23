import type { ConsultantVersion, UpdateConsultant } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { assertArchivable, assertRestorable } from "../domain/consultant";
import { assertManagesAll, assertWritesPrivate } from "./access";
import { applyUpdate, type UpdateDependencies } from "./apply-update";
import type { ConsultantRepository } from "./ports";

type Dependencies = UpdateDependencies & { consultants: Pick<ConsultantRepository, "findById"> };

const PRIVATE_FIELDS = [
  "phoneE164",
  "personalMeetingUrl",
  "internalNotes",
  "isHiddenOnLanding",
] as const;

/** Versi diperiksa lebih dulu: layar yang usang perlu dimuat ulang sebelum aturan lain berarti. */
async function loadCurrent({ consultants }: Dependencies, id: string, version: number) {
  const current = await consultants.findById(id);
  if (!current) throw new NotFoundError("Konsultan ini tidak ditemukan.");
  if (current.version !== version) throw new StaleVersionError();
  return current;
}

export function createUpdateConsultant(deps: Dependencies) {
  return async (
    actor: Actor,
    id: string,
    { version, ...change }: UpdateConsultant,
  ): Promise<ConsultantVersion> => {
    assertManagesAll(actor);
    if (PRIVATE_FIELDS.some((field) => change[field] !== undefined)) assertWritesPrivate(actor);
    return applyUpdate(deps, await loadCurrent(deps, id, version), change, actor);
  };
}

/** Hanya status profil. Akun login, pilihan, dan riwayatnya tidak disentuh. */
export function createArchiveConsultant(deps: Dependencies) {
  return async (actor: Actor, id: string, version: number): Promise<ConsultantVersion> => {
    assertManagesAll(actor);
    assertArchivable(await loadCurrent(deps, id, version));
    await deps.editor.setArchived({ id, version, archived: true }, actor, deps.now());
    return { id, version: version + 1 };
  };
}

export function createRestoreConsultant(deps: Dependencies) {
  return async (actor: Actor, id: string, version: number): Promise<ConsultantVersion> => {
    assertManagesAll(actor);
    assertRestorable(await loadCurrent(deps, id, version));
    await deps.editor.setArchived({ id, version, archived: false }, actor, deps.now());
    return { id, version: version + 1 };
  };
}
