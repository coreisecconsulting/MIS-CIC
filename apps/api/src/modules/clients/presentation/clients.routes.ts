import {
  type ClientDetail,
  type ClientFormOptions,
  type CreateClientRequest,
  type CreateClientResult,
  createClientRequestSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type ClientServices = {
  createClient: (actor: Actor, input: CreateClientRequest) => Promise<CreateClientResult>;
  getClient: (actor: Actor, id: string) => Promise<ClientDetail>;
  listFormOptions: (actor: Actor) => Promise<ClientFormOptions>;
};

/** `requires` memeriksa izin dasarnya; kelompok data yang boleh dilihat atau diisi diperiksa use case. */
export function createClientRoutes(services: (env: Env) => ClientServices): Hono<HttpEnv> {
  const canRead = requires("clients.read");
  const canManage = requires("clients.manage");

  return new Hono<HttpEnv>()
    .post("/", canManage, sameActor, validate("json", createClientRequestSchema), async (c) => {
      const data = await services(c.env).createClient(c.get("actor"), c.req.valid("json"));
      return c.json({ data }, data.status === "created" ? 201 : 200);
    })
    .get("/form-options", canManage, async (c) =>
      c.json({ data: await services(c.env).listFormOptions(c.get("actor")) }),
    )
    .get("/:id", canRead, async (c) =>
      c.json({ data: await services(c.env).getClient(c.get("actor"), c.req.param("id")) }),
    );
}
