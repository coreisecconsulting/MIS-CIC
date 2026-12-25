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
   * Alasan tidak lanjut. Tidak diisi langsung, melainkan ikut perpindahan tahapnya; siapa yang boleh
   * menulisnya ada di notes.ts, bersama alasan pindah tahap dan follow up.
   */
  notes: { read: "clients.notes.read", write: null, fields: ["lostReason"] },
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

/** Saringan, urutan, dan kartu papan memakai kelompok ini, jadi tanpa salah satunya ditolak. */
const LISTED: readonly FieldGroup[] = ["summary", "business", "system", "origin"];

/** Untuk daftar dan papan. Mengembalikan semua kelompok yang boleh dilihat. */
export function assertReadsList(actor: Actor): FieldGroup[] {
  const readable = readableGroups(actor);
  if (!LISTED.every((group) => readable.includes(group)))
    throw new ForbiddenError("Anda tidak punya izin melihat daftar klien.");
  return readable;
}

/** Kolom yang boleh di-`SELECT` untuk pengguna ini. */
export function readableFields(actor: Actor): ClientField[] {
  return readableGroups(actor).flatMap((name) => [...FIELD_GROUPS[name].fields]);
}

/** Mengisi butuh izin mengubah sekaligus melihat. */
export function isWritable(actor: Actor, field: string): boolean {
  const readable = readableGroups(actor);
  return groups.some(
    ([name, group]) =>
      group.fields.includes(field) &&
      group.write !== null &&
      has(actor, group.write) &&
      readable.includes(name),
  );
}

/** Tanpa hak atas tiga isian wajib, tidak ada klien yang bisa dibuat. */
export const assertCreatesClients = (actor: Actor): void =>
  assertWritable(actor, ["businessName", "ownerName", "ownerPhoneE164"]);

/** Arsip dan pulihkan punya izin sendiri. Boleh mengubah saja tidak cukup. */
export function assertArchives(actor: Actor): void {
  if (!has(actor, "clients.archive") || !has(actor, "clients.read"))
    throw new ForbiddenError("Anda tidak punya izin mengarsipkan atau memulihkan klien.");
}

/** Kolom di luar haknya ditolak, bukan diabaikan. */
export function assertWritable(actor: Actor, fields: readonly string[]): void {
  if (!fields.every((field) => isWritable(actor, field)))
    throw new ForbiddenError("Anda tidak punya izin mengisi sebagian data klien ini.");
}
