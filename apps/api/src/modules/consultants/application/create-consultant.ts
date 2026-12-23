import type { CreateConsultant, CreatedConsultant, LinkConsultant } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { assertLinkable } from "../domain/consultant";
import { validateSelection } from "../domain/selection";
import { assertManagesAll, assertWritesPrivate } from "./access";
import type {
  AccountChoice,
  ConsultantDraft,
  ConsultantRepository,
  ConsultantWriter,
} from "./ports";

type Dependencies = {
  consultants: Pick<ConsultantRepository, "findAccountCandidate" | "loadReferences">;
  writer: ConsultantWriter;
  newId: () => string;
  now: () => number;
};

/** Teks kosong disimpan sebagai null, supaya "belum diisi" hanya punya satu bentuk. */
function toDraft(id: string, input: CreateConsultant | LinkConsultant): ConsultantDraft {
  return {
    id,
    nickname: input.nickname,
    gender: input.gender,
    cityCode: input.cityCode,
    classOriginOptionId: input.classOriginOptionId,
    cohortOptionId: input.cohortOptionId,
    expertiseIds: input.expertiseIds,
    businessSectorIds: input.businessSectorIds ?? [],
    serviceProvinceCodes: input.serviceProvinceCodes,
    currentActivity: input.currentActivity || null,
    joinedOn: input.joinedOn,
    isAvailable: true,
    isHiddenOnLanding: input.isHiddenOnLanding ?? false,
    personalMeetingUrl: input.personalMeetingUrl || null,
    internalNotes: input.internalNotes || null,
  };
}

/**
 * Penyimpanan juga batal bila sebuah pilihan dinonaktifkan sesudah divalidasi. Validasi ulang
 * mengubahnya menjadi pesan di isian yang tepat; bila semuanya masih sah, yang berubah akunnya.
 */
async function save(
  { consultants, writer, now }: Dependencies,
  draft: ConsultantDraft,
  choice: AccountChoice,
  actor: Actor,
): Promise<CreatedConsultant> {
  try {
    const { code } = await writer.create(draft, choice, actor, now());
    return { id: draft.id, code };
  } catch (error) {
    if (error instanceof StaleVersionError)
      validateSelection(draft, await consultants.loadReferences(draft));
    throw error;
  }
}

/** Profil beserta akun baru yang nonaktif. Email atau WA yang sudah dipakai ditolak database. */
export function createCreateConsultant(deps: Dependencies) {
  const { consultants, newId } = deps;
  return async (actor: Actor, input: CreateConsultant): Promise<CreatedConsultant> => {
    assertManagesAll(actor);
    assertWritesPrivate(actor);
    const draft = toDraft(newId(), input);
    validateSelection(draft, await consultants.loadReferences(draft));
    const { name, email, phoneE164 } = input;
    const account = { id: newId(), name, email, phoneE164 };
    return save(deps, draft, { kind: "new", account }, actor);
  };
}

/** Profil untuk akun internal yang dipilih eksplisit, dengan versi yang dilihat saat memilih. */
export function createLinkConsultant(deps: Dependencies) {
  const { consultants, newId } = deps;
  return async (actor: Actor, input: LinkConsultant): Promise<CreatedConsultant> => {
    assertManagesAll(actor);
    const draft = toDraft(newId(), input);
    if (draft.personalMeetingUrl || draft.internalNotes || input.isHiddenOnLanding !== undefined)
      assertWritesPrivate(actor);

    const [candidate, references] = await Promise.all([
      consultants.findAccountCandidate(input.userId),
      consultants.loadReferences(draft),
    ]);
    // Akun member dijawab sama dengan akun yang tidak ada, supaya keberadaannya tidak bocor.
    if (candidate?.realm !== "internal") throw new NotFoundError("Akun ini tidak ditemukan.");
    assertLinkable(candidate);
    if (candidate.version !== input.userVersion) throw new StaleVersionError();
    validateSelection(draft, references);

    const { userId, userVersion } = input;
    return save(deps, draft, { kind: "existing", userId, userVersion }, actor);
  };
}
