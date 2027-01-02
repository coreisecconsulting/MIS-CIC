import {
  type ConsultationRequestPage,
  type ConsultationRequestSearch,
  type CreateConsultationRequest,
  consultationRequestSearchSchema,
  createConsultationRequestSchema,
  type OwnRequests,
  type RequestProgram,
} from "@cic/contracts";
import { Hono } from "hono";
import type { Actor } from "../../../kernel/actor";
import { requires, requiresAny } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { sameActor } from "../../../platform/http/same-actor";
import { validate } from "../../../platform/http/validate";

export type ConsultationRequestServices = {
  listOwn: (actor: Actor) => Promise<OwnRequests>;
  submit: (
    actor: Actor,
    input: CreateConsultationRequest,
  ) => Promise<{ status: "created" | "existing"; id: string }>;
};

/** Pengajuan milik member yang masuk. Pemiliknya selalu dari sesi, tidak pernah dari alamat. */
export function createConsultationRequestRoutes(
  services: (env: Env) => ConsultationRequestServices,
): Hono<HttpEnv> {
  const own = requiresAny("own", "portal.requests");
  return new Hono<HttpEnv>()
    .get("/requests", own, sameActor, async (c) =>
      c.json({ data: await services(c.env).listOwn(c.get("actor")) }),
    )
    .post(
      "/requests",
      own,
      sameActor,
      validate("json", createConsultationRequestSchema),
      async (c) => {
        const data = await services(c.env).submit(c.get("actor"), c.req.valid("json"));
        return c.json({ data }, data.status === "created" ? 201 : 200);
      },
    );
}

export type ConsultationRequestListServices = {
  search: (actor: Actor, search: ConsultationRequestSearch) => Promise<ConsultationRequestPage>;
  listPrograms: (actor: Actor) => Promise<RequestProgram[]>;
};

/** Daftar untuk Tim Pusat. Cakupan izinnya dan hak atas daftar klien diperiksa use case. */
export function createConsultationRequestListRoutes(
  services: (env: Env) => ConsultationRequestListServices,
): Hono<HttpEnv> {
  const canRead = requires("consultation-requests.read");
  return (
    new Hono<HttpEnv>()
      .get("/programs", canRead, sameActor, async (c) =>
        c.json({ data: await services(c.env).listPrograms(c.get("actor")) }),
      )
      // Membaca lewat POST, supaya kata pencarian tidak ada di alamat.
      .post(
        "/search",
        canRead,
        sameActor,
        validate("json", consultationRequestSearchSchema),
        async (c) => c.json(await services(c.env).search(c.get("actor"), c.req.valid("json"))),
      )
  );
}
