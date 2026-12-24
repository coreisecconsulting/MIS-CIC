import type { Actor } from "../../../kernel/actor";
import { ForbiddenError } from "../../../kernel/app-error";

type Permission = Parameters<Actor["permissions"]["get"]>[0];

/**
 * Kelompok data klien dan izinnya (PHASE_4_PLAN 2B). Setiap kelompok punya izin sendiri dan tidak
 * pernah diturunkan dari kelompok lain. `write: null` berarti tidak pernah diisi orang.
 */
export const FIELD_GROUPS = {
  summary: {
    read: "clients.read",
    write: "clients.manage",
    fields: ["businessName", "sectorOptionId"],
  },
  identity: {
    read: "clients.identity.read",
    write: "clients.manage",
    fields: ["ownerName", "ownerPhoneE164", "ownerPosition"],
  },
  business: {
    read: "clients.read",
    write: "clients.manage",
    fields: [
      "ownershipOptionId",
      "legalFormOptionId",
      "businessAgeOptionId",
      "cityCode",
      "employeeCount",
      "branchCount",
    ],
  },
  staffing: {
    read: "clients.staffing.read",
    write: "clients.staffing.manage",
    fields: ["paySchemeOptionId", "dutyClarityOptionId"],
  },
  operations: {
    read: "clients.operations.read",
    write: "clients.operations.manage",
    fields: ["dailyManagerOptionId"],
  },
  financial: {
    read: "clients.financial.read",
    write: "clients.financial.manage",
    fields: ["revenueRangeOptionId", "capitalSourceOptionId"],
  },
  performance: {
    read: "clients.performance.read",
    write: "clients.performance.manage",
    fields: ["businessModel", "operatingPhaseOptionId"],
  },
  system: {
    read: "clients.read",
    write: "clients.manage",
    fields: ["qualification", "intakeSourceId", "picUserId"],
  },
  /**
   * Teks bebas tentang klien: alasan tidak lanjut, alasan pindah tahap, dan follow up. QA tidak
   * melihatnya, karena bisa menyebut pemilik; karena itu memakai izin yang sama dengan identitasnya.
   */
  notes: { read: "clients.identity.read", write: null, fields: ["lostReason"] },
  /** Diisi server: kode, tahap, pembuat, dan waktu. */
  origin: {
    read: "clients.read",
    write: null,
    fields: ["code", "stage", "createdBy", "createdAt", "updatedAt", "archivedAt"],
  },
} as const satisfies Record<
  string,
  { read: Permission; write: Permission | null; fields: readonly string[] }
>;

export type FieldGroup = keyof typeof FIELD_GROUPS;
export type ClientField = (typeof FIELD_GROUPS)[FieldGroup]["fields"][number];

const groups = Object.entries(FIELD_GROUPS) as [
  FieldGroup,
  { read: Permission; write: Permission | null; fields: readonly string[] },
][];
const has = (actor: Actor, permission: Permission) => actor.permissions.get(permission) === "all";

/** Kosong bagi yang tidak boleh melihat klien sama sekali, apa pun izin lainnya. */
export function readableGroups(actor: Actor): FieldGroup[] {
  if (!has(actor, "clients.read")) return [];
  return groups.filter(([, group]) => has(actor, group.read)).map(([name]) => name);
}

/** Kolom yang boleh di-`SELECT` untuk pengguna ini. */
export function readableFields(actor: Actor): ClientField[] {
  return readableGroups(actor).flatMap((name) => [...FIELD_GROUPS[name].fields]);
}

/** Mengisi butuh izin mengubah sekaligus melihat. Kolom lain ditolak, bukan diabaikan. */
export function assertWritable(actor: Actor, fields: readonly string[]): void {
  const readable = readableGroups(actor);
  const isWritable = (field: string) =>
    groups.some(
      ([name, group]) =>
        group.fields.includes(field) &&
        group.write !== null &&
        has(actor, group.write) &&
        readable.includes(name),
    );
  if (!fields.every(isWritable))
    throw new ForbiddenError("Anda tidak punya izin mengisi sebagian data klien ini.");
}
