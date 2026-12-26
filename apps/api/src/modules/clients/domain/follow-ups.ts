import type { Actor } from "../../../kernel/actor";
import { ForbiddenError } from "../../../kernel/app-error";
import { readableGroups } from "./fields";

/** `never`: belum punya follow up sama sekali. `unscheduled`: pernah, tetapi tidak ada yang aktif. */
export type FollowUpMarker = {
  status: "never" | "scheduled" | "today" | "overdue" | "unscheduled";
  dueOn: string | null;
};

/** Isi, penanda, dan angkanya semua mengikuti izin catatan klien, jadi QA tidak menerimanya. */
export const seesFollowUps = (actor: Actor): boolean => readableGroups(actor).includes("notes");

export function assertSeesFollowUps(actor: Actor): void {
  if (!seesFollowUps(actor)) throw new ForbiddenError("Anda tidak punya izin melihat follow up.");
}

/**
 * Penanda satu klien yang sedang berjalan. Tidak disimpan: berubah sendiri saat tanggal WIB berganti.
 * `today` dan `activeDueOn` berbentuk YYYY-MM-DD, jadi bisa dibandingkan sebagai teks.
 */
export function markerOf(
  { activeDueOn, hasAny }: { activeDueOn: string | null; hasAny: boolean },
  today: string,
): FollowUpMarker {
  if (activeDueOn === null) return { status: hasAny ? "unscheduled" : "never", dueOn: null };
  const status = activeDueOn < today ? "overdue" : activeDueOn === today ? "today" : "scheduled";
  return { status, dueOn: activeDueOn };
}

/** PIC klien, atau pengguna ini. Yang sudah nonaktif atau bukan Tim Pusat tidak diusulkan. */
export const defaultPicOf = (
  pics: readonly { id: string }[],
  clientPicId: string | null,
  actor: Actor,
): string | null =>
  [clientPicId, actor.userId].find((id) => pics.some((pic) => pic.id === id)) ?? null;
