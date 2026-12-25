import { Hono } from "hono";
import {
  auditServices,
  authServices,
  clientServices,
  consultantImportServices,
  consultantServices,
  crmServices,
  identityServices,
  masterDataServices,
  ownProfileServices,
  regionServices,
  resolveActor,
  systemServices,
} from "./composition-root";
import { createAuditRoutes } from "./modules/audit/presentation/audit.routes";
import { createClientRoutes } from "./modules/clients/presentation/clients.routes";
import { createCrmRoutes } from "./modules/clients/presentation/crm.routes";
import { createConsultantRoutes } from "./modules/consultants/presentation/consultants.routes";
import { createConsultantImportRoutes } from "./modules/consultants/presentation/import.routes";
import { createOwnProfileRoutes } from "./modules/consultants/presentation/own-profile.routes";
import { type AuthServices, createAuthRoutes } from "./modules/identity/presentation/auth.routes";
import { createIdentityRoutes } from "./modules/identity/presentation/identity.routes";
import { createMasterDataRoutes } from "./modules/master-data/presentation/master-data.routes";
import { createRegionRoutes } from "./modules/master-data/presentation/regions.routes";
import { createSystemRoutes } from "./modules/system/presentation/system.routes";
import { accessLog } from "./platform/http/access-log";
import { type ActorResolver, authenticate } from "./platform/http/authenticate";
import { handleError, handleNotFound } from "./platform/http/error-handler";
import type { HttpEnv } from "./platform/http/http-env";
import { requestId } from "./platform/http/request-id";
import { sameOrigin } from "./platform/http/same-origin";
import { securityHeaders } from "./platform/http/security-headers";

/** Pengganti untuk test. */
type Options = {
  resolveActor?: ActorResolver;
  authServices?: (env: Env, request: Request) => AuthServices;
};

export function createApp(options: Options = {}): Hono<HttpEnv> {
  const app = new Hono<HttpEnv>();

  app.use(requestId, accessLog, securityHeaders, sameOrigin);
  app.onError(handleError);
  app.notFound(handleNotFound);

  // Publik: hanya route di atas baris `authenticate`.
  app.route("/api/v1", createSystemRoutes(systemServices));
  app.route("/auth", createAuthRoutes(options.authServices ?? authServices));

  // Butuh login: semua route di bawah ini.
  app.use("/api/v1/*", authenticate(options.resolveActor ?? resolveActor));
  app.route("/api/v1", createIdentityRoutes(identityServices));
  app.route("/api/v1/admin", createMasterDataRoutes(masterDataServices));
  app.route("/api/v1/admin", createAuditRoutes(auditServices));
  app.route("/api/v1/regions", createRegionRoutes(regionServices));
  app.route("/api/v1/clients", createClientRoutes(clientServices));
  app.route("/api/v1/crm", createCrmRoutes(crmServices));
  app.route("/api/v1/consultants", createConsultantRoutes(consultantServices));
  app.route("/api/v1/consultants/import", createConsultantImportRoutes(consultantImportServices));
  app.route("/api/v1/me/consultant-profile", createOwnProfileRoutes(ownProfileServices));

  return app;
}
