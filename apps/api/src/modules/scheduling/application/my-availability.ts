import type {
  CreateDateException,
  DateException,
  MyAvailabilityResponse,
  UpdateWeeklySchedule,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import { BusinessRuleError, NotFoundError, ValidationError } from "../../../kernel/app-error";
import { invalidCells, weekdayMaskOf } from "../domain/availability";
import { runsWithin, todayInWib } from "../domain/date-rules";
import { timeZoneOf } from "../domain/time-zone";
import type { AvailabilityRepository, StoredSchedule } from "./ports";

type Dependencies = { availability: AvailabilityRepository; now: () => number };

/** Batas teknis, supaya seluruh daftarnya selalu muat dalam satu pembacaan. */
export const MAX_EXCEPTIONS = 100;

/**
 * Pemilik selalu ditentukan dari sesi, tidak pernah dari input. Dengan begitu tidak ada ID yang bisa
 * diganti untuk membuka atau mengubah jadwal orang lain, apa pun cakupan izinnya.
 */
async function loadOwn({ availability, now }: Dependencies, actor: Actor) {
  const consultant = await availability.findConsultant(actor.userId);
  if (!consultant) throw new NotFoundError("Anda belum punya profil konsultan yang aktif.");
  const at = now();
  const today = todayInWib(at);
  return { consultant, at, today, schedule: await availability.read(consultant.id, today) };
}

const masked = (shifts: StoredSchedule["shifts"]) =>
  shifts.map((shift) => ({ ...shift, weekdayMask: weekdayMaskOf(shift.weekdays) }));

export function createGetMyAvailability(deps: Dependencies) {
  return async (actor: Actor): Promise<MyAvailabilityResponse["data"]> => {
    const { consultant, schedule } = await loadOwn(deps, actor);
    // Kotak yang shift-nya sudah ditutup tidak ikut, supaya yang tampil selalu bisa disimpan lagi.
    const closed = new Set(invalidCells(schedule.weekly, masked(schedule.shifts)));
    return {
      ...schedule,
      weekly: schedule.weekly.filter((cell) => !closed.has(cell)),
      timeZone: timeZoneOf(consultant.cityCode),
    };
  };
}

export function createUpdateWeeklySchedule(deps: Dependencies) {
  return async (
    actor: Actor,
    { version, cells }: UpdateWeeklySchedule,
  ): Promise<{ version: number }> => {
    const { consultant, at, schedule } = await loadOwn(deps, actor);
    if (invalidCells(cells, masked(schedule.shifts)).length > 0)
      throw new ValidationError(
        { cells: "Ada shift yang sudah tidak tersedia. Muat ulang, lalu pilih lagi." },
        "Ada shift yang sudah tidak tersedia. Muat ulang, lalu pilih lagi.",
      );
    await deps.availability.replaceWeekly(
      { consultantId: consultant.id, expectedVersion: version, cells, at },
      actor,
    );
    return { version: version + 1 };
  };
}

export function createAddDateException(deps: Dependencies & { newId: () => string }) {
  return async (actor: Actor, input: CreateDateException): Promise<DateException> => {
    const { consultant, at, today, schedule } = await loadOwn(deps, actor);
    const { kind, startsOn, endsOn, shiftId = null } = input;
    if (startsOn < today)
      throw new ValidationError({ startsOn: "Tanggal mulai tidak boleh sebelum hari ini (WIB)." });
    if (shiftId !== null) {
      const shift = masked(schedule.shifts).find(({ id }) => id === shiftId);
      if (!shift?.isActive) throw new ValidationError({ shiftId: "Shift ini tidak tersedia." });
      if (!runsWithin(shift, startsOn, endsOn))
        throw new ValidationError({ shiftId: "Shift ini tidak berlaku di tanggal itu." });
    }
    const isSame = (other: DateException) =>
      other.kind === kind &&
      other.startsOn === startsOn &&
      other.endsOn === endsOn &&
      other.shiftId === shiftId;
    if (schedule.exceptions.some(isSame))
      throw new ValidationError({ startsOn: "Tanggal dan shift ini sudah tercatat." });
    if (schedule.exceptions.length >= MAX_EXCEPTIONS)
      throw new BusinessRuleError(
        `Paling banyak ${MAX_EXCEPTIONS} catatan tanggal. Cabut yang tidak dipakai.`,
      );
    const exception = { id: deps.newId(), kind, startsOn, endsOn, shiftId };
    await deps.availability.addException({ ...exception, consultantId: consultant.id, at }, actor);
    return exception;
  };
}

export function createRevokeDateException(deps: Dependencies) {
  return async (actor: Actor, id: string): Promise<void> => {
    const { consultant, at, schedule } = await loadOwn(deps, actor);
    // Milik orang lain, sudah dicabut, dan sudah lewat dijawab sama.
    if (!schedule.exceptions.some((exception) => exception.id === id))
      throw new NotFoundError("Catatan tanggal ini tidak ditemukan.");
    await deps.availability.revokeException({ id, consultantId: consultant.id, at }, actor);
  };
}
