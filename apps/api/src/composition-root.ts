import { isLocalRequest, loadConfig } from "./config/config";
import { uuidV7 } from "./kernel/uuid-v7";
import { createListAuditLogs } from "./modules/audit/application/list-audit-logs";
import { D1AuditLogReader } from "./modules/audit/infrastructure/d1-audit-log-reader";
import type { AuditServices } from "./modules/audit/presentation/audit.routes";
import {
  createGetClientStages,
  createMoveClientStage,
} from "./modules/clients/application/client-stages";
import { createCreateClient } from "./modules/clients/application/create-client";
import { createGetCrmBoard, createGetCrmColumn } from "./modules/clients/application/crm-board";
import {
  createGetCrmSettings,
  createOrderCrmColumns,
  createUpdateCrmColumn,
  createUpdateCrmStage,
} from "./modules/clients/application/crm-settings";
import {
  createArchiveClient,
  createRestoreClient,
  createUpdateClient,
} from "./modules/clients/application/edit-client";
import {
  createCompleteFollowUp,
  createGetFollowUps,
  createScheduleFollowUp,
} from "./modules/clients/application/follow-ups";
import {
  createListClientFilterOptions,
  createSearchClients,
} from "./modules/clients/application/list-clients";
import {
  createGetClient,
  createListClientFormOptions,
} from "./modules/clients/application/read-client";
import { D1ClientEditor } from "./modules/clients/infrastructure/d1-client-editor";
import { D1ClientFollowUps } from "./modules/clients/infrastructure/d1-client-follow-ups";
import { D1ClientListReader } from "./modules/clients/infrastructure/d1-client-list-reader";
import { D1ClientReader } from "./modules/clients/infrastructure/d1-client-reader";
import { D1ClientStages } from "./modules/clients/infrastructure/d1-client-stages";
import { D1ClientWriter } from "./modules/clients/infrastructure/d1-client-writer";
import { D1CrmBoard } from "./modules/clients/infrastructure/d1-crm-board";
import { D1CrmSettings } from "./modules/clients/infrastructure/d1-crm-settings";
import { requestEntryId } from "./modules/clients/infrastructure/request-entry-id";
import type { ClientServices } from "./modules/clients/presentation/clients.routes";
import type { CrmServices } from "./modules/clients/presentation/crm.routes";
import {
  createCreateConsultant,
  createLinkConsultant,
} from "./modules/consultants/application/create-consultant";
import {
  createArchiveConsultant,
  createRestoreConsultant,
  createUpdateConsultant,
} from "./modules/consultants/application/edit-consultant";
import { createExportConsultants } from "./modules/consultants/application/export-consultants";
import { newExportSecret } from "./modules/consultants/application/export-context";
import { createImportConsultants } from "./modules/consultants/application/import-consultants";
import {
  createListConsultants,
  createListFilterOptions,
} from "./modules/consultants/application/list-consultants";
import {
  createGetOwnConsultant,
  createSetOwnAvailability,
  createUpdateOwnConsultant,
} from "./modules/consultants/application/own-consultant";
import {
  createGetConsultant,
  createListFormOptions,
  createListLinkableUsers,
} from "./modules/consultants/application/read-consultant";
import { D1ConsultantEditor } from "./modules/consultants/infrastructure/d1-consultant-editor";
import { D1ConsultantExportReader } from "./modules/consultants/infrastructure/d1-consultant-export-reader";
import { D1ConsultantImportStore } from "./modules/consultants/infrastructure/d1-consultant-import-store";
import { D1ConsultantListReader } from "./modules/consultants/infrastructure/d1-consultant-list-reader";
import { D1ConsultantRepository } from "./modules/consultants/infrastructure/d1-consultant-repository";
import { D1ConsultantScreenReader } from "./modules/consultants/infrastructure/d1-consultant-screen-reader";
import type { ConsultantServices } from "./modules/consultants/presentation/consultants.routes";
import type { ConsultantImportServices } from "./modules/consultants/presentation/import.routes";
import type { OwnProfileServices } from "./modules/consultants/presentation/own-profile.routes";
import { createDeviceServices } from "./modules/identity/application/devices";
import {
  createLoginAsLocalUser,
  createLoginWithGoogle,
  createLogout,
  createLogoutEverywhere,
  createResolveSession,
} from "./modules/identity/application/sessions";
import { createCreateUser, createUpdateUser } from "./modules/identity/application/users";
import { deviceSummary } from "./modules/identity/domain/device";
import { D1SessionRepository } from "./modules/identity/infrastructure/d1-session-repository";
import { D1UserRepository } from "./modules/identity/infrastructure/d1-user-repository";
import { GoogleOAuthLogin } from "./modules/identity/infrastructure/google-login";
import type { AuthServices } from "./modules/identity/presentation/auth.routes";
import type { IdentityServices } from "./modules/identity/presentation/identity.routes";
import { readSessionToken } from "./modules/identity/presentation/session-cookie";
import { createCreateOption } from "./modules/master-data/application/create-option";
import { createListOptions } from "./modules/master-data/application/list-options";
import { createMoveOption } from "./modules/master-data/application/move-option";
import { createListCities, createListProvinces } from "./modules/master-data/application/regions";
import { createUpdateOption } from "./modules/master-data/application/update-option";
import { D1OptionRepository } from "./modules/master-data/infrastructure/d1-option-repository";
import { D1RegionRepository } from "./modules/master-data/infrastructure/d1-region-repository";
import type { MasterDataServices } from "./modules/master-data/presentation/master-data.routes";
import type { RegionServices } from "./modules/master-data/presentation/regions.routes";
import { createCheckHealth } from "./modules/system/application/check-health";
import { D1DatabaseProbe } from "./modules/system/infrastructure/d1-database-probe";
import type { SystemServices } from "./modules/system/presentation/system.routes";
import type { ActorResolver } from "./platform/http/authenticate";

// Merakit use case dengan implementasinya. Dipanggil per request karena `env` datang per request.

const now = () => Date.now();

export const resolveActor: ActorResolver = async (c) => {
  const token = readSessionToken(c);
  if (!token) return null;
  return createResolveSession({ sessions: new D1SessionRepository(c.env.DB), now })(token);
};

export function authServices(env: Env, request: Request): AuthServices {
  const config = loadConfig(env);
  const deps = {
    userAgent: deviceSummary(request.headers.get("User-Agent")),
    sessions: new D1SessionRepository(env.DB),
    now,
  };
  return {
    google: config.google && new GoogleOAuthLogin(config.google),
    loginWithGoogle: createLoginWithGoogle(deps),
    local: isLocalRequest(config, request)
      ? { listUsers: () => deps.sessions.listLocalUsers(), login: createLoginAsLocalUser(deps) }
      : null,
    logout: createLogout(deps),
  };
}

export function identityServices(env: Env): IdentityServices {
  const users = new D1UserRepository(env.DB);
  const sessions = new D1SessionRepository(env.DB);
  return {
    ...createDeviceServices(sessions, now),
    logoutEverywhere: createLogoutEverywhere({ sessions, now }),
    listUsers: (query) => users.list(query),
    listRoles: () => users.listRoles(),
    createUser: createCreateUser({ users, newId: uuidV7, now }),
    updateUser: createUpdateUser({ users, now }),
  };
}

export function systemServices(env: Env): SystemServices {
  const config = loadConfig(env);
  return {
    checkHealth: createCheckHealth({
      database: new D1DatabaseProbe(env.DB),
      environment: config.environment,
      version: config.version,
    }),
  };
}

export function masterDataServices(env: Env): MasterDataServices {
  const options = new D1OptionRepository(env.DB);
  return {
    listOptions: createListOptions({ options }),
    createOption: createCreateOption({ options, newId: uuidV7, now }),
    moveOption: createMoveOption({ options, now }),
    updateOption: createUpdateOption({ options, now }),
  };
}

export function regionServices(env: Env): RegionServices {
  const regions = new D1RegionRepository(env.DB);
  return {
    listProvinces: createListProvinces({ regions }),
    listCities: createListCities({ regions }),
  };
}

export function auditServices(env: Env): AuditServices {
  return { listAuditLogs: createListAuditLogs({ logs: new D1AuditLogReader(env.DB) }) };
}

export function clientServices(env: Env): ClientServices {
  const reader = new D1ClientReader(env.DB);
  const list = new D1ClientListReader(env.DB);
  const clients = new D1ClientWriter(env.DB);
  const stages = new D1ClientStages(env.DB);
  const editing = { clients, editor: new D1ClientEditor(env.DB), now };
  const followUps = { followUps: new D1ClientFollowUps(env.DB), newId: uuidV7, now };
  return {
    getStages: createGetClientStages({ stages }),
    moveStage: createMoveClientStage({ stages, newId: uuidV7, now }),
    updateClient: createUpdateClient(editing),
    archiveClient: createArchiveClient(editing),
    restoreClient: createRestoreClient(editing),
    searchClients: createSearchClients({ list, now }),
    getFollowUps: createGetFollowUps(followUps),
    scheduleFollowUp: createScheduleFollowUp(followUps),
    completeFollowUp: createCompleteFollowUp(followUps),
    listFilterOptions: createListClientFilterOptions({ list }),
    createClient: createCreateClient({
      clients,
      newId: uuidV7,
      entryIdFor: requestEntryId,
      now,
    }),
    getClient: createGetClient({ reader }),
    listFormOptions: createListClientFormOptions({ reader }),
  };
}

export function crmServices(env: Env): CrmServices {
  const deps = { settings: new D1CrmSettings(env.DB), now };
  return {
    getBoard: createGetCrmBoard({ board: new D1CrmBoard(env.DB), now }),
    getColumn: createGetCrmColumn({ board: new D1CrmBoard(env.DB), now }),
    getSettings: createGetCrmSettings(deps),
    updateStage: createUpdateCrmStage(deps),
    updateColumn: createUpdateCrmColumn(deps),
    orderColumns: createOrderCrmColumns(deps),
  };
}

export function consultantImportServices(env: Env): ConsultantImportServices {
  const store = new D1ConsultantImportStore(env.DB, new D1ConsultantRepository(env.DB));
  return { importConsultants: createImportConsultants({ store, newId: uuidV7, now }) };
}

export function ownProfileServices(env: Env): OwnProfileServices {
  const consultants = new D1ConsultantRepository(env.DB);
  const editing = { consultants, editor: new D1ConsultantEditor(env.DB), now };
  return {
    getOwnConsultant: createGetOwnConsultant({ reader: new D1ConsultantScreenReader(env.DB) }),
    updateOwnConsultant: createUpdateOwnConsultant(editing),
    setOwnAvailability: createSetOwnAvailability(editing),
  };
}

export function consultantServices(env: Env): ConsultantServices {
  const consultants = new D1ConsultantRepository(env.DB);
  const reader = new D1ConsultantScreenReader(env.DB);
  const list = { reader: new D1ConsultantListReader(env.DB) };
  const editing = { consultants, editor: new D1ConsultantEditor(env.DB), now };
  const writing = { consultants, writer: consultants, newId: uuidV7, now };
  return {
    updateConsultant: createUpdateConsultant(editing),
    archiveConsultant: createArchiveConsultant(editing),
    restoreConsultant: createRestoreConsultant(editing),
    createConsultant: createCreateConsultant(writing),
    linkConsultant: createLinkConsultant(writing),
    listConsultants: createListConsultants(list),
    exportConsultants: createExportConsultants({
      reader: new D1ConsultantExportReader(env.DB),
      newId: uuidV7,
      newSecret: newExportSecret,
      now,
    }),
    listFilterOptions: createListFilterOptions(list),
    getConsultant: createGetConsultant({ reader }),
    listLinkableUsers: createListLinkableUsers({ reader }),
    listFormOptions: createListFormOptions({ reader }),
  };
}
