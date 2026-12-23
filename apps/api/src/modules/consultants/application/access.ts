import type { Actor } from "../../../kernel/actor";
import { ForbiddenError } from "../../../kernel/app-error";

/** Cakupan `own` milik Konsultan tidak membuka pengelolaan profil orang lain. */
export function assertManagesAll(actor: Actor): void {
  if (actor.permissions.get("consultants.manage") !== "all")
    throw new ForbiddenError("Anda tidak punya izin mengelola data konsultan.");
}

export function readsAll(actor: Actor): boolean {
  return actor.permissions.get("consultants.read") === "all";
}

export function assertReadsAll(actor: Actor): void {
  if (!readsAll(actor)) throw new ForbiddenError("Anda tidak punya izin melihat daftar konsultan.");
}

/** Izin kolom berdiri sendiri: tidak pernah diturunkan dari izin kelola atau ekspor. */
export function readsPrivate(actor: Actor): boolean {
  return readsAll(actor) && actor.permissions.get("consultants.private.read") === "all";
}

/** Kontak dan catatan tidak bisa diisi oleh orang yang tidak boleh melihatnya. */
export function assertWritesPrivate(actor: Actor): void {
  if (!readsPrivate(actor))
    throw new ForbiddenError("Anda tidak punya izin mengisi kontak dan catatan konsultan.");
}
