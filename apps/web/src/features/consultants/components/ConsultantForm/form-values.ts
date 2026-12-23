import {
  type CreateConsultant,
  createConsultantSchema,
  type LinkConsultant,
  linkConsultantSchema,
  type PrivateConsultant,
  type UpdateConsultant,
  updateConsultantSchema,
} from "@cic/contracts";
import type { FieldErrors, Resolver, ResolverResult } from "react-hook-form";

/** Isi formulir. Pilihan kosong berupa teks kosong, seperti nilai `<select>`. */
export type Values = {
  account: "new" | "link";
  name: string;
  email: string;
  phoneE164: string;
  userId: string;
  /** Versi akun saat dipilih, supaya server menolak bila akun itu berubah sesudahnya. */
  userVersion: number;
  nickname: string;
  gender: string;
  province: string;
  cityCode: string;
  classOriginOptionId: string;
  cohortOptionId: string;
  joinedOn: string;
  expertiseIds: string[];
  businessSectorIds: string[];
  serviceProvinceCodes: string[];
  currentActivity: string;
  personalMeetingUrl: string;
  internalNotes: string;
};

/** Hari ini menurut WIB, dalam format YYYY-MM-DD. */
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export const emptyValues = (): Values => ({
  account: "new",
  name: "",
  email: "",
  phoneE164: "",
  userId: "",
  userVersion: 0,
  nickname: "",
  gender: "",
  province: "",
  cityCode: "",
  classOriginOptionId: "",
  cohortOptionId: "",
  joinedOn: today(),
  expertiseIds: [],
  businessSectorIds: [],
  serviceProvinceCodes: [],
  currentActivity: "",
  personalMeetingUrl: "",
  internalNotes: "",
});

export const valuesOf = (consultant: PrivateConsultant): Values => ({
  account: "new",
  name: consultant.name,
  email: consultant.email,
  phoneE164: consultant.phoneE164 ?? "",
  userId: "",
  userVersion: 0,
  nickname: consultant.nickname,
  gender: consultant.gender,
  province: consultant.provinceCode,
  cityCode: consultant.cityCode,
  classOriginOptionId: consultant.classOriginOptionId,
  cohortOptionId: consultant.cohortOptionId,
  joinedOn: consultant.joinedOn,
  expertiseIds: consultant.expertiseIds,
  businessSectorIds: consultant.businessSectorIds,
  serviceProvinceCodes: consultant.serviceProvinceCodes,
  currentActivity: consultant.currentActivity ?? "",
  personalMeetingUrl: consultant.personalMeetingUrl ?? "",
  internalNotes: consultant.internalNotes ?? "",
});

/** Data akun baru dan akun yang ditautkan tidak pernah dikirim bersamaan. */
function parse(values: Values) {
  const { account, province, name, email, phoneE164, userId, userVersion, ...rest } = values;
  const profile = {
    ...rest,
    currentActivity: rest.currentActivity.trim() || null,
    personalMeetingUrl: rest.personalMeetingUrl.trim() || null,
    internalNotes: rest.internalNotes.trim() || null,
  };
  return account === "new"
    ? createConsultantSchema.safeParse({ ...profile, name, email, phoneE164 })
    : linkConsultantSchema.safeParse({ ...profile, userId, userVersion });
}

/** Pesan untuk isian yang masih kosong; selain itu memakai pesan dari kontrak. */
const REQUIRED: Partial<Record<keyof Values, string>> = {
  name: "Isi nama lengkap.",
  email: "Isi email Google.",
  phoneE164: "Isi nomor WA.",
  userId: "Pilih akun yang akan ditautkan.",
  nickname: "Isi nama panggilan.",
  gender: "Pilih jenis kelamin.",
  cityCode: "Pilih kota atau kabupaten.",
  classOriginOptionId: "Pilih asal kelas.",
  cohortOptionId: "Pilih angkatan.",
  joinedOn: "Isi tanggal bergabung.",
};

const EDITABLE = [
  "name",
  "phoneE164",
  "nickname",
  "gender",
  "cityCode",
  "classOriginOptionId",
  "cohortOptionId",
  "joinedOn",
  "expertiseIds",
  "businessSectorIds",
  "serviceProvinceCodes",
  "currentActivity",
  "personalMeetingUrl",
  "internalNotes",
] as const;
const CLEARABLE: readonly string[] = ["currentActivity", "personalMeetingUrl", "internalNotes"];

/**
 * Hanya kolom yang diubah pengguna. Dengan begitu isian lain, misalnya nama yang baru diganti di
 * menu Pengguna, tidak tertimpa nilai lama dari layar ini.
 */
function changesOf(values: Values, initial: Values): Partial<Record<keyof Values, unknown>> {
  const comparable = (value: Values[keyof Values]) =>
    Array.isArray(value) ? [...value].sort().join() : String(value).trim();
  return Object.fromEntries(
    EDITABLE.filter((name) => comparable(values[name]) !== comparable(initial[name])).map(
      (name) => [
        name,
        CLEARABLE.includes(name) ? String(values[name]).trim() || null : values[name],
      ],
    ),
  );
}

/** Null bila tidak ada yang diubah. */
export function toUpdate(values: Values, consultant: PrivateConsultant): UpdateConsultant | null {
  const changes = changesOf(values, valuesOf(consultant));
  if (Object.keys(changes).length === 0) return null;
  return updateConsultantSchema.parse({ ...changes, version: consultant.version });
}

export const updateResolver =
  (consultant: PrivateConsultant): Resolver<Values> =>
  (values) => {
    const changes = changesOf(values, valuesOf(consultant));
    if (Object.keys(changes).length === 0) return { values, errors: {} };
    return resolved(
      values,
      updateConsultantSchema.safeParse({ ...changes, version: consultant.version }),
    );
  };

/** Aturannya sama dengan API, karena memakai kontrak yang sama. */
export const resolver: Resolver<Values> = (values) => resolved(values, parse(values));

type Parsed = { success: true } | { success: false; error: { issues: Issue[] } };
type Issue = { path: PropertyKey[]; message: string };

function resolved(values: Values, result: Parsed): ResolverResult<Values> {
  if (result.success) return { values, errors: {} };
  const errors: FieldErrors<Values> = {};
  for (const issue of result.error.issues) {
    const path = issue.path[0] === "userVersion" ? "userId" : issue.path[0];
    const name = path as keyof Values;
    const empty = values[name] === "" ? REQUIRED[name] : undefined;
    errors[name] ??= { type: "validate", message: empty ?? issue.message };
  }
  return { values: {}, errors };
}

export function toPayload(values: Values): CreateConsultant | LinkConsultant {
  const result = parse(values);
  if (!result.success) throw result.error;
  return result.data;
}
