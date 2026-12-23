import type { ConsultantVersion, UpdateConsultant } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { StaleVersionError } from "../../../kernel/app-error";
import { applyChanges, changesSelection } from "../domain/changes";
import { assertEditable, type Consultant } from "../domain/consultant";
import { validateSelection } from "../domain/selection";
import type { ConsultantEditor, ConsultantRepository } from "./ports";

export type UpdateDependencies = {
  consultants: Pick<ConsultantRepository, "loadReferences">;
  editor: ConsultantEditor;
  now: () => number;
};

/**
 * Bagian yang sama untuk pengelola dan pemilik profil. Pemanggil sudah memeriksa izin, kepemilikan,
 * dan versi `current`.
 */
export async function applyUpdate(
  { consultants, editor, now }: UpdateDependencies,
  current: Consultant,
  change: Omit<UpdateConsultant, "version">,
  actor: Actor,
): Promise<ConsultantVersion> {
  assertEditable(current);
  const { id, version } = current;
  const { name, phoneE164, ...profile } = change;

  // Teks kosong disimpan sebagai null, sama seperti saat profil dibuat.
  const text = (value: string | null | undefined) => (value === undefined ? value : value || null);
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
      validateSelection(next, await consultants.loadReferences(next), current);
  };
  await validate();
  try {
    await editor.update({ current, next, fields, contact }, actor, now());
  } catch (error) {
    // Pilihan bisa dinonaktifkan sesudah divalidasi; jawab di isian yang tepat bila itu sebabnya.
    if (error instanceof StaleVersionError) await validate();
    throw error;
  }
  return { id, version: version + 1 };
}
