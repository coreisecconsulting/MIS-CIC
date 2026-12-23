import type { ConsultantVersion, UpdateConsultant } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { applyChanges, changesSelection } from "../domain/changes";
import { assertArchivable, assertEditable, assertRestorable } from "../domain/consultant";
import { validateSelection } from "../domain/selection";
import { assertManagesAll, assertWritesPrivate } from "./access";
import type { ConsultantEditor, ConsultantRepository } from "./ports";

type Dependencies = {
  consultants: Pick<ConsultantRepository, "findById" | "loadReferences">;
  editor: ConsultantEditor;
  now: () => number;
};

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
  return async (actor: Actor, id: string, input: UpdateConsultant): Promise<ConsultantVersion> => {
    assertManagesAll(actor);
    if (PRIVATE_FIELDS.some((field) => input[field] !== undefined)) assertWritesPrivate(actor);
    const { version, name, phoneE164, ...profile } = input;
    const current = await loadCurrent(deps, id, version);
    assertEditable(current);

    // Teks kosong disimpan sebagai null, sama seperti saat profil dibuat.
    const text = (value: string | null | undefined) =>
      value === undefined ? value : value || null;
    const { next, fields } = applyChanges(current, {
      ...profile,
      currentActivity: text(profile.currentActivity),
      personalMeetingUrl: text(profile.personalMeetingUrl),
      internalNotes: text(profile.internalNotes),
    });
    const contact = {
      ...(name === undefined ? {} : { name }),
      ...(phoneE164 === undefined ? {} : { phoneE164 }),
    };
    if (fields.length === 0 && Object.keys(contact).length === 0) return { id, version };

    const validate = async () => {
      if (changesSelection(fields))
        validateSelection(next, await deps.consultants.loadReferences(next), current);
    };
    await validate();
    try {
      await deps.editor.update({ current, next, fields, contact }, actor, deps.now());
    } catch (error) {
      // Pilihan bisa dinonaktifkan sesudah divalidasi; jawab di isian yang tepat bila itu sebabnya.
      if (error instanceof StaleVersionError) await validate();
      throw error;
    }
    return { id, version: version + 1 };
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
