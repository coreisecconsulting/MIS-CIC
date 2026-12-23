import type { Consultant } from "./consultant";

/** Kolom profil yang bisa diubah pengelola. Kode, akun, dan status arsip tidak termasuk. */
export type EditableProfile = Pick<
  Consultant,
  | "nickname"
  | "gender"
  | "cityCode"
  | "classOriginOptionId"
  | "cohortOptionId"
  | "expertiseIds"
  | "businessSectorIds"
  | "serviceProvinceCodes"
  | "currentActivity"
  | "joinedOn"
  | "isAvailable"
  | "isHiddenOnLanding"
  | "personalMeetingUrl"
  | "internalNotes"
>;
export type EditableField = keyof EditableProfile;

const SELECTION: readonly EditableField[] = [
  "cityCode",
  "classOriginOptionId",
  "cohortOptionId",
  "expertiseIds",
  "businessSectorIds",
  "serviceProvinceCodes",
];
export const changesSelection = (fields: readonly EditableField[]) =>
  fields.some((field) => SELECTION.includes(field));

/** Urutan daftar tidak berarti, jadi urutan yang berbeda bukan perubahan. */
function same(left: unknown, right: unknown): boolean {
  if (!Array.isArray(left) || !Array.isArray(right)) return left === right;
  return left.length === right.length && left.every((item) => right.includes(item));
}

/** Menerapkan perubahan sebagian. `fields` hanya memuat kolom yang nilainya benar-benar berbeda. */
export function applyChanges(
  current: Consultant,
  change: { [Field in EditableField]?: EditableProfile[Field] | undefined },
): { next: Consultant; fields: EditableField[] } {
  const entries = Object.entries(change) as [EditableField, unknown][];
  const changed = entries.filter(
    ([field, value]) => value !== undefined && !same(current[field], value),
  );
  return {
    next: { ...current, ...Object.fromEntries(changed) },
    fields: changed.map(([field]) => field),
  };
}
