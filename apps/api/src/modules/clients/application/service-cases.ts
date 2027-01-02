import type {
  MoveServiceCase,
  OpenServiceCase,
  OwnerCasesQuery,
  Pipeline,
  ServiceCase,
  ServiceCaseDetail,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  StaleVersionError,
  ValidationError,
} from "../../../kernel/app-error";
import {
  allowedCaseMoves,
  assertCaseMove,
  type CaseStage,
  type CaseState,
  readsPipeline,
} from "../domain/case-moves";

export type FoundCase = {
  summary: ServiceCase;
  state: CaseState;
  history: ServiceCaseDetail["history"];
};
/** Keadaan yang menentukan boleh tidaknya sebuah kasus dibuka. */
export type OpeningContext = {
  isClientArchived: boolean;
  pipeline: { id: string; label: string; firstStageId: string | null; isOpen: boolean } | null;
  hasOpenCase: boolean;
};

export interface ServiceCaseStore {
  listPipelines(): Promise<Pipeline[]>;
  /** Terbaru lebih dulu. Untuk member, termasuk kasus milik kliennya. */
  listOfOwner(owner: OwnerCasesQuery): Promise<ServiceCase[]>;
  find(id: string, options: { withReason: boolean }): Promise<FoundCase | null>;
  /** Null bila kliennya tidak ada. */
  findOpening(input: OpenServiceCase): Promise<OpeningContext | null>;
  /** `ConflictError` bila kasus aktif yang sama lebih dulu tersimpan. */
  open(
    input: {
      id: string;
      entryId: string;
      clientId: string;
      pipeline: { id: string; label: string };
      stageId: string;
      at: number;
    },
    actor: Actor,
  ): Promise<void>;
  /** `StaleVersionError` bila kasusnya sudah diubah orang lain. */
  move(
    input: {
      id: string;
      entryId: string;
      version: number;
      from: CaseStage;
      to: CaseStage;
      reason: string | null;
      at: number;
    },
    actor: Actor,
  ): Promise<void>;
}

type Reading = { cases: ServiceCaseStore };
type Writing = Reading & { newId: () => string; now: () => number };

const notFound = () => new NotFoundError("Kasus ini tidak ditemukan.");
const has = (actor: Actor, permission: Parameters<Actor["permissions"]["get"]>[0]) =>
  actor.permissions.get(permission) === "all";

export function createListPipelines({ cases }: Reading) {
  return async (actor: Actor): Promise<Pipeline[]> =>
    (await cases.listPipelines()).filter(({ kind }) => readsPipeline(kind, actor));
}

export function createListOwnerCases({ cases }: Reading) {
  return async (actor: Actor, owner: OwnerCasesQuery): Promise<ServiceCase[]> => {
    if (!has(actor, owner.memberId === undefined ? "clients.read" : "members.read"))
      throw new ForbiddenError("Anda tidak punya izin melihat kasus ini.");
    // Kasus milik klien tetap dijaga izin klien, juga saat dicari lewat membernya.
    return (await cases.listOfOwner(owner)).filter(({ pipeline }) =>
      readsPipeline(pipeline.kind, actor),
    );
  };
}

/** Di luar haknya dijawab sama dengan yang tidak ada. */
async function findReadable(cases: ServiceCaseStore, actor: Actor, id: string) {
  const withReason = has(actor, "clients.read") && has(actor, "clients.notes.read");
  const found = await cases.find(id, { withReason });
  if (!found || !readsPipeline(found.state.pipelineKind, actor)) throw notFound();
  return found;
}

export function createGetServiceCase({ cases }: Reading) {
  return async (actor: Actor, id: string): Promise<ServiceCaseDetail> => {
    const { summary, state, history } = await findReadable(cases, actor, id);
    return { ...summary, history, moves: allowedCaseMoves(state, actor) };
  };
}

export function createOpenServiceCase({ cases, newId, now }: Writing) {
  return async (actor: Actor, input: OpenServiceCase): Promise<{ id: string; version: number }> => {
    if (!has(actor, "clients.read") || !has(actor, "clients.crm.manage"))
      throw new ForbiddenError("Anda tidak punya izin membuka kasus layanan.");
    const context = await cases.findOpening(input);
    if (!context) throw new NotFoundError("Klien ini tidak ditemukan.");
    if (context.isClientArchived)
      throw new BusinessRuleError("Pulihkan klien sebelum membuka kasus layanan.");
    const { pipeline } = context;
    if (!pipeline?.isOpen || !pipeline.firstStageId)
      throw new ValidationError({ programId: "Layanan ini belum punya pipeline yang aktif." });
    if (context.hasOpenCase)
      throw new BusinessRuleError("Klien ini masih punya kasus aktif untuk layanan itu.");
    const id = newId();
    await cases.open(
      {
        id,
        entryId: newId(),
        clientId: input.clientId,
        pipeline,
        stageId: pipeline.firstStageId,
        at: now(),
      },
      actor,
    );
    return { id, version: 1 };
  };
}

export function createMoveServiceCase({ cases, newId, now }: Writing) {
  return async (
    actor: Actor,
    id: string,
    { version, toStageId, reason }: MoveServiceCase,
  ): Promise<{ version: number }> => {
    if (!has(actor, "clients.crm.manage") && !has(actor, "clients.engagement.manage"))
      throw new ForbiddenError("Anda tidak punya izin memindahkan kasus layanan.");
    const { summary, state } = await findReadable(cases, actor, id);
    if (summary.version !== version) throw new StaleVersionError();
    const tidy = assertCaseMove(state, toStageId, reason ?? null, actor);
    const to = state.stages.find((stage) => stage.id === toStageId);
    if (!to) throw notFound();
    await cases.move(
      { id, entryId: newId(), version, from: summary.stage, to, reason: tidy, at: now() },
      actor,
    );
    return { version: version + 1 };
  };
}
