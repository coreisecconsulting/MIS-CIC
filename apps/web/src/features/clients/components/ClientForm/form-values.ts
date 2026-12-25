import {
  type ClientDetail,
  type CreateClient,
  createClientSchema,
  type UpdateClient,
  updateClientSchema,
} from "@cic/contracts";
import type { FieldErrors, Resolver, ResolverResult } from "react-hook-form";

const COUNTS = ["employeeCount", "branchCount"] as const;

/** Isi formulir. Semuanya teks; yang dibiarkan kosong tidak ikut dikirim. */
const EMPTY = {
  businessName: "",
  ownerName: "",
  ownerPhoneE164: "",
  ownerPosition: "",
  sectorOptionId: "",
  ownershipOptionId: "",
  legalFormOptionId: "",
  businessAgeOptionId: "",
  /** Hanya untuk mempersempit pilihan kota. */
  province: "",
  cityCode: "",
  employeeCount: "",
  branchCount: "",
  paySchemeOptionId: "",
  dutyClarityOptionId: "",
  dailyManagerOptionId: "",
  revenueRangeOptionId: "",
  capitalSourceOptionId: "",
  businessModel: "",
  operatingPhaseOptionId: "",
  qualification: "",
  intakeSourceId: "",
  picUserId: "",
};
export type Values = typeof EMPTY;
export const emptyValues = (): Values => ({ ...EMPTY });

const REQUIRED: readonly string[] = ["businessName", "ownerName", "ownerPhoneE164"];

function toInput({ province: _, ...values }: Values): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([name, value]) => value.trim() !== "" || REQUIRED.includes(name))
      .map(([name, value]) => [
        name,
        // Bukan angka menjadi NaN, yang ditolak aturan isiannya dengan pesan yang tepat.
        (COUNTS as readonly string[]).includes(name) ? Number(value) : value,
      ]),
  );
}

export const toPayload = (values: Values): CreateClient =>
  createClientSchema.parse(toInput(values));

/** Bagian hasil Zod yang dipakai; `apps/web` tidak memuat Zod langsung. */
type Failure =
  | { issues: readonly { path: readonly PropertyKey[]; message: string; code: string }[] }
  | undefined;
function toResult(values: Values, error: Failure): ResolverResult<Values> {
  if (!error) return { values, errors: {} };
  const errors: FieldErrors<Values> = {};
  for (const { path, message, code } of error.issues)
    errors[path[0] as keyof Values] ??= { type: code, message };
  return { values: {}, errors };
}

/** Aturannya satu dengan server: `createClientSchema`. */
export const resolver: Resolver<Values> = (values) =>
  toResult(values, createClientSchema.safeParse(toInput(values)).error);

type Reference = { id: string; label: string };
/** Pilihan yang tersimpan, menurut isiannya. */
export type Kept = Partial<Record<Exclude<keyof Values, "province">, Reference | null>> & {
  province: string;
};

/** Kelompok yang tidak boleh dilihat tidak ada di rinciannya, jadi tidak ada juga di sini. */
export function keptOf({ groups }: ClientDetail): Kept {
  const { summary, business, staffing, operations, financial, performance, system } = groups;
  const references = {
    sectorOptionId: summary?.sector,
    ownershipOptionId: business?.ownership,
    legalFormOptionId: business?.legalForm,
    businessAgeOptionId: business?.businessAge,
    cityCode: business?.city,
    paySchemeOptionId: staffing?.payScheme,
    dutyClarityOptionId: staffing?.dutyClarity,
    dailyManagerOptionId: operations?.dailyManager,
    revenueRangeOptionId: financial?.revenueRange,
    capitalSourceOptionId: financial?.capitalSource,
    operatingPhaseOptionId: performance?.operatingPhase,
    intakeSourceId: system?.intakeSource,
    picUserId: system?.pic,
  };
  return {
    province: business?.city?.provinceCode ?? "",
    ...Object.fromEntries(Object.entries(references).map(([name, value]) => [name, value ?? null])),
  };
}

/** Isi awal saat mengubah. Isian yang kelompoknya tidak terlihat tetap kosong dan tidak ditampilkan. */
export function valuesOf(client: ClientDetail): Values {
  const { summary, identity, business, performance, system } = client.groups;
  const { province, ...references } = keptOf(client);
  return {
    ...EMPTY,
    ...Object.fromEntries(
      Object.entries(references).map(([name, reference]) => [name, reference?.id ?? ""]),
    ),
    province,
    businessName: summary?.businessName ?? "",
    ownerName: identity?.ownerName ?? "",
    ownerPhoneE164: identity?.ownerPhoneE164 ?? "",
    ownerPosition: identity?.ownerPosition ?? "",
    employeeCount: business?.employeeCount?.toString() ?? "",
    branchCount: business?.branchCount?.toString() ?? "",
    businessModel: performance?.businessModel ?? "",
    qualification: system && system.qualification !== "needs_data" ? system.qualification : "",
  };
}

/**
 * Hanya isian yang diubah pengguna, dengan bentuk yang diminta server. Isian lain tidak pernah
 * dikirim, jadi tidak bisa menimpa nilai yang tidak terlihat atau yang baru diganti orang lain.
 */
function changedInput(values: Values, client: ClientDetail): Record<string, unknown> {
  const initial = valuesOf(client);
  return Object.fromEntries(
    (Object.keys(EMPTY) as (keyof Values)[])
      .filter((name) => name !== "province" && values[name].trim() !== initial[name].trim())
      .map((name) => {
        const value = values[name];
        if (name === "qualification") return [name, value || "needs_data"];
        if (value.trim() === "") return [name, REQUIRED.includes(name) ? "" : null];
        return [name, (COUNTS as readonly string[]).includes(name) ? Number(value) : value];
      }),
  );
}

export function changesOf(
  values: Values,
  client: ClientDetail,
): Omit<UpdateClient, "version" | "confirmSamePhone"> {
  const input = changedInput(values, client);
  if (Object.keys(input).length === 0) return {};
  const { version: _, ...changes } = updateClientSchema.parse({ ...input, version: 1 });
  return changes;
}

/** Aturannya satu dengan server: `updateClientSchema`. Hanya yang diubah yang diperiksa. */
export const updateResolver =
  (client: ClientDetail): Resolver<Values> =>
  (values) => {
    const input = changedInput(values, client);
    // Tanpa perubahan tidak ada yang salah; formulirnya yang menyampaikannya.
    if (Object.keys(input).length === 0) return { values, errors: {} };
    return toResult(values, updateClientSchema.safeParse({ ...input, version: 1 }).error);
  };
