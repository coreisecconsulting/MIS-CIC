import { type AuditLogPage, type AuditLogQuery, auditLogQuerySchema } from "@cic/contracts";
import { Hono } from "hono";
import { requires } from "../../../platform/http/authenticate";
import type { HttpEnv } from "../../../platform/http/http-env";
import { validate } from "../../../platform/http/validate";

export type AuditServices = {
  listAuditLogs: (query: AuditLogQuery) => Promise<AuditLogPage>;
};

/** Riwayat Aktivitas: hanya baca. Tidak ada route untuk mengubah atau menghapus catatan. */
export function createAuditRoutes(services: (env: Env) => AuditServices): Hono<HttpEnv> {
  return new Hono<HttpEnv>().get(
    "/audit-logs",
    requires("audit-logs.read"),
    validate("query", auditLogQuerySchema),
    async (c) => c.json(await services(c.env).listAuditLogs(c.req.valid("query"))),
  );
}
