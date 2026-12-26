import type { ClientFollowUps, CompleteFollowUp, ScheduleFollowUp } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
  StaleVersionError,
  ValidationError,
} from "../../../kernel/app-error";
import { assertSeesFollowUps, defaultPicOf, markerOf } from "../domain/follow-ups";
import { assertManagesFollowUps, managesFollowUps } from "../domain/notes";
import { dateInWib } from "../domain/week";
import type { FollowUpContext, FollowUpStore } from "./ports";

type Dependencies = { followUps: FollowUpStore; newId: () => string; now: () => number };

const NOT_FOUND = "Klien ini tidak ditemukan.";
export const CLIENT_CLOSED = "Klien ini sudah selesai, tidak lanjut, atau terarsip.";
export const ALREADY_ACTIVE = "Klien ini sudah punya follow up terjadwal. Selesaikan itu dulu.";

export function createGetFollowUps({ followUps, now }: Omit<Dependencies, "newId">) {
  return async (actor: Actor, clientId: string): Promise<ClientFollowUps> => {
    assertSeesFollowUps(actor);
    const canManage = managesFollowUps(actor);
    const found = await followUps.find(clientId, { withPics: canManage });
    if (!found) throw new NotFoundError(NOT_FOUND);
    const { isOpen, clientPicId, active, history, pics } = found;
    const today = dateInWib(now());
    const hasAny = active !== null || history.length > 0;
    return {
      marker: isOpen ? markerOf({ activeDueOn: active?.dueOn ?? null, hasAny }, today) : null,
      today,
      active,
      history,
      ...(canManage && { form: { pics, defaultPicId: defaultPicOf(pics, clientPicId, actor) } }),
    };
  };
}

/** Kesalahan disebut di isiannya; `at` awalannya, misalnya `next.` untuk jadwal berikutnya. */
function assertSchedule(
  { dueOn }: Pick<ScheduleFollowUp, "dueOn">,
  { hasPic }: FollowUpContext,
  today: string,
  at = "",
) {
  const problems: Record<string, string> = {};
  if (dueOn < today) problems[`${at}dueOn`] = "Pilih hari ini atau sesudahnya.";
  if (!hasPic) problems[`${at}picUserId`] = "PIC harus akun Tim Pusat yang aktif.";
  if (Object.keys(problems).length > 0) throw new ValidationError(problems);
}

export function createScheduleFollowUp({ followUps, newId, now }: Dependencies) {
  return async (actor: Actor, clientId: string, input: ScheduleFollowUp) => {
    assertManagesFollowUps(actor);
    const at = now();
    const check = async () => {
      const context = await followUps.findContext(clientId, { picUserId: input.picUserId });
      if (!context) throw new NotFoundError(NOT_FOUND);
      if (!context.isOpen) throw new BusinessRuleError(CLIENT_CLOSED);
      if (context.hasActive) throw new ConflictError(ALREADY_ACTIVE);
      assertSchedule(input, context, dateInWib(at));
    };
    await check();
    const entry = { id: newId(), clientId, ...input, createdAt: at };
    try {
      await followUps.schedule(entry, actor);
    } catch (error) {
      // Keadaannya berubah sesudah diperiksa: pemeriksaan ulang menyebut alasan yang tepat.
      if (error instanceof StaleVersionError) await check();
      throw error;
    }
    return { id: entry.id };
  };
}

/** Penyelesaian dan jadwal berikutnya tersimpan bersama, atau tidak sama sekali. */
export function createCompleteFollowUp({ followUps, newId, now }: Dependencies) {
  return async (
    actor: Actor,
    clientId: string,
    followUpId: string,
    { channel, summary, next, noNextReason }: CompleteFollowUp,
  ) => {
    assertManagesFollowUps(actor);
    const at = now();
    const check = async () => {
      const context = await followUps.findContext(clientId, {
        picUserId: next?.picUserId ?? null,
        followUpId,
      });
      if (!context || context.followUp === "missing")
        throw new NotFoundError("Follow up ini tidak ditemukan.");
      if (context.followUp === "closed") throw new StaleVersionError();
      if (next) assertSchedule(next, context, dateInWib(at), "next.");
    };
    await check();
    try {
      await followUps.complete(
        {
          id: followUpId,
          clientId,
          channel,
          summary,
          nextAction: next?.action ?? null,
          noNextReason: noNextReason ?? null,
          doneAt: at,
          next: next
            ? {
                id: newId(),
                clientId,
                dueOn: next.dueOn,
                picUserId: next.picUserId,
                createdAt: at,
              }
            : null,
        },
        actor,
      );
    } catch (error) {
      if (error instanceof StaleVersionError) await check();
      throw error;
    }
    return { id: followUpId };
  };
}
