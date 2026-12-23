import type { OptionSet } from "@cic/contracts";
import type { ConsultantSelection } from "../domain/selection";

/**
 * Benar bila setiap pilihan masih aktif dan di kelompok yang benar **saat batch berjalan**. Tanpa
 * ini, pilihan yang dinonaktifkan di antara validasi dan penyimpanan tetap ikut tersimpan. Kota
 * dan provinsi tidak perlu: isinya hanya berubah lewat migration dan dijaga foreign key.
 *
 * Satu parameter: hasil `wantedOptions`.
 */
export const OPTIONS_STILL_VALID = `NOT EXISTS (
  SELECT 1 FROM json_each(?) AS wanted
  LEFT JOIN master_options o ON o.id = json_extract(wanted.value, '$.id')
    AND o.set_key = json_extract(wanted.value, '$.set') AND o.is_active = 1
  WHERE o.id IS NULL)`;

/** Pilihan yang sudah dipakai di kolom yang sama (`previous`) boleh tetap walau kini nonaktif. */
export function wantedOptions(next: ConsultantSelection, previous?: ConsultantSelection): string {
  const added = (set: OptionSet, ids: readonly string[], kept: readonly string[] = []) =>
    ids.filter((id) => !kept.includes(id)).map((id) => ({ id, set }));
  return JSON.stringify([
    ...added(
      "class_origin",
      [next.classOriginOptionId],
      previous && [previous.classOriginOptionId],
    ),
    ...added("batch", [next.cohortOptionId], previous && [previous.cohortOptionId]),
    ...added("expertise", next.expertiseIds, previous?.expertiseIds),
    ...added("business_sector", next.businessSectorIds, previous?.businessSectorIds),
  ]);
}
