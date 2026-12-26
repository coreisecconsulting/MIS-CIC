import type { Actor } from "../../../kernel/actor";
import { ForbiddenError } from "../../../kernel/app-error";

/**
 * Catatan bebas: alasan pindah tahap, alasan tidak lanjut, dan isi follow up.
 *
 * Izinnya berdiri sendiri. Ia tidak membuka kontak pemilik, keuangan, kinerja, atau hasil assessment,
 * dan tidak memberi hak memindahkan tahap atau mengelola follow up. Catatan assessment (Phase 7)
 * tidak memakai izin ini.
 */
export function writesNotes(actor: Actor): boolean {
  return (["clients.read", "clients.notes.read", "clients.notes.manage"] as const).every(
    (permission) => actor.permissions.get(permission) === "all",
  );
}

export function assertWritesNotes(actor: Actor): void {
  if (!writesNotes(actor)) throw new ForbiddenError("Anda tidak punya izin menulis catatan klien.");
}

/** Follow up adalah pekerjaan CRM sekaligus catatan, jadi butuh keduanya. */
export const managesFollowUps = (actor: Actor): boolean =>
  writesNotes(actor) && actor.permissions.get("clients.crm.manage") === "all";

export function assertManagesFollowUps(actor: Actor): void {
  assertWritesNotes(actor);
  if (!managesFollowUps(actor))
    throw new ForbiddenError("Anda tidak punya izin mengelola follow up.");
}
