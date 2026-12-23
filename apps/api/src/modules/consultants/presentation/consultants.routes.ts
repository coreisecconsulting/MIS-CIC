import {
  type ConsultantDetail,
  type ConsultantFilterOption,
  type ConsultantFormOption,
  type ConsultantListQuery,
  type ConsultantSummary,
  type CreateConsultant,
  type CreatedConsultant,
  consultantListQuerySchema,
  createConsultantSchema,
  type LinkableUser,
  type LinkableUserQuery,
  type LinkConsultant,
  linkableUserQuerySchema,
  linkConsultantSchema,
  type Page,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { validate } from "../../../platform/http/validate";

export type ConsultantServices = {
  listConsultants: (actor: Actor, query: ConsultantListQuery) => Promise<Page<ConsultantSummary>>;
  listFilterOptions: (actor: Actor) => Promise<ConsultantFilterOption[]>;
  createConsultant: (actor: Actor, input: CreateConsultant) => Promise<CreatedConsultant>;
  linkConsultant: (actor: Actor, input: LinkConsultant) => Promise<CreatedConsultant>;
  getConsultant: (actor: Actor, id: string) => Promise<ConsultantDetail>;
  listLinkableUsers: (actor: Actor, query: LinkableUserQuery) => Promise<LinkableUser[]>;
  listFormOptions: (actor: Actor) => Promise<ConsultantFormOption[]>;
};

/** `requires` memeriksa izin; cakupan (`all` atau `own`) dan izin kolom diperiksa use case. */
export function createConsultantRoutes(services: (env: Env) => ConsultantServices): Hono<HttpEnv> {
  const canRead = requires("consultants.read");
  const canManage = requires("consultants.manage");

  return new Hono<HttpEnv>()
    .get("/", canRead, validate("query", consultantListQuerySchema), async (c) =>
      c.json(await services(c.env).listConsultants(c.get("actor"), c.req.valid("query"))),
    )
    .get("/filter-options", canRead, async (c) =>
      c.json({ data: await services(c.env).listFilterOptions(c.get("actor")) }),
    )
    .post("/", canManage, validate("json", createConsultantSchema), async (c) => {
      const data = await services(c.env).createConsultant(c.get("actor"), c.req.valid("json"));
      return c.json({ data }, 201);
    })
    .post("/link", canManage, validate("json", linkConsultantSchema), async (c) => {
      const data = await services(c.env).linkConsultant(c.get("actor"), c.req.valid("json"));
      return c.json({ data }, 201);
    })
    .get("/linkable-users", canManage, validate("query", linkableUserQuerySchema), async (c) =>
      c.json({
        data: await services(c.env).listLinkableUsers(c.get("actor"), c.req.valid("query")),
      }),
    )
    .get("/form-options", canManage, async (c) =>
      c.json({ data: await services(c.env).listFormOptions(c.get("actor")) }),
    )
    .get("/:id", canRead, async (c) =>
      c.json({ data: await services(c.env).getConsultant(c.get("actor"), c.req.param("id")) }),
    );
}
