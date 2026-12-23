import { ValidationError } from "../../../kernel/app-error";

export type ConsultantSelection = Readonly<{
  cityCode: string;
  classOriginOptionId: string;
  cohortOptionId: string;
  expertiseIds: readonly string[];
  businessSectorIds: readonly string[];
  serviceProvinceCodes: readonly string[];
}>;

export type ConsultantReferences = {
  cityCode: string | null;
  provinces: ReadonlySet<string>;
  options: ReadonlyMap<string, { set: string; isActive: boolean }>;
};

/** Pilihan lama yang nonaktif boleh dipertahankan di kolom yang sama. */
export function validateSelection(
  input: ConsultantSelection,
  refs: ConsultantReferences,
  previous?: ConsultantSelection,
): void {
  const errors: Record<string, string> = {};
  if (input.cityCode !== refs.cityCode) errors.cityCode = "Kota atau kabupaten tidak ditemukan.";
  const areas = input.serviceProvinceCodes;
  if (
    !areas.length ||
    new Set(areas).size !== areas.length ||
    areas.some((code) => !refs.provinces.has(code))
  )
    errors.serviceProvinceCodes = "Pilih minimal satu provinsi yang sah tanpa pengulangan.";

  function check(
    field: keyof ConsultantSelection,
    set: string,
    ids: readonly string[],
    old: readonly string[],
  ) {
    const retained = new Set(old);
    if (
      new Set(ids).size !== ids.length ||
      ids.some((id) => {
        const option = refs.options.get(id);
        return option?.set !== set || (!option.isActive && !retained.has(id));
      })
    )
      errors[field] = "Pilih opsi aktif dari kelompok yang sesuai tanpa pengulangan.";
  }
  check(
    "classOriginOptionId",
    "class_origin",
    [input.classOriginOptionId],
    previous ? [previous.classOriginOptionId] : [],
  );
  check(
    "cohortOptionId",
    "batch",
    [input.cohortOptionId],
    previous ? [previous.cohortOptionId] : [],
  );
  check("expertiseIds", "expertise", input.expertiseIds, previous?.expertiseIds ?? []);
  if (!input.expertiseIds.length) errors.expertiseIds = "Pilih minimal satu expertise.";
  check(
    "businessSectorIds",
    "business_sector",
    input.businessSectorIds,
    previous?.businessSectorIds ?? [],
  );
  if (Object.keys(errors).length) throw new ValidationError(errors);
}
