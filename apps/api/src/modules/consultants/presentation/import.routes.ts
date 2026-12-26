import {
  type ConsultantImportRequest,
  type ConsultantImportResult,
  consultantImportRequestSchema,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { requireConsultantBulkData } from "../../../platform/http/require-consultant-bulk-data";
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
    requireConsultantBulkData,
    validate("json", consultantImportRequestSchema),
    async (c) =>
      c.json({
        data: await services(c.env).importConsultants(c.get("actor"), c.req.valid("json")),
      }),
  );
}
