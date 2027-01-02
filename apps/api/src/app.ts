import { type Context, Hono } from "hono";
import {
  accountImportServices,
  auditServices,
  authServices,
  clientImportServices,
  clientServices,
  consultantImportServices,
  consultantServices,
  consultationRequestListServices,
  consultationRequestServices,
  crmServices,
  dashboardServices,
  identityServices,
  masterDataServices,
  memberProfileServices,
  memberServices,
  ownProfileServices,
  programServices,
  projectServices,
  publicConsultantServices,
  publicServiceServices,
  regionServices,
  registrationServices,
  resolveActor,
  serviceCaseServices,
  systemServices,
} from "./composition-root";
import type { Actor, SessionActor } from "./kernel/actor";
import { createAuditRoutes } from "./modules/audit/presentation/audit.routes";
import { createClientImportRoutes } from "./modules/clients/presentation/client-import.routes";
import { createClientRoutes } from "./modules/clients/presentation/clients.routes";
import {
  createConsultationRequestListRoutes,
  createConsultationRequestRoutes,
} from "./modules/clients/presentation/consultation-requests.routes";
import { createCrmRoutes } from "./modules/clients/presentation/crm.routes";
import { createServiceCaseRoutes } from "./modules/clients/presentation/service-cases.routes";
import { createConsultantRoutes } from "./modules/consultants/presentation/consultants.routes";
import { createConsultantImportRoutes } from "./modules/consultants/presentation/import.routes";
import { createOwnProfileRoutes } from "./modules/consultants/presentation/own-profile.routes";
import { createPublicConsultantRoutes } from "./modules/consultants/presentation/public-consultants.routes";
import { createAccountImportRoutes } from "./modules/identity/presentation/account-import.routes";
import { type AuthServices, createAuthRoutes } from "./modules/identity/presentation/auth.routes";
import { createIdentityRoutes } from "./modules/identity/presentation/identity.routes";
import { createMemberProfileRoutes } from "./modules/identity/presentation/member-profile.routes";
import {
  createRegistrationRoutes,
  type RegistrationServices,
} from "./modules/identity/presentation/member-registration.routes";
import { createMemberRoutes } from "./modules/identity/presentation/members.routes";
import { createMasterDataRoutes } from "./modules/master-data/presentation/master-data.routes";
import { createRegionRoutes } from "./modules/master-data/presentation/regions.routes";
import {
  createProgramRoutes,
  createPublicServiceRoutes,
} from "./modules/programs/presentation/programs.routes";
import { createProjectRoutes } from "./modules/projects/presentation/projects.routes";
import { createDashboardRoutes } from "./modules/reporting/presentation/dashboard.routes";
import { createSystemRoutes } from "./modules/system/presentation/system.routes";
import { accessLog } from "./platform/http/access-log";
import { authenticate } from "./platform/http/authenticate";
import { handleError, handleNotFound } from "./platform/http/error-handler";
import type { HttpEnv } from "./platform/http/http-env";
import { requestId } from "./platform/http/request-id";
import { sameOrigin } from "./platform/http/same-origin";
import { securityHeaders } from "./platform/http/security-headers";

/** Pengganti untuk test. */
type Options = {
  resolveActor?: (c: Context<HttpEnv>) => Promise<Actor | SessionActor | null>;
  authServices?: (env: Env, request: Request) => AuthServices;
  registrationServices?: (env: Env, request: Request) => RegistrationServices;
};

export function createApp(options: Options = {}): Hono<HttpEnv> {
  const app = new Hono<HttpEnv>();

  app.use(requestId, accessLog, securityHeaders, sameOrigin);
  app.onError(handleError);
  app.notFound(handleNotFound);

  // Publik: hanya route di atas baris `authenticate`.
  app.route("/api/v1", createSystemRoutes(systemServices));
  const registration = options.registrationServices ?? registrationServices;
  app.route("/auth", createAuthRoutes(options.authServices ?? authServices, registration));
  app.route("/api/v1/public", createRegistrationRoutes(registration));
  app.route("/api/v1/public", createPublicConsultantRoutes(publicConsultantServices));
  app.route("/api/v1/public", createPublicServiceRoutes(publicServiceServices));

  // Butuh login: semua route di bawah ini.
  const testResolver = options.resolveActor;
  app.use(
    "/api/v1/*",
    authenticate(
      testResolver
        ? async (c) => {
            const actor = await testResolver(c);
            return actor && ("realm" in actor ? actor : { ...actor, realm: "internal" });
          }
        : resolveActor,
    ),
  );
  app.route("/api/v1", createIdentityRoutes(identityServices));
  app.route("/api/v1", createAccountImportRoutes(accountImportServices));
  app.route("/api/v1/portal", createMemberProfileRoutes(memberProfileServices));
  app.route("/api/v1/portal", createConsultationRequestRoutes(consultationRequestServices));
  app.route("/api/v1/members", createMemberRoutes(memberServices, registration));
  app.route("/api/v1/admin", createMasterDataRoutes(masterDataServices));
  app.route("/api/v1/programs", createProgramRoutes(programServices));
  app.route("/api/v1/admin", createAuditRoutes(auditServices));
  app.route("/api/v1/regions", createRegionRoutes(regionServices));
  app.route("/api/v1/clients", createClientRoutes(clientServices));
  app.route("/api/v1/clients/import", createClientImportRoutes(clientImportServices));
  app.route(
    "/api/v1/consultation-requests",
    createConsultationRequestListRoutes(consultationRequestListServices),
  );
  app.route("/api/v1/service-cases", createServiceCaseRoutes(serviceCaseServices));
  app.route("/api/v1/crm", createCrmRoutes(crmServices));
  app.route("/api/v1/projects", createProjectRoutes(projectServices));
  app.route("/api/v1/dashboard", createDashboardRoutes(dashboardServices));
  app.route("/api/v1/consultants", createConsultantRoutes(consultantServices));
  app.route("/api/v1/consultants/import", createConsultantImportRoutes(consultantImportServices));
  app.route("/api/v1/me/consultant-profile", createOwnProfileRoutes(ownProfileServices));

  return app;
}
