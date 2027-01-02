import type { SchedulingSettings, SchedulingSetup } from "@cic/contracts";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import type { NewShift, SchedulingSetupRepository, ShiftChange } from "../application/ports";
import { weekdayMaskOf } from "../domain/availability";
import { schedulingSettings, consultationShifts as shifts } from "./scheduling.schema";
import { selectShifts, toShift } from "./shift-rows";

export class D1SchedulingSetup implements SchedulingSetupRepository {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  async read(): Promise<SchedulingSetup> {
    const [settings, rows] = await this.#orm.batch([
      this.#orm
        .select({
          offerHoldHours: schedulingSettings.offerHoldHours,
          version: schedulingSettings.version,
        })
        .from(schedulingSettings)
        .where(eq(schedulingSettings.id, 1))
        .limit(1),
      selectShifts(this.#orm),
    ]);
    // Baris ini dibuat migration 0017 dan tidak pernah dihapus.
    if (!settings[0]) throw new Error("scheduling_settings is empty");
    return { settings: settings[0], shifts: rows.map(toShift) };
  }

  async updateSettings(
    { offerHoldHours, version, at }: SchedulingSettings & { at: number },
    actor: Actor,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.#orm
          .update(schedulingSettings)
          .set({ offerHoldHours, updatedBy: actor.userId, updatedAt: at, version: version + 1 })
          .where(and(eq(schedulingSettings.id, 1), eq(schedulingSettings.version, version))),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "scheduling-settings.updated",
          entityType: "scheduling-settings",
          entityId: null,
          metadata: { offerHoldHours },
          at,
        }),
      )
      .commit();
  }

  async insertShift(
    { id, name, startMinute, endMinute, weekdays, at }: NewShift,
    actor: Actor,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .add(
        this.#orm.insert(shifts).values({
          id,
          name,
          startMinute,
          endMinute,
          weekdayMask: weekdayMaskOf(weekdays),
          isActive: true,
          sortOrder: sql<number>`(SELECT COALESCE(MAX(sort_order), 0) + 1 FROM consultation_shifts)`,
          updatedAt: at,
          version: 1,
        }),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "shift.created",
          entityType: "shift",
          entityId: id,
          metadata: { startMinute, endMinute, weekdays },
          at,
        }),
      )
      .commit();
  }

  async updateShift(
    { id, name, weekdays, isActive, expectedVersion, at }: ShiftChange,
    actor: Actor,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.#orm
          .update(shifts)
          .set({
            name,
            weekdayMask: weekdayMaskOf(weekdays),
            isActive,
            updatedAt: at,
            version: expectedVersion + 1,
          })
          .where(and(eq(shifts.id, id), eq(shifts.version, expectedVersion))),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "shift.updated",
          entityType: "shift",
          entityId: id,
          metadata: { weekdays, isActive },
          at,
        }),
      )
      .commit();
  }
}
