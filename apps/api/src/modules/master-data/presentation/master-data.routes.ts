import {
  type CreateOption,
  createOptionSchema,
  type MoveOption,
  moveOptionSchema,
  type Option,
  type OptionListQuery,
  optionListQuerySchema,
  type Page,
  type UpdateOption,
  updateOptionSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type MasterDataServices = {
  moveOption: (actor: Actor, id: string, input: MoveOption) => Promise<Option>;
  listOptions: (query: OptionListQuery) => Promise<Page<Option>>;
  createOption: (actor: Actor, input: CreateOption) => Promise<Option>;
  updateOption: (actor: Actor, id: string, input: UpdateOption) => Promise<Option>;
};

export function createMasterDataRoutes(services: (env: Env) => MasterDataServices): Hono<HttpEnv> {
  const canManage = requires("master-data.manage");

  return new Hono<HttpEnv>()
    .get("/options", canManage, validate("query", optionListQuerySchema), async (c) =>
      c.json(await services(c.env).listOptions(c.req.valid("query"))),
    )
    .post("/options", canManage, sameActor, validate("json", createOptionSchema), async (c) =>
      c.json(
        { data: await services(c.env).createOption(c.get("actor"), c.req.valid("json")) },
        201,
      ),
    )
    .post(
      "/options/:id/move",
      canManage,
      sameActor,
      validate("json", moveOptionSchema),
      async (c) =>
        c.json({
          data: await services(c.env).moveOption(
            c.get("actor"),
            c.req.param("id"),
            c.req.valid("json"),
          ),
        }),
    )
    .patch("/options/:id", canManage, sameActor, validate("json", updateOptionSchema), async (c) =>
      c.json({
        data: await services(c.env).updateOption(
          c.get("actor"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      }),
    );
}
