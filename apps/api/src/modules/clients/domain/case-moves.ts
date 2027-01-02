import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, ForbiddenError } from "../../../kernel/app-error";
import { assertWritesNotes, writesNotes } from "./notes";
import type { MoveKind } from "./stage-moves";

type Permission = Parameters<Actor["permissions"]["get"]>[0];
export type CaseStage = Readonly<{
  id: string;
  label: string;
  kind: "open" | "agreement" | "running" | "completed" | "lost";
}>;
export type CaseState = Readonly<{
  pipelineKind: "general" | "follow_up" | "service";
  /** Tahap aktif pipeline-nya menurut urutan. */
  stages: readonly CaseStage[];
  stageId: string;
  isClientArchived: boolean;
  /** Pernah mencapai akad, dihitung sejak terakhir dibuka kembali dari gagal. */
  hasAgreement: boolean;
}>;
export type CaseMove = Readonly<{
  kind: MoveKind;
  needsReason: boolean;
  permissions: readonly Permission[];
}>;

const has = (actor: Actor, permission: Permission) => actor.permissions.get(permission) === "all";
const isEngagement = ({ kind }: CaseStage) => kind === "running" || kind === "completed";

function kindOf(state: CaseState, from: CaseStage, to: CaseStage): MoveKind | null {
  const path = state.stages.filter(({ kind }) => kind !== "lost" && kind !== "completed");
  const [at, target] = [path.indexOf(from), path.indexOf(to)];
  if (from.id === to.id) return null;
  if (from.kind === "lost") return to.kind === "open" ? "reopen" : null;
  // Follow-up hanya selesai lewat data kliennya, jadi tidak diselesaikan atau dibuka lagi dengan tangan.
  if (from.kind === "completed")
    return state.pipelineKind !== "follow_up" && target === path.length - 1 ? "reopen" : null;
  if (to.kind === "lost") return "lose";
  if (to.kind === "completed")
    return state.pipelineKind !== "follow_up" && (from.kind === "running" || at === path.length - 1)
      ? "complete"
      : null;
  if (target < at) return "back";
  if (target === at + 1) return "advance";
  // Melompat paling jauh sampai akad.
  return from.kind === "open" && to.kind !== "running" ? "skip" : null;
}

/**
 * Aturan perpindahan kasus. Sama dengan tahap klien (`stage-moves.ts`), tetapi memakai jenis tahap
 * supaya berlaku untuk pipeline mana pun. Null berarti tidak pernah boleh.
 */
export function findCaseMove(state: CaseState, toStageId: string): CaseMove | null {
  const from = state.stages.find(({ id }) => id === state.stageId);
  const to = state.stages.find(({ id }) => id === toStageId);
  if (!from || !to || state.pipelineKind === "general") return null;
  const kind = kindOf(state, from, to);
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

const lacksAgreement = (state: CaseState, toStageId: string) =>
  !state.hasAgreement &&
  state.stages.some(({ kind }) => kind === "agreement") &&
  state.stages.some((stage) => stage.id === toStageId && isEngagement(stage));
const isPermitted = (move: CaseMove, actor: Actor) =>
  move.permissions.every((permission) => has(actor, permission));

/** Kasus member dijaga izin member, selain itu izin klien. Tidak ada yang diturunkan dari yang lain. */
export const readsPipeline = (kind: CaseState["pipelineKind"], actor: Actor): boolean =>
  has(actor, kind === "follow_up" ? "members.read" : "clients.read");

export function allowedCaseMoves(
  state: CaseState,
  actor: Actor,
): (CaseStage & { move: MoveKind; needsReason: boolean })[] {
  if (state.isClientArchived || !readsPipeline(state.pipelineKind, actor)) return [];
  return state.stages.flatMap(({ id, label, kind }) => {
    const move = findCaseMove(state, id);
    if (!move || !isPermitted(move, actor) || lacksAgreement(state, id)) return [];
    if (move.needsReason && !writesNotes(actor)) return [];
    return [{ id, label, kind, move: move.kind, needsReason: move.needsReason }];
  });
}

/** Mengembalikan alasan yang sudah dirapikan. Database menolak hal yang sama (migration 0019). */
export function assertCaseMove(
  state: CaseState,
  toStageId: string,
  reason: string | null,
  actor: Actor,
): string | null {
  if (state.pipelineKind === "general")
    throw new BusinessRuleError("Tahap di pipeline Umum dipindahkan lewat papan klien.");
  if (state.isClientArchived)
    throw new BusinessRuleError("Pulihkan klien sebelum memindahkan kasusnya.");
  const move = findCaseMove(state, toStageId);
  if (!move) throw new BusinessRuleError("Kasus tidak bisa dipindahkan ke tahap itu.");
  if (!isPermitted(move, actor))
    throw new ForbiddenError("Anda tidak punya izin memindahkan kasus ke tahap itu.");
  if (lacksAgreement(state, toStageId))
    throw new BusinessRuleError("Kasus harus melewati akad lebih dulu.");
  const tidy = reason?.trim() || null;
  if (tidy) assertWritesNotes(actor);
  if (move.needsReason && !tidy) throw new BusinessRuleError("Tulis alasan perpindahannya.");
  return tidy;
}
