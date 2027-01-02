import type {
  ConsultationShift,
  CreateShift,
  SchedulingSettings,
  SchedulingSetup,
  UpdateShift,
} from "@cic/contracts";
import type { Actor } from "../../../kernel/actor";
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  StaleVersionError,
} from "../../../kernel/app-error";
import type { SchedulingSetupRepository } from "./ports";

type Dependencies = { setup: SchedulingSetupRepository; now: () => number };

/** Batas teknis, supaya kisi jadwalnya selalu muat dalam satu pembacaan. */
export const MAX_SHIFTS = 50;

function assertManages(actor: Actor): void {
  if (actor.permissions.get("master-data.manage") !== "all")
    throw new ForbiddenError("Anda tidak punya izin mengatur penjadwalan.");
}

export function createGetSchedulingSetup({ setup }: Pick<Dependencies, "setup">) {
  return async (actor: Actor): Promise<SchedulingSetup> => {
    assertManages(actor);
    return setup.read();
  };
}

export function createUpdateSchedulingSettings({ setup, now }: Dependencies) {
  return async (actor: Actor, input: SchedulingSettings): Promise<SchedulingSettings> => {
    assertManages(actor);
    await setup.updateSettings({ ...input, at: now() }, actor);
    return { ...input, version: input.version + 1 };
  };
}

export function createCreateShift({ setup, now, newId }: Dependencies & { newId: () => string }) {
  return async (actor: Actor, input: CreateShift): Promise<ConsultationShift> => {
    assertManages(actor);
    const { shifts } = await setup.read();
    if (shifts.length >= MAX_SHIFTS)
      throw new BusinessRuleError(
        `Paling banyak ${MAX_SHIFTS} shift. Aktifkan lagi shift yang sudah ada.`,
      );
    const id = newId();
    await setup.insertShift({ ...input, id, at: now() }, actor);
    return { ...input, id, isActive: true, version: 1 };
  };
}

/** Menonaktifkan shift tidak membatalkan sesi yang sudah ada. Jamnya tidak bisa diubah. */
export function createUpdateShift({ setup, now }: Dependencies) {
  return async (
    actor: Actor,
    id: string,
    { version, ...input }: UpdateShift,
  ): Promise<ConsultationShift> => {
    assertManages(actor);
    const current = (await setup.read()).shifts.find((shift) => shift.id === id);
    if (!current) throw new NotFoundError("Shift ini tidak ditemukan.");
    // Nilai yang tidak dikirim diambil dari `current`, jadi versinya harus yang dilihat pengguna.
    // Perubahan di antara pembacaan ini dan penyimpanan ditolak penjaga di database.
    if (current.version !== version) throw new StaleVersionError();
    const change = {
      name: input.name ?? current.name,
      weekdays: input.weekdays ?? current.weekdays,
      isActive: input.isActive ?? current.isActive,
    };
    await setup.updateShift({ ...change, id, expectedVersion: version, at: now() }, actor);
    return { ...current, ...change, version: version + 1 };
  };
}
