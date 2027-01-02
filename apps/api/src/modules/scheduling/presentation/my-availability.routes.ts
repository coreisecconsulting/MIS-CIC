import {
  type CreateDateException,
  createDateExceptionSchema,
  type DateException,
  type MyAvailabilityResponse,
  type UpdateWeeklySchedule,
  updateWeeklyScheduleSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type MyAvailabilityServices = {
  getMyAvailability: (actor: Actor) => Promise<MyAvailabilityResponse["data"]>;
  updateWeeklySchedule: (actor: Actor, input: UpdateWeeklySchedule) => Promise<{ version: number }>;
  addDateException: (actor: Actor, input: CreateDateException) => Promise<DateException>;
  revokeDateException: (actor: Actor, id: string) => Promise<void>;
};

/** Jadwal milik pengguna yang masuk. Tidak menerima ID konsultan, jadi cakupan `own` sudah cukup. */
export function createMyAvailabilityRoutes(
  services: (env: Env) => MyAvailabilityServices,
): Hono<HttpEnv> {
  const canRespond = requires("scheduling.respond");

  return new Hono<HttpEnv>()
    .get("/", canRespond, sameActor, async (c) =>
      c.json({ data: await services(c.env).getMyAvailability(c.get("actor")) }),
    )
    .put(
      "/weekly",
      canRespond,
      sameActor,
      validate("json", updateWeeklyScheduleSchema),
      async (c) =>
        c.json({
          data: await services(c.env).updateWeeklySchedule(c.get("actor"), c.req.valid("json")),
        }),
    )
    .post(
      "/exceptions",
      canRespond,
      sameActor,
      validate("json", createDateExceptionSchema),
      async (c) =>
        c.json(
          { data: await services(c.env).addDateException(c.get("actor"), c.req.valid("json")) },
          201,
        ),
    )
    .delete("/exceptions/:id", canRespond, sameActor, async (c) => {
      await services(c.env).revokeDateException(c.get("actor"), c.req.param("id"));
      return c.body(null, 204);
    });
}
