import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import type {
  AvailabilityRepository,
  NewException,
  StoredSchedule,
  WeeklyChange,
} from "../application/ports";
import {
  consultantDateExceptions as exceptions,
  consultantSchedules as schedules,
  consultantWeeklyShifts as weeklyShifts,
} from "./scheduling.schema";
import { selectShifts, toShift } from "./shift-rows";

export class D1Availability implements AvailabilityRepository {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  findConsultant(userId: string): Promise<{ id: string; cityCode: string } | null> {
    return this.db
      .prepare(
        `SELECT id, city_code AS cityCode FROM consultants
         WHERE user_id = ? AND archived_at IS NULL LIMIT 1`,
      )
      .bind(userId)
      .first();
  }

  async read(consultantId: string, today: string): Promise<StoredSchedule> {
    const [saved, weekly, dates, shifts] = await this.#orm.batch([
      this.#orm
        .select({ version: schedules.version })
        .from(schedules)
        .where(eq(schedules.consultantId, consultantId))
        .limit(1),
      this.#orm
        .select({ weekday: weeklyShifts.weekday, shiftId: weeklyShifts.shiftId })
        .from(weeklyShifts)
        .where(eq(weeklyShifts.consultantId, consultantId))
        .orderBy(asc(weeklyShifts.weekday), asc(weeklyShifts.shiftId))
        .limit(200),
      this.#orm
        .select({
          id: exceptions.id,
          kind: exceptions.kind,
          startsOn: exceptions.startsOn,
          endsOn: exceptions.endsOn,
          shiftId: exceptions.shiftId,
        })
        .from(exceptions)
        .where(
          and(
            eq(exceptions.consultantId, consultantId),
            isNull(exceptions.revokedAt),
            gte(exceptions.endsOn, today),
          ),
        )
        .orderBy(asc(exceptions.startsOn), asc(exceptions.id))
        .limit(200),
      selectShifts(this.#orm),
    ]);
    return {
      version: saved[0]?.version ?? 0,
      weekly,
      exceptions: dates,
      shifts: shifts.map(toShift),
    };
  }

  async replaceWeekly(
    { consultantId, expectedVersion, cells, at }: WeeklyChange,
    actor: Actor,
  ): Promise<void> {
    // Pengisian pertama yang bersamaan: yang kedua tidak menambah baris, jadi penjaganya menolak.
    const claim =
      expectedVersion === 0
        ? this.#orm
            .insert(schedules)
            .values({ consultantId, updatedBy: actor.userId, updatedAt: at, version: 1 })
            .onConflictDoNothing()
        : this.#orm
            .update(schedules)
            .set({ updatedBy: actor.userId, updatedAt: at, version: expectedVersion + 1 })
            .where(
              and(eq(schedules.consultantId, consultantId), eq(schedules.version, expectedVersion)),
            );
    await new D1UnitOfWork(this.db)
      .addVersioned(claim)
      .add(this.#orm.delete(weeklyShifts).where(eq(weeklyShifts.consultantId, consultantId)))
      .add(
        this.db
          .prepare(
            `INSERT INTO consultant_weekly_shifts (consultant_id, weekday, shift_id)
             SELECT ?, json_extract(value, '$.weekday'), json_extract(value, '$.shiftId')
             FROM json_each(?)`,
          )
          .bind(consultantId, JSON.stringify(cells)),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "consultant-schedule.updated",
          entityType: "consultant-schedule",
          entityId: consultantId,
          metadata: { version: expectedVersion + 1, cells: cells.length },
          at,
        }),
      )
      .commit();
  }

  async addException(
    { id, consultantId, kind, startsOn, endsOn, shiftId, at }: NewException,
    actor: Actor,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .add(
        this.#orm.insert(exceptions).values({
          id,
          consultantId,
          kind,
          startsOn,
          endsOn,
          shiftId,
          createdBy: actor.userId,
          createdAt: at,
        }),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "date-exception.created",
          entityType: "date-exception",
          entityId: id,
          metadata: { consultantId, kind, startsOn, endsOn, shiftId },
          at,
        }),
      )
      .commit();
  }

  async revokeException(
    { id, consultantId, at }: { id: string; consultantId: string; at: number },
    actor: Actor,
  ): Promise<void> {
    await new D1UnitOfWork(this.db)
      .addVersioned(
        this.#orm
          .update(exceptions)
          .set({ revokedAt: at })
          .where(
            and(
              eq(exceptions.id, id),
              eq(exceptions.consultantId, consultantId),
              isNull(exceptions.revokedAt),
            ),
          ),
      )
      .add(
        auditLog(this.db, {
          actor,
          action: "date-exception.revoked",
          entityType: "date-exception",
          entityId: id,
          metadata: { consultantId },
          at,
        }),
      )
      .commit();
  }
}
