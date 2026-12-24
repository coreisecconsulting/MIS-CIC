import {
  type ConsultantAvailability,
  type ConsultantVersion,
  consultantAvailabilitySchema,
  type OwnConsultant,
  type UpdateOwnConsultant,
  updateOwnConsultantSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type OwnProfileServices = {
  getOwnConsultant: (actor: Actor) => Promise<OwnConsultant | null>;
  updateOwnConsultant: (actor: Actor, input: UpdateOwnConsultant) => Promise<ConsultantVersion>;
  setOwnAvailability: (actor: Actor, input: ConsultantAvailability) => Promise<ConsultantVersion>;
};

/** Profil milik pengguna yang masuk. Tidak menerima ID, jadi cakupan `own` sudah cukup. */
export function createOwnProfileRoutes(services: (env: Env) => OwnProfileServices): Hono<HttpEnv> {
  const canManage = requires("consultants.manage");

  return new Hono<HttpEnv>()
    .get("/", requires("consultants.read"), async (c) =>
      c.json({ data: await services(c.env).getOwnConsultant(c.get("actor")) }),
    )
    .patch("/", canManage, sameActor, validate("json", updateOwnConsultantSchema), async (c) =>
      c.json({
        data: await services(c.env).updateOwnConsultant(c.get("actor"), c.req.valid("json")),
      }),
    )
    .put(
      "/availability",
      canManage,
      sameActor,
      validate("json", consultantAvailabilitySchema),
      async (c) =>
        c.json({
          data: await services(c.env).setOwnAvailability(c.get("actor"), c.req.valid("json")),
        }),
    );
}
