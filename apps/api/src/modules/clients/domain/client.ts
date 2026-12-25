import { BusinessRuleError } from "../../../kernel/app-error";
import type { clientCode } from "./client-code";
import { FIRST_STAGE, type StageKey } from "./stages";

/** Yang boleh diisi orang. Hanya tiga yang wajib; lainnya dilengkapi bertahap (PHASE_4_PLAN 2E). */
export type ClientDetails = Readonly<{
  businessName: string;
  ownerName: string;
  ownerPhoneE164: string;
  ownerPosition: string | null;
  sectorOptionId: string | null;
  ownershipOptionId: string | null;
  legalFormOptionId: string | null;
  businessAgeOptionId: string | null;
  cityCode: string | null;
  employeeCount: number | null;
  branchCount: number | null;
  paySchemeOptionId: string | null;
  dutyClarityOptionId: string | null;
  dailyManagerOptionId: string | null;
  revenueRangeOptionId: string | null;
  capitalSourceOptionId: string | null;
  businessModel: string | null;
  operatingPhaseOptionId: string | null;
  qualification: "qualified" | "not_qualified" | "needs_data";
  intakeSourceId: string | null;
  picUserId: string | null;
}>;

export type Client = ClientDetails &
  Readonly<{
    id: string;
    code: ReturnType<typeof clientCode>;
    stage: StageKey;
    lostReason: string | null;
    createdBy: string;
    archivedAt: number | null;
    createdAt: number;
    updatedAt: number;
    version: number;
  }>;

export type StageEntry = Readonly<{
  id: string;
  clientId: string;
  from: StageKey | null;
  to: StageKey;
  reason: string | null;
  changedBy: string | null;
  changedAt: number;
}>;

type Origin = Readonly<{
  clientId: string;
  entryId: string;
  /** Selalu dari sesi yang masuk, tidak pernah dari isian. */
  createdBy: string;
  now: number;
}>;

/**
 * Klien baru selalu mulai di tahap pertama, beserta catatan riwayat pertamanya. Kodenya belum ada:
 * nomornya baru dialokasikan di dalam penyimpanan.
 */
export function startClient(
  details: ClientDetails,
  { clientId, entryId, createdBy, now }: Origin,
): { client: Omit<Client, "code">; entry: StageEntry } {
  return {
    client: {
      ...details,
      id: clientId,
      stage: FIRST_STAGE,
      lostReason: null,
      createdBy,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
      version: 1,
    },
    entry: {
      id: entryId,
      clientId,
      from: null,
      to: FIRST_STAGE,
      reason: null,
      changedBy: createdBy,
      changedAt: now,
    },
  };
}

type ArchiveState = Pick<Client, "archivedAt">;

/** Arsip untuk data salah atau ganda. Terpisah dari tahap, dan tidak pernah mengubahnya. */
export function assertEditable(client: ArchiveState): void {
  if (client.archivedAt !== null)
    throw new BusinessRuleError("Pulihkan klien sebelum mengubahnya.");
}

export function assertArchivable(client: ArchiveState): void {
  if (client.archivedAt !== null) throw new BusinessRuleError("Klien ini sudah diarsipkan.");
}

export function assertRestorable(client: ArchiveState): void {
  if (client.archivedAt === null) throw new BusinessRuleError("Klien ini tidak diarsipkan.");
}
