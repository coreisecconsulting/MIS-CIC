import { currentConsultationForm } from "@cic/contracts";
import { isLocalRequest, loadConfig } from "./config/config";
import { uuidV7 } from "./kernel/uuid-v7";
import { createListAuditLogs } from "./modules/audit/application/list-audit-logs";
import { D1AuditLogReader } from "./modules/audit/infrastructure/d1-audit-log-reader";
import type { AuditServices } from "./modules/audit/presentation/audit.routes";
import { createOpenDelegatedClient } from "./modules/client-access/application/open-client";
import { D1ClientAccess } from "./modules/client-access/infrastructure/d1-client-access";
import {
  createGetClientStages,
  createMoveClientStage,
} from "./modules/clients/application/client-stages";
import { createSummarizeClients } from "./modules/clients/application/client-summary";
import {
  createListOwnConsultationRequests,
  createSubmitConsultationRequest,
} from "./modules/clients/application/consultation-requests";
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
import { createImportClients } from "./modules/clients/application/import-clients";
import {
  createListClientFilterOptions,
  createSearchClients,
} from "./modules/clients/application/list-clients";
import { createSearchConsultationRequests } from "./modules/clients/application/list-consultation-requests";
import {
  createGetClient,
  createListClientFormOptions,
} from "./modules/clients/application/read-client";
import { dateInWib } from "./modules/clients/domain/week";
import { D1ClientEditor } from "./modules/clients/infrastructure/d1-client-editor";
import { D1ClientFollowUps } from "./modules/clients/infrastructure/d1-client-follow-ups";
import { D1ClientImportStore } from "./modules/clients/infrastructure/d1-client-import-store";
import { D1ClientListReader } from "./modules/clients/infrastructure/d1-client-list-reader";
import { D1ClientReader } from "./modules/clients/infrastructure/d1-client-reader";
import { D1ClientStages } from "./modules/clients/infrastructure/d1-client-stages";
import { D1ClientSummary } from "./modules/clients/infrastructure/d1-client-summary";
import { D1ClientWriter } from "./modules/clients/infrastructure/d1-client-writer";
import { D1ConsultationRequestList } from "./modules/clients/infrastructure/d1-consultation-request-list";
import { D1ConsultationRequests } from "./modules/clients/infrastructure/d1-consultation-requests";
import { D1CrmBoard } from "./modules/clients/infrastructure/d1-crm-board";
import { D1CrmSettings } from "./modules/clients/infrastructure/d1-crm-settings";
import { requestEntryId } from "./modules/clients/infrastructure/request-entry-id";
import type { ClientImportServices } from "./modules/clients/presentation/client-import.routes";
import type { ClientServices } from "./modules/clients/presentation/clients.routes";
import type {
  ConsultationRequestListServices,
  ConsultationRequestServices,
} from "./modules/clients/presentation/consultation-requests.routes";
import type { CrmServices } from "./modules/clients/presentation/crm.routes";
import { createSummarizeConsultants } from "./modules/consultants/application/consultant-summary";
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
import { createListPublicConsultants } from "./modules/consultants/application/list-public-consultants";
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
import {
  createReadPublicDirectory,
  DIRECTORY_CHANGES,
} from "./modules/consultants/application/read-public-directory";
import { D1ConsultantEditor } from "./modules/consultants/infrastructure/d1-consultant-editor";
import { D1ConsultantExportReader } from "./modules/consultants/infrastructure/d1-consultant-export-reader";
import { D1ConsultantImportStore } from "./modules/consultants/infrastructure/d1-consultant-import-store";
import { D1ConsultantListReader } from "./modules/consultants/infrastructure/d1-consultant-list-reader";
import { D1ConsultantRepository } from "./modules/consultants/infrastructure/d1-consultant-repository";
import { D1ConsultantScreenReader } from "./modules/consultants/infrastructure/d1-consultant-screen-reader";
import { D1ConsultantSummary } from "./modules/consultants/infrastructure/d1-consultant-summary";
import { D1PublishedConsultants } from "./modules/consultants/infrastructure/d1-published-consultants";
import { publicConsultantId } from "./modules/consultants/infrastructure/public-consultant-id";
import type { ConsultantServices } from "./modules/consultants/presentation/consultants.routes";
import type { ConsultantImportServices } from "./modules/consultants/presentation/import.routes";
import type { OwnProfileServices } from "./modules/consultants/presentation/own-profile.routes";
import type { PublicConsultantServices } from "./modules/consultants/presentation/public-consultants.routes";
import { consentTextsFor } from "./modules/identity/application/consent-texts";
import { createDeviceServices } from "./modules/identity/application/devices";
import {
  createImportMembers,
  createImportUsers,
} from "./modules/identity/application/import-accounts";
import { createMemberRegistration } from "./modules/identity/application/member-registration";
import {
  createChangeMemberStatus,
  createListMemberFilterOptions,
  createManualMember,
  createSearchMembers,
} from "./modules/identity/application/members";
import {
  createLoginAsLocalUser,
  createLoginWithGoogle,
  createLogout,
  createLogoutEverywhere,
  createResolveSession,
} from "./modules/identity/application/sessions";
import { createCreateUser, createUpdateUser } from "./modules/identity/application/users";
import { deviceSummary } from "./modules/identity/domain/device";
import {
  D1AccountImportStore,
  MEMBER_IMPORT,
  USER_IMPORT,
} from "./modules/identity/infrastructure/d1-account-import-store";
import { D1MemberDirectory } from "./modules/identity/infrastructure/d1-member-directory";
import { D1MemberProfile } from "./modules/identity/infrastructure/d1-member-profile";
import { D1MemberRegistration } from "./modules/identity/infrastructure/d1-member-registration";
import { D1SessionRepository } from "./modules/identity/infrastructure/d1-session-repository";
import { D1UserRepository } from "./modules/identity/infrastructure/d1-user-repository";
import { GoogleOAuthLogin } from "./modules/identity/infrastructure/google-login";
import { createTurnstile } from "./modules/identity/infrastructure/turnstile";
import type { AccountImportServices } from "./modules/identity/presentation/account-import.routes";
import type { AuthServices } from "./modules/identity/presentation/auth.routes";
import type { IdentityServices } from "./modules/identity/presentation/identity.routes";
import type { MemberServices } from "./modules/identity/presentation/members.routes";
import { readSessionToken } from "./modules/identity/presentation/session-cookie";
import { createCreateOption } from "./modules/master-data/application/create-option";
import { createImportOptions } from "./modules/master-data/application/import-options";
import { createListOptions } from "./modules/master-data/application/list-options";
import { createMoveOption } from "./modules/master-data/application/move-option";
import { createListCities, createListProvinces } from "./modules/master-data/application/regions";
import { createUpdateOption } from "./modules/master-data/application/update-option";
import { D1OptionImportStore } from "./modules/master-data/infrastructure/d1-option-import-store";
import { D1OptionRepository } from "./modules/master-data/infrastructure/d1-option-repository";
import { D1RegionRepository } from "./modules/master-data/infrastructure/d1-region-repository";
import type { MasterDataServices } from "./modules/master-data/presentation/master-data.routes";
import type { RegionServices } from "./modules/master-data/presentation/regions.routes";
import {
  createAddProjectMember,
  createChangeProjectLead,
  createChangeProjectStatus,
  createRemoveProjectMember,
  createUpdateProject,
} from "./modules/projects/application/change-project";
import { createCreateProject } from "./modules/projects/application/create-project";
import {
  createGetProject,
  createListProjectCandidates,
  createListProjectClients,
  createListProjects,
} from "./modules/projects/application/read-projects";
import { createSetDelegation } from "./modules/projects/application/set-delegation";
import { D1ProjectDelegations } from "./modules/projects/infrastructure/d1-project-delegations";
import { D1ProjectReader } from "./modules/projects/infrastructure/d1-project-reader";
import { D1ProjectWriter } from "./modules/projects/infrastructure/d1-project-writer";
import { endDelegationsWithoutRole } from "./modules/projects/infrastructure/end-delegations";
import type { ProjectServices } from "./modules/projects/presentation/projects.routes";
import { createGetDashboardSummary } from "./modules/reporting/application/get-dashboard-summary";
import type { DashboardServices } from "./modules/reporting/presentation/dashboard.routes";
import {
  createAddClosedDate,
  createListClosedDates,
  createRemoveClosedDate,
} from "./modules/scheduling/application/closed-dates";
import {
  createAddDateException,
  createGetMyAvailability,
  createRevokeDateException,
  createUpdateWeeklySchedule,
} from "./modules/scheduling/application/my-availability";
import {
  createCreateShift,
  createGetSchedulingSetup,
  createUpdateSchedulingSettings,
  createUpdateShift,
} from "./modules/scheduling/application/setup";
import { D1Availability } from "./modules/scheduling/infrastructure/d1-availability";
import { D1ClosedDates } from "./modules/scheduling/infrastructure/d1-closed-dates";
import { D1SchedulingSetup } from "./modules/scheduling/infrastructure/d1-scheduling-setup";
import type { MyAvailabilityServices } from "./modules/scheduling/presentation/my-availability.routes";
import type { SchedulingSetupServices } from "./modules/scheduling/presentation/scheduling-setup.routes";
import { createCheckHealth } from "./modules/system/application/check-health";
import { D1DatabaseProbe } from "./modules/system/infrastructure/d1-database-probe";
import type { SystemServices } from "./modules/system/presentation/system.routes";
import { createEdgeTextCache } from "./platform/cache/edge-text-cache";
import { auditMarker } from "./platform/database/audit-log";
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
      ? {
          listUsers: (realm) => deps.sessions.listLocalUsers(realm),
          login: createLoginAsLocalUser(deps),
        }
      : null,
    logout: createLogout(deps),
  };
}

export const memberProfileServices = (env: Env) => new D1MemberProfile(env.DB, Date.now);

/**
 * Pengajuan hanya terbuka untuk data contoh di local dan development. Membukanya di production
 * membutuhkan teks persetujuan (Q-36), izin baca Tim Pusat (Q-63), dan persetujuan pemilik proyek.
 */
export function consultationRequestServices(env: Env): ConsultationRequestServices {
  const { environment } = loadConfig(env);
  const isOpen = environment === "local" || environment === "development";
  const requests = new D1ConsultationRequests(env.DB);
  const currentForm = () => (isOpen ? (currentConsultationForm() ?? null) : null);
  const profiles = memberProfileServices(env);
  return {
    listOwn: createListOwnConsultationRequests({ requests, currentForm }),
    submit: createSubmitConsultationRequest({
      requests,
      readProfile: (userId) => profiles.read(userId),
      currentForm,
      newId: uuidV7,
      now,
    }),
  };
}

/** Hanya membaca, jadi tidak ikut gerbang pengajuan di atas. */
export const consultationRequestListServices = (env: Env): ConsultationRequestListServices => ({
  search: createSearchConsultationRequests({ list: new D1ConsultationRequestList(env.DB) }),
});

export function accountImportServices(env: Env): AccountImportServices {
  const shared = { newId: uuidV7, now };
  return {
    importMembers: createImportMembers({
      store: new D1AccountImportStore(env.DB, MEMBER_IMPORT),
      ...shared,
    }),
    importUsers: createImportUsers({
      store: new D1AccountImportStore(env.DB, USER_IMPORT),
      ...shared,
    }),
  };
}

export function memberServices(env: Env): MemberServices {
  const members = new D1MemberDirectory(env.DB);
  return {
    searchMembers: createSearchMembers({ members }),
    listFilterOptions: createListMemberFilterOptions({ members }),
    changeStatus: createChangeMemberStatus({ members, now }),
    createManual: createManualMember({ members, now, newId: uuidV7 }),
  };
}

export function registrationServices(env: Env, request: Request) {
  const settings: Env & {
    TURNSTILE_SECRET?: string;
    MEMBER_TURNSTILE_SITE_KEY?: string;
    MEMBER_REGISTRATION_APPROVED?: string;
  } = env;
  return createMemberRegistration({
    store: new D1MemberRegistration(env.DB),
    consents: consentTextsFor(loadConfig(env).environment),
    turnstile: createTurnstile(
      { siteKey: settings.MEMBER_TURNSTILE_SITE_KEY, secret: settings.TURNSTILE_SECRET },
      new URL(request.url).hostname,
    ),
    approved: settings.MEMBER_REGISTRATION_APPROVED === "true",
    now,
    newId: uuidV7,
    userAgent: deviceSummary(request.headers.get("User-Agent")),
  });
}

export function identityServices(env: Env): IdentityServices {
  const users = new D1UserRepository(env.DB, (userId, at) =>
    endDelegationsWithoutRole(env.DB, userId, at),
  );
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
    importOptions: createImportOptions({
      store: new D1OptionImportStore(env.DB, options),
      newId: uuidV7,
      now,
    }),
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

export function clientImportServices(env: Env): ClientImportServices {
  const store = new D1ClientImportStore(env.DB, new D1ClientWriter(env.DB));
  return { importClients: createImportClients({ store, newId: uuidV7, now }) };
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

export function projectServices(env: Env): ProjectServices {
  const reader = new D1ProjectReader(env.DB);
  const writing = { projects: new D1ProjectWriter(env.DB), newId: uuidV7, now };
  return {
    listProjects: createListProjects({ reader }),
    getProject: createGetProject({ reader, now }),
    openClient: createOpenDelegatedClient({
      access: new D1ClientAccess(env.DB),
      now,
      dateOf: dateInWib,
    }),
    listClients: createListProjectClients({ reader }),
    listCandidates: createListProjectCandidates({ reader }),
    createProject: createCreateProject({ ...writing, dateOf: dateInWib }),
    updateProject: createUpdateProject(writing),
    changeStatus: createChangeProjectStatus(writing),
    addMember: createAddProjectMember(writing),
    removeMember: createRemoveProjectMember(writing),
    changeLead: createChangeProjectLead(writing),
    setDelegation: createSetDelegation({
      ...writing,
      delegations: new D1ProjectDelegations(env.DB),
    }),
  };
}

export function dashboardServices(env: Env): DashboardServices {
  // Satu waktu untuk seluruh jawaban, supaya tidak terbelah di pergantian hari.
  const at = now();
  return {
    getSummary: createGetDashboardSummary({
      summarizeClients: createSummarizeClients({
        summary: new D1ClientSummary(env.DB),
        now: () => at,
      }),
      summarizeConsultants: createSummarizeConsultants({
        summary: new D1ConsultantSummary(env.DB),
      }),
      today: () => dateInWib(at),
    }),
  };
}

export function consultantImportServices(env: Env): ConsultantImportServices {
  const store = new D1ConsultantImportStore(env.DB, new D1ConsultantRepository(env.DB));
  return { importConsultants: createImportConsultants({ store, newId: uuidV7, now }) };
}

/**
 * Gerbang darurat untuk seluruh direktori publik: `PUBLIC_DIRECTORY` di wrangler.jsonc. Tanpa
 * persetujuan per konsultan (Q-04). Membukanya di production membutuhkan izin pemilik proyek.
 */
export function publicConsultantServices(env: Env): PublicConsultantServices {
  const { environment, version, isPublicDirectoryOpen } = loadConfig(env);
  return {
    isOpen: isPublicDirectoryOpen,
    allowsRequest: async (network) =>
      (await env.PUBLIC_DIRECTORY_LIMITER.limit({ key: network })).success,
    readDirectory: createReadPublicDirectory({
      list: createListPublicConsultants({
        consultants: new D1PublishedConsultants(env.DB),
        publicIdOf: publicConsultantId,
      }),
      dataVersion: () => auditMarker(env.DB, DIRECTORY_CHANGES),
      // Dibagi semua pengunjung, karena yang dibatasi beban ke database. Dihitung per halaman, supaya
      // permintaan ke halaman kosong tidak menghabiskan jatah halaman pertama.
      mayList: async (page) =>
        (await env.PUBLIC_DIRECTORY_LIST_LIMITER.limit({ key: `halaman-${page}` })).success,
      pause: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      // Versi aplikasi ikut di kunci, karena bentuk jawabannya bisa berubah antar pemasangan.
      cache: createEdgeTextCache(["public-directory", environment, version], 3600),
    }),
  };
}

export function myAvailabilityServices(env: Env): MyAvailabilityServices {
  const own = { availability: new D1Availability(env.DB), now };
  return {
    getMyAvailability: createGetMyAvailability(own),
    updateWeeklySchedule: createUpdateWeeklySchedule(own),
    addDateException: createAddDateException({ ...own, newId: uuidV7 }),
    revokeDateException: createRevokeDateException(own),
  };
}

export function schedulingSetupServices(env: Env): SchedulingSetupServices {
  const setup = { setup: new D1SchedulingSetup(env.DB), now };
  const closing = { closedDates: new D1ClosedDates(env.DB), now };
  return {
    getSetup: createGetSchedulingSetup(setup),
    updateSettings: createUpdateSchedulingSettings(setup),
    createShift: createCreateShift({ ...setup, newId: uuidV7 }),
    updateShift: createUpdateShift(setup),
    listClosedDates: createListClosedDates(closing),
    addClosedDate: createAddClosedDate(closing),
    removeClosedDate: createRemoveClosedDate(closing),
  };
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
