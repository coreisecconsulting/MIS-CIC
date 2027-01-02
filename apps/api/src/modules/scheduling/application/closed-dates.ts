import type { ClosedDate, Permission } from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { ForbiddenError, NotFoundError, ValidationError } from "../../../kernel/app-error";
import { daysAhead, todayInWib } from "../domain/date-rules";
import type { ClosedDateRepository } from "./ports";

type Dependencies = { closedDates: ClosedDateRepository; now: () => number };

/** Batas teknis: satu baris per tanggal, jadi daftarnya tidak pernah lebih panjang dari ini. */
const MAX_DAYS_AHEAD = 730;

function assertAll(actor: Actor, permission: Permission): void {
  if (actor.permissions.get(permission) !== "all")
    throw new ForbiddenError("Anda tidak punya izin untuk tanggal tutup.");
}

export function createListClosedDates({ closedDates, now }: Dependencies) {
  return async (actor: Actor): Promise<ClosedDate[]> => {
    assertAll(actor, "scheduling.read");
    return closedDates.list(todayInWib(now()));
  };
}

export function createAddClosedDate({ closedDates, now }: Dependencies) {
  return async (actor: Actor, input: ClosedDate): Promise<ClosedDate> => {
    assertAll(actor, "scheduling.needs.manage");
    const at = now();
    const ahead = daysAhead(todayInWib(at), input.closedOn);
    if (ahead < 0)
      throw new ValidationError({ closedOn: "Tanggal tidak boleh sebelum hari ini (WIB)." });
    if (ahead > MAX_DAYS_AHEAD)
      throw new ValidationError({ closedOn: "Paling jauh dua tahun dari hari ini." });
    await closedDates.insert({ ...input, at }, actor);
    return input;
  };
}

export function createRemoveClosedDate({ closedDates, now }: Dependencies) {
  return async (actor: Actor, closedOn: string): Promise<void> => {
    assertAll(actor, "scheduling.needs.manage");
    const at = now();
    if (!(await closedDates.remove({ closedOn, from: todayInWib(at), at }, actor)))
      throw new NotFoundError("Tanggal tutup ini tidak ditemukan atau sudah lewat.");
  };
}
