import { type CreateClient, createClientSchema } from "@cic/contracts";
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

/** Aturannya satu dengan server: `createClientSchema`. */
export const resolver: Resolver<Values> = (values): ResolverResult<Values> => {
  const result = createClientSchema.safeParse(toInput(values));
  if (result.success) return { values, errors: {} };
  const errors: FieldErrors<Values> = {};
  for (const { path, message, code } of result.error.issues)
    errors[path[0] as keyof Values] ??= { type: code, message };
  return { values: {}, errors };
};
