import {
  type ClientStageKey,
  type CrmBoard,
  type CrmBoardQuery,
  type CrmColumn,
  type CrmColumnQuery,
  type CrmSettings,
  clientStageKeySchema,
  crmBoardQuerySchema,
  crmColumnQuerySchema,
  type OrderCrmColumns,
  orderCrmColumnsSchema,
  type UpdateCrmColumn,
  type UpdateCrmStage,
  updateCrmColumnSchema,
  updateCrmStageSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError } from "../../../kernel/app-error";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type CrmServices = {
  getBoard: (actor: Actor, view: CrmBoardQuery) => Promise<CrmBoard>;
  getColumn: (actor: Actor, key: string, view: CrmColumnQuery) => Promise<CrmColumn>;
  getSettings: (actor: Actor) => Promise<CrmSettings>;
  updateStage: (actor: Actor, key: ClientStageKey, input: UpdateCrmStage) => Promise<CrmSettings>;
  updateColumn: (actor: Actor, key: string, input: UpdateCrmColumn) => Promise<CrmSettings>;
  orderColumns: (actor: Actor, input: OrderCrmColumns) => Promise<CrmSettings>;
};

function stageKeyOf(value: string): ClientStageKey {
  const key = clientStageKeySchema.safeParse(value);
  if (!key.success) throw new NotFoundError("Tahap ini tidak ditemukan.");
  return key.data;
}

/** Papan klien, serta pengaturan nama tahap dan kolomnya, yang selalu menjawab keadaan terbaru. */
export function createCrmRoutes(services: (env: Env) => CrmServices): Hono<HttpEnv> {
  const canManage = requires("crm-stages.manage");
  // Cakupannya harus `all`; diperiksa use case, jadi `assigned` tidak membuka CRM pusat.
  const canRead = requires("clients.read");

  return new Hono<HttpEnv>()
    .get("/board", canRead, validate("query", crmBoardQuerySchema), async (c) =>
      c.json({ data: await services(c.env).getBoard(c.get("actor"), c.req.valid("query")) }),
    )
    .get("/board/columns/:key", canRead, validate("query", crmColumnQuerySchema), async (c) => {
      const { getColumn } = services(c.env);
      const data = await getColumn(c.get("actor"), c.req.param("key"), c.req.valid("query"));
      return c.json({ data });
    })
    .get("/settings", canManage, async (c) =>
      c.json({ data: await services(c.env).getSettings(c.get("actor")) }),
    )
    .patch(
      "/stages/:key",
      canManage,
      sameActor,
      validate("json", updateCrmStageSchema),
      async (c) => {
        const { updateStage } = services(c.env);
        const key = stageKeyOf(c.req.param("key"));
        return c.json({ data: await updateStage(c.get("actor"), key, c.req.valid("json")) });
      },
    )
    .patch(
      "/columns/:key",
      canManage,
      sameActor,
      validate("json", updateCrmColumnSchema),
      async (c) => {
        const { updateColumn } = services(c.env);
        const data = await updateColumn(c.get("actor"), c.req.param("key"), c.req.valid("json"));
        return c.json({ data });
      },
    )
    .put(
      "/column-order",
      canManage,
      sameActor,
      validate("json", orderCrmColumnsSchema),
      async (c) =>
        c.json({ data: await services(c.env).orderColumns(c.get("actor"), c.req.valid("json")) }),
    );
}
