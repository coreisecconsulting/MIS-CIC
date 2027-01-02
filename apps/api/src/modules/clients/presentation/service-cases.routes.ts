import {
  type MoveServiceCase,
  moveServiceCaseSchema,
  type OpenServiceCase,
  type OwnerCasesQuery,
  openServiceCaseSchema,
  ownerCasesQuerySchema,
  type Pipeline,
  type ServiceCase,
  type ServiceCaseDetail,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires, requiresAny } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type ServiceCaseServices = {
  listPipelines: (actor: Actor) => Promise<Pipeline[]>;
  listOfOwner: (actor: Actor, owner: OwnerCasesQuery) => Promise<ServiceCase[]>;
  get: (actor: Actor, id: string) => Promise<ServiceCaseDetail>;
  open: (actor: Actor, input: OpenServiceCase) => Promise<{ id: string; version: number }>;
  move: (actor: Actor, id: string, input: MoveServiceCase) => Promise<{ version: number }>;
};

/** Hak atas setiap kasus diperiksa use case menurut jenis pipeline-nya. */
export function createServiceCaseRoutes(
  services: (env: Env) => ServiceCaseServices,
): Hono<HttpEnv> {
  const canRead = requiresAny("all", "clients.read", "members.read");
  return new Hono<HttpEnv>()
    .get("/pipelines", canRead, sameActor, async (c) =>
      c.json({ data: await services(c.env).listPipelines(c.get("actor")) }),
    )
    .get("/", canRead, sameActor, validate("query", ownerCasesQuerySchema), async (c) =>
      c.json({ data: await services(c.env).listOfOwner(c.get("actor"), c.req.valid("query")) }),
    )
    .get("/:id", canRead, sameActor, async (c) =>
      c.json({ data: await services(c.env).get(c.get("actor"), c.req.param("id")) }),
    )
    .post(
      "/",
      requires("clients.crm.manage"),
      sameActor,
      validate("json", openServiceCaseSchema),
      async (c) =>
        c.json({ data: await services(c.env).open(c.get("actor"), c.req.valid("json")) }, 201),
    )
    .post(
      "/:id/stage",
      requiresAny("all", "clients.crm.manage", "clients.engagement.manage"),
      sameActor,
      validate("json", moveServiceCaseSchema),
      async (c) =>
        c.json({
          data: await services(c.env).move(c.get("actor"), c.req.param("id"), c.req.valid("json")),
        }),
    );
}
