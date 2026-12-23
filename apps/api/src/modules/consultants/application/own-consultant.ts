import type {
  ConsultantAvailability,
  ConsultantVersion,
  OwnConsultant,
  UpdateOwnConsultant,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import type { Consultant } from "../domain/consultant";
import { applyUpdate, type UpdateDependencies } from "./apply-update";
import type { ConsultantRepository, ConsultantScreenReader } from "./ports";

type Dependencies = UpdateDependencies & {
  consultants: Pick<ConsultantRepository, "findByUserId">;
};

/**
 * Pemilik selalu ditentukan dari sesi, tidak pernah dari input. Dengan begitu tidak ada ID yang bisa
 * diganti untuk membuka atau mengubah profil orang lain, apa pun cakupan izinnya.
 */
async function loadOwn({ consultants }: Dependencies, actor: Actor, version: number) {
  const current: Consultant | null = await consultants.findByUserId(actor.userId);
  if (!current) throw new NotFoundError("Anda belum punya profil konsultan.");
  if (current.version !== version) throw new StaleVersionError();
  return current;
}

/** Null bila akun ini belum punya profil; itu keadaan biasa, bukan kesalahan. */
export function createGetOwnConsultant({ reader }: { reader: ConsultantScreenReader }) {
  return (actor: Actor): Promise<OwnConsultant | null> => reader.findOwn(actor.userId);
}

/** Kolomnya dibatasi `updateOwnConsultantSchema`; catatan internal dan data pengelola tidak ada. */
export function createUpdateOwnConsultant(deps: Dependencies) {
  return async (
    actor: Actor,
    { version, ...change }: UpdateOwnConsultant,
  ): Promise<ConsultantVersion> =>
    applyUpdate(deps, await loadOwn(deps, actor, version), change, actor);
}

export function createSetOwnAvailability(deps: Dependencies) {
  return async (
    actor: Actor,
    { version, isAvailable }: ConsultantAvailability,
  ): Promise<ConsultantVersion> =>
    applyUpdate(deps, await loadOwn(deps, actor, version), { isAvailable }, actor);
}
