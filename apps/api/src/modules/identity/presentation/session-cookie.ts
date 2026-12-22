import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { SESSION_MAX_MS } from "../domain/session";

const NAME = "cic_session";

export const readSessionToken = (c: Context): string | undefined => getCookie(c, NAME, "host");

export function writeSessionToken(c: Context, token: string): void {
  setCookie(c, NAME, token, {
    prefix: "host",
    httpOnly: true,
    secure: true,
    // Bukan Strict, supaya pengguna yang membuka link dari email tetap terlihat login.
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_MAX_MS / 1000,
  });
}

export function clearSessionToken(c: Context): void {
  deleteCookie(c, NAME, { prefix: "host", secure: true, path: "/" });
}
