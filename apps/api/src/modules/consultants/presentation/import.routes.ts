import {
  CONSULTANT_IMPORT_MAX_BYTES,
  type ConsultantImportRequest,
  type ConsultantImportResult,
  consultantImportRequestSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import { bodyLimit } from "../../../platform/http/body-limit";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type ConsultantImportServices = {
  importConsultants: (
    actor: Actor,
    request: ConsultantImportRequest,
  ) => Promise<ConsultantImportResult[]>;
};

export function createConsultantImportRoutes(
  services: (env: Env) => ConsultantImportServices,
): Hono<HttpEnv> {
  return new Hono<HttpEnv>().post(
    "/",
    requires("consultants.manage"),
    sameActor,
    bodyLimit(CONSULTANT_IMPORT_MAX_BYTES),
    validate("json", consultantImportRequestSchema),
    async (c) =>
      c.json({
        data: await services(c.env).importConsultants(c.get("actor"), c.req.valid("json")),
      }),
  );
}
