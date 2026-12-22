import type { Permission } from "@cic/contracts";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import type { Actor } from "../../kernel/actor";
import { ForbiddenError, UnauthenticatedError } from "../../kernel/app-error";
import type { HttpEnv } from "./http-env";

export type ActorResolver = (c: Context<HttpEnv>) => Promise<Actor | null>;

/** Dipasang untuk semua route di `/api/v1` kecuali yang publik. Lihat app.ts. */
export function authenticate(resolveActor: ActorResolver) {
  return createMiddleware<HttpEnv>(async (c, next) => {
    const actor = await resolveActor(c);
    if (!actor) throw new UnauthenticatedError("Silakan masuk terlebih dahulu.");
    c.set("actor", actor);
    await next();
  });
}

/**
 * Izin tingkat modul. Pasang sebelum `validate()`, supaya orang tanpa izin tidak tahu bentuk input.
 * Akses per data, misalnya klien yang didelegasikan, diperiksa di use case.
 */
export function requires(permission: Permission) {
  return createMiddleware<HttpEnv>(async (c, next) => {
    if (!c.get("actor").permissions.has(permission)) {
      throw new ForbiddenError("Anda tidak punya izin untuk membuka atau mengubah data ini.");
    }
    await next();
  });
}
