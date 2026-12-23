import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { createMiddleware } from "hono/factory";
import { ConflictError } from "../../../kernel/app-error";
import type { HttpEnv } from "../../../platform/http/http-env";

/**
 * Setiap penulisan menyebut pengguna yang membuka layarnya. Cookie sesi dipakai bersama semua tab,
 * jadi tanpa ini isian satu pengguna bisa tersimpan atas nama pengguna lain yang masuk sesudahnya.
 *
 * Dibandingkan dengan aktor dari request yang sama, sehingga tidak ada jeda antara pemeriksaan dan
 * penyimpanan. Ini bukan pengganti login atau izin, dan header yang tidak ada juga ditolak.
 */
export const sameActor = createMiddleware<HttpEnv>(async (c, next) => {
  if (c.req.header(EXPECTED_ACTOR_HEADER) !== c.get("actor").userId)
    throw new ConflictError("Akun yang masuk sudah berganti. Tidak ada yang disimpan.");
  await next();
});
