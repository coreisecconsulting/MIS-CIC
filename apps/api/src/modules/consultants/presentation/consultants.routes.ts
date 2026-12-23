import {
  type ConsultantDetail,
  type ConsultantExportPage,
  type ConsultantExportQuery,
  type ConsultantFilterOption,
  type ConsultantFormOption,
  type ConsultantListQuery,
  type ConsultantSummary,
  type ConsultantVersion,
  type CreateConsultant,
  type CreatedConsultant,
  consultantExportQuerySchema,
  consultantListQuerySchema,
  consultantVersionSchema,
  createConsultantSchema,
  type LinkableUser,
  type LinkableUserQuery,
  type LinkConsultant,
  linkableUserQuerySchema,
  linkConsultantSchema,
  type Page,
  type UpdateConsultant,
  updateConsultantSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { validate } from "../../../platform/http/validate";
import { sameActor } from "./same-actor";

export type ConsultantServices = {
  exportConsultants: (actor: Actor, query: ConsultantExportQuery) => Promise<ConsultantExportPage>;
  listConsultants: (actor: Actor, query: ConsultantListQuery) => Promise<Page<ConsultantSummary>>;
  listFilterOptions: (actor: Actor) => Promise<ConsultantFilterOption[]>;
  createConsultant: (actor: Actor, input: CreateConsultant) => Promise<CreatedConsultant>;
  linkConsultant: (actor: Actor, input: LinkConsultant) => Promise<CreatedConsultant>;
  getConsultant: (actor: Actor, id: string) => Promise<ConsultantDetail>;
  listLinkableUsers: (actor: Actor, query: LinkableUserQuery) => Promise<LinkableUser[]>;
  listFormOptions: (actor: Actor) => Promise<ConsultantFormOption[]>;
  updateConsultant: (
    actor: Actor,
    id: string,
    input: UpdateConsultant,
  ) => Promise<ConsultantVersion>;
  archiveConsultant: (actor: Actor, id: string, version: number) => Promise<ConsultantVersion>;
  restoreConsultant: (actor: Actor, id: string, version: number) => Promise<ConsultantVersion>;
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
    .post("/", canManage, sameActor, validate("json", createConsultantSchema), async (c) => {
      const data = await services(c.env).createConsultant(c.get("actor"), c.req.valid("json"));
      return c.json({ data }, 201);
    })
    .post(
      "/export",
      requires("consultants.export"),
      sameActor,
      validate("json", consultantExportQuerySchema),
      async (c) =>
        c.json(await services(c.env).exportConsultants(c.get("actor"), c.req.valid("json"))),
    )
    .post("/link", canManage, sameActor, validate("json", linkConsultantSchema), async (c) => {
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
    )
    .patch("/:id", canManage, sameActor, validate("json", updateConsultantSchema), async (c) =>
      c.json({
        data: await services(c.env).updateConsultant(
          c.get("actor"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      }),
    )
    .post(
      "/:id/archive",
      canManage,
      sameActor,
      validate("json", consultantVersionSchema),
      async (c) => {
        const { version } = c.req.valid("json");
        const { id } = c.req.param();
        const data = await services(c.env).archiveConsultant(c.get("actor"), id, version);
        return c.json({ data });
      },
    )
    .post(
      "/:id/restore",
      canManage,
      sameActor,
      validate("json", consultantVersionSchema),
      async (c) => {
        const { version } = c.req.valid("json");
        const { id } = c.req.param();
        const data = await services(c.env).restoreConsultant(c.get("actor"), id, version);
        return c.json({ data });
      },
    );
}
