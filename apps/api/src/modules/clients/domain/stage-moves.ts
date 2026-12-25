import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ForbiddenError } from "../../../kernel/app-error";
import { assertWritesNotes, writesNotes } from "./notes";
import { STAGES, type StageKey, stageNumber } from "./stages";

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

const has = (actor: Actor, permission: Permission) => actor.permissions.get(permission) === "all";
const isPermitted = (move: Move, actor: Actor) =>
  move.permissions.every((permission) => has(actor, permission));
const lacksAgreement = (client: StageState, to: StageKey) =>
  isEngagement(stageNumber(to)) && !client.hasAgreement;

/** Ditolak sebelum kliennya dibaca, supaya yang hanya boleh melihat selalu mendapat 403. */
export function assertMovesStages(actor: Actor): void {
  const moves = has(actor, "clients.crm.manage") || has(actor, "clients.engagement.manage");
  if (!moves || !has(actor, "clients.read"))
    throw new ForbiddenError("Anda tidak punya izin memindahkan tahap klien.");
}

/** Tujuan yang akan diterima `assertMove` bagi pengguna ini, dengan alasan bila diminta. */
export function allowedMoves(
  client: StageState,
  actor: Actor,
): { key: StageKey; kind: MoveKind; needsReason: boolean }[] {
  if (client.archivedAt !== null || !has(actor, "clients.read")) return [];
  return STAGES.flatMap(({ key }) => {
    const move = findMove(client.stage, key);
    if (!move || !isPermitted(move, actor) || lacksAgreement(client, key)) return [];
    if (move.needsReason && !writesNotes(actor)) return [];
    return [{ key, kind: move.kind, needsReason: move.needsReason }];
  });
}

/**
 * Tujuan tombol Maju di papan: satu tahap berikutnya dari tahap 1 sampai 7 (PHASE_4_PLAN 2A), bila
 * pengguna ini boleh. Dari tahap 7 Akadnya pasti sudah tercatat, dan `assertMove` memeriksanya lagi.
 */
export function nextStage(from: StageKey, actor: Actor): StageKey | null {
  const next = STAGES[stageNumber(from)]?.key;
  if (!next || stageNumber(from) > AGREEMENT || !has(actor, "clients.read")) return null;
  const move = findMove(from, next);
  return move?.kind === "advance" && isPermitted(move, actor) ? next : null;
}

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
  if (!isPermitted(move, actor))
    throw new ForbiddenError("Anda tidak punya izin memindahkan klien ke tahap itu.");
  if (lacksAgreement(client, to))
    throw new BusinessRuleError("Klien harus melewati Akad lebih dulu.");
  const tidy = reason?.trim() || null;
  // Alasannya catatan bebas, jadi butuh izinnya sendiri di samping izin memindahkan.
  if (tidy) assertWritesNotes(actor);
  if (move.needsReason && !tidy) throw new BusinessRuleError("Tulis alasan perpindahannya.");
  return { move, reason: tidy };
}
