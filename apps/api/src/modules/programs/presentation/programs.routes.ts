import {
  type CreateProgram,
  createProgramSchema,
  type MoveProgram,
  moveProgramSchema,
  type Page,
  type Program,
  type PublicService,
  type UpdateProgram,
  updateProgramSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { RateLimitedError } from "../../../kernel/app-error";
import { requires } from "../../../platform/http/authenticate";
import { clientNetwork } from "../../../platform/http/client-network";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type ProgramServices = {
  list: () => Promise<Page<Program>>;
  create: (actor: Actor, input: CreateProgram) => Promise<Program>;
  update: (actor: Actor, id: string, input: UpdateProgram) => Promise<Program>;
  move: (actor: Actor, id: string, input: MoveProgram) => Promise<Program>;
};

/** Master Layanan, diatur Super Admin. */
export function createProgramRoutes(services: (env: Env) => ProgramServices): Hono<HttpEnv> {
  const canManage = requires("master-data.manage");
  return new Hono<HttpEnv>()
    .get("/", canManage, sameActor, async (c) => c.json(await services(c.env).list()))
    .post("/", canManage, sameActor, validate("json", createProgramSchema), async (c) =>
      c.json({ data: await services(c.env).create(c.get("actor"), c.req.valid("json")) }, 201),
    )
    .patch("/:id", canManage, sameActor, validate("json", updateProgramSchema), async (c) =>
      c.json({
        data: await services(c.env).update(c.get("actor"), c.req.param("id"), c.req.valid("json")),
      }),
    )
    .post("/:id/move", canManage, sameActor, validate("json", moveProgramSchema), async (c) =>
      c.json({
        data: await services(c.env).move(c.get("actor"), c.req.param("id"), c.req.valid("json")),
      }),
    );
}

export type PublicServiceServices = {
  /** `false` bila pengunjung dari jaringan ini sudah terlalu sering meminta. */
  allowsRequest: (network: string) => Promise<boolean>;
  listPublic: () => Promise<PublicService[]>;
};

/**
 * Layanan di halaman depan, tanpa login. Tidak disimpan di mana pun: isinya belasan baris, sama
 * murahnya dengan memeriksa simpanan, dan layanan yang dimatikan langsung hilang.
 */
export function createPublicServiceRoutes(services: (env: Env) => PublicServiceServices) {
  return new Hono<HttpEnv>().get("/landing/services", async (c) => {
    const { allowsRequest, listPublic } = services(c.env);
    c.header("Cache-Control", "no-store");
    if (!(await allowsRequest(clientNetwork(c.req.raw.headers)))) {
      c.header("Retry-After", "60");
      throw new RateLimitedError("Terlalu banyak permintaan. Coba lagi sebentar lagi.");
    }
    return c.json({ data: await listPublic() });
  });
}
