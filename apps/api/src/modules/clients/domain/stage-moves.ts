import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ForbiddenError } from "../../../kernel/app-error";
import { assertWritesNotes } from "./notes";
import { type StageKey, stageNumber } from "./stages";

type Permission = Parameters<Actor["permissions"]["get"]>[0];

/** `back` juga dipakai untuk mundur dari pendampingan lanjutan ke pendampingan. */
export type MoveKind = "advance" | "skip" | "back" | "complete" | "lose" | "reopen";
export type Move = Readonly<{
  kind: MoveKind;
  needsReason: boolean;
  permissions: readonly Permission[];
}>;

const AGREEMENT = 7;
const COMPLETED = 10;
const LOST = 11;
/** Tahap 8 sampai 10: hanya setelah Akad, dan hanya untuk pengelola pendampingan. */
const isEngagement = (stage: number) => stage > AGREEMENT && stage < LOST;

function kindOf(from: number, to: number): MoveKind | null {
  if (from === to) return null;
  if (from === COMPLETED) return to === 9 ? "reopen" : null;
  if (from === LOST) return to <= 3 ? "reopen" : null;
  if (to === LOST) return "lose";
  if (to === COMPLETED) return from >= 8 ? "complete" : null;
  if (to < from) return "back";
  if (to === from + 1) return "advance";
  // Melompat paling jauh sampai Akad, dan hanya dari tahap 1 sampai 5.
  return from <= 5 && to <= AGREEMENT ? "skip" : null;
}

/** Satu-satunya aturan perpindahan (PHASE_4_PLAN 2A). Null berarti tidak pernah boleh. */
export function findMove(fromKey: StageKey, toKey: StageKey): Move | null {
  const from = stageNumber(fromKey);
  const to = stageNumber(toKey);
  const kind = kindOf(from, to);
  if (!kind) return null;
  return {
    kind,
    needsReason: kind !== "advance" && kind !== "complete",
    permissions: [
      isEngagement(from) || isEngagement(to) ? "clients.engagement.manage" : "clients.crm.manage",
      ...(kind === "reopen" ? (["clients.reopen"] as const) : []),
    ],
  };
}

type StageState = Readonly<{
  stage: StageKey;
  archivedAt: number | null;
  /** Pernah mencapai Akad, dihitung sejak terakhir dibuka kembali dari Tidak lanjut. */
  hasAgreement: boolean;
}>;

/**
 * Memeriksa satu perpindahan di server, lewat jalan mana pun ia diminta. Mengembalikan alasan yang
 * sudah dirapikan. Database menolak hal yang sama untuk Akad, arsip, dan tahap asal (migration 0007).
 */
export function assertMove(
  client: StageState,
  to: StageKey,
  reason: string | null,
  actor: Actor,
): { move: Move; reason: string | null } {
  if (client.archivedAt !== null)
    throw new BusinessRuleError("Pulihkan klien sebelum memindahkan tahapnya.");
  const move = findMove(client.stage, to);
  if (!move) throw new BusinessRuleError("Klien tidak bisa dipindahkan ke tahap itu.");
  if (!move.permissions.every((permission) => actor.permissions.get(permission) === "all"))
    throw new ForbiddenError("Anda tidak punya izin memindahkan klien ke tahap itu.");
  if (isEngagement(stageNumber(to)) && !client.hasAgreement)
    throw new BusinessRuleError("Klien harus melewati Akad lebih dulu.");
  const tidy = reason?.trim() || null;
  // Alasannya catatan bebas, jadi butuh izinnya sendiri di samping izin memindahkan.
  if (tidy) assertWritesNotes(actor);
  if (move.needsReason && !tidy) throw new BusinessRuleError("Tulis alasan perpindahannya.");
  return { move, reason: tidy };
}
