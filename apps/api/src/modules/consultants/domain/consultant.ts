import { BusinessRuleError } from "../../../kernel/app-error";
import type { consultantCode } from "./consultant-code";
import type { ConsultantSelection } from "./selection";

/** Nama dan kontak dimiliki identity. Provinsi domisili mengikuti kota. */
export type Consultant = ConsultantSelection &
  Readonly<{
    id: string;
    code: ReturnType<typeof consultantCode>;
    userId: string;
    nickname: string;
    gender: "male" | "female";
    currentActivity: string | null;
    joinedOn: string;
    isAvailable: boolean;
    availabilityConfirmedAt: number;
    availabilityPromptedAt: number | null;
    isHiddenOnLanding: boolean;
    personalMeetingUrl: string | null;
    internalNotes: string | null;
    archivedAt: number | null;
    createdAt: number;
    updatedAt: number;
    version: number;
  }>;

type ArchiveState = Pick<Consultant, "archivedAt">;

/** Arsip dan kesediaan adalah dua status terpisah. */
export function isActiveConsultant(profile: ArchiveState): boolean {
  return profile.archivedAt === null;
}

export function assertEditable(profile: ArchiveState): void {
  if (!isActiveConsultant(profile))
    throw new BusinessRuleError("Pulihkan profil sebelum mengubahnya.");
}

export function assertArchivable(profile: ArchiveState): void {
  if (!isActiveConsultant(profile)) throw new BusinessRuleError("Profil ini sudah diarsipkan.");
}

export function assertRestorable(profile: ArchiveState): void {
  if (isActiveConsultant(profile)) throw new BusinessRuleError("Profil ini tidak diarsipkan.");
}

/** Profil terarsip tetap memiliki akun. Penautan tidak pernah memindahkan kepemilikan. */
export type AccountCandidate = Readonly<{
  realm: "internal" | "member";
  hasProfile: boolean;
  version: number;
}>;
export function assertLinkable(account: AccountCandidate): void {
  if (account.realm !== "internal")
    throw new BusinessRuleError("Hanya akun internal yang bisa ditautkan.");
  if (account.hasProfile) throw new BusinessRuleError("Akun sudah memiliki profil konsultan.");
}
