import {
  type ClosedDate,
  type ConsultationShift,
  type CreateShift,
  closedDateSchema,
  createShiftSchema,
  type SchedulingSettings,
  type SchedulingSetup,
  schedulingSettingsSchema,
  type UpdateShift,
  updateShiftSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type SchedulingSetupServices = {
  getSetup: (actor: Actor) => Promise<SchedulingSetup>;
  updateSettings: (actor: Actor, input: SchedulingSettings) => Promise<SchedulingSettings>;
  createShift: (actor: Actor, input: CreateShift) => Promise<ConsultationShift>;
  updateShift: (actor: Actor, id: string, input: UpdateShift) => Promise<ConsultationShift>;
  listClosedDates: (actor: Actor) => Promise<ClosedDate[]>;
  addClosedDate: (actor: Actor, input: ClosedDate) => Promise<ClosedDate>;
  removeClosedDate: (actor: Actor, closedOn: string) => Promise<void>;
};

/** `requires` memeriksa izin; cakupan `all` diperiksa use case. */
export function createSchedulingSetupRoutes(
  services: (env: Env) => SchedulingSetupServices,
): Hono<HttpEnv> {
  const canManage = requires("master-data.manage");
  const canClose = requires("scheduling.needs.manage");

  return new Hono<HttpEnv>()
    .get("/settings", canManage, sameActor, async (c) =>
      c.json({ data: await services(c.env).getSetup(c.get("actor")) }),
    )
    .patch(
      "/settings",
      canManage,
      sameActor,
      validate("json", schedulingSettingsSchema),
      async (c) =>
        c.json({
          data: await services(c.env).updateSettings(c.get("actor"), c.req.valid("json")),
        }),
    )
    .post("/shifts", canManage, sameActor, validate("json", createShiftSchema), async (c) =>
      c.json({ data: await services(c.env).createShift(c.get("actor"), c.req.valid("json")) }, 201),
    )
    .patch("/shifts/:id", canManage, sameActor, validate("json", updateShiftSchema), async (c) =>
      c.json({
        data: await services(c.env).updateShift(
          c.get("actor"),
          c.req.param("id"),
          c.req.valid("json"),
        ),
      }),
    )
    .get("/closed-dates", requires("scheduling.read"), sameActor, async (c) =>
      c.json({ data: await services(c.env).listClosedDates(c.get("actor")) }),
    )
    .post("/closed-dates", canClose, sameActor, validate("json", closedDateSchema), async (c) =>
      c.json(
        { data: await services(c.env).addClosedDate(c.get("actor"), c.req.valid("json")) },
        201,
      ),
    )
    .delete("/closed-dates/:date", canClose, sameActor, async (c) => {
      await services(c.env).removeClosedDate(c.get("actor"), c.req.param("date"));
      return c.body(null, 204);
    });
}
