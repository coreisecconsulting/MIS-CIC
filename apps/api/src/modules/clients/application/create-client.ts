import type { CreateClientRequest, CreateClientResult } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ConflictError, StaleVersionError } from "../../../kernel/app-error";
import { type ClientDetails, startClient } from "../domain/client";
import { assertWritable } from "../domain/fields";
import { validateReferences } from "../domain/selection";
import type { ClientWriter } from "./ports";

type Dependencies = {
  clients: ClientWriter;
  newId: () => string;
  /** ID yang selalu sama untuk pengguna dan permintaan yang sama. */
  entryIdFor: (userId: string, requestId: string) => Promise<string>;
  now: () => number;
};

const EMPTY = {
  ownerPosition: null,
  sectorOptionId: null,
  ownershipOptionId: null,
  legalFormOptionId: null,
  businessAgeOptionId: null,
  cityCode: null,
  employeeCount: null,
  branchCount: null,
  paySchemeOptionId: null,
  dutyClarityOptionId: null,
  dailyManagerOptionId: null,
  revenueRangeOptionId: null,
  capitalSourceOptionId: null,
  businessModel: null,
  operatingPhaseOptionId: null,
  qualification: "needs_data",
  intakeSourceId: null,
  picUserId: null,
} as const satisfies Partial<ClientDetails>;

/** Yang tidak dikirim memakai nilai kosongnya. */
const given = (input: object) =>
  Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));

export function createCreateClient({ clients, newId, entryIdFor, now }: Dependencies) {
  return async (
    actor: Actor,
    { requestId, confirmSamePhone, ...input }: CreateClientRequest,
  ): Promise<CreateClientResult> => {
    const sent = given(input);
    // Juga untuk isian yang dikosongkan: kolom di luar haknya tidak boleh disebut sama sekali.
    assertWritable(actor, Object.keys(sent));

    const entryId = await entryIdFor(actor.userId, requestId);
    const earlier = await clients.findByFirstEntry(entryId);
    if (earlier) return { status: "existing", ...earlier };

    const details = { ...EMPTY, ...sent } as ClientDetails;
    validateReferences(details, await clients.loadReferences(details));
    if (!confirmSamePhone) {
      const matches = await clients.findSamePhone(details.ownerPhoneE164);
      if (matches.length > 0) return { status: "same-phone", matches };
    }

    const { client, entry } = startClient(details, {
      clientId: newId(),
      entryId,
      createdBy: actor.userId,
      now: now(),
    });
    const filled = Object.entries(sent).flatMap(([field, value]) =>
      value === null ? [] : [field],
    );
    try {
      return { status: "created", ...(await clients.create({ client, entry }, filled, actor)) };
    } catch (error) {
      // Permintaan yang sama tersimpan oleh kiriman lain di saat bersamaan.
      if (error instanceof ConflictError) {
        const saved = await clients.findByFirstEntry(entryId);
        if (saved) return { status: "existing", ...saved };
      }
      // Rujukan berubah sesudah diperiksa: pemeriksaan ulang menyebut isian yang tepat.
      if (error instanceof StaleVersionError)
        validateReferences(details, await clients.loadReferences(details));
      throw error;
    }
  };
}
