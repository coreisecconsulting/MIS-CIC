import type { ClosedDate } from "@cic/contracts";
import { and, asc, eq, gte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Actor } from "../../../kernel/actor";
import { StaleVersionError, ValidationError } from "../../../kernel/app-error";
import { auditLog } from "../../../platform/database/audit-log";
import { D1UnitOfWork } from "../../../platform/database/d1-unit-of-work";
import { isUniqueViolation } from "../../../platform/database/sql-helpers";
import type { ClosedDateRepository } from "../application/ports";
import { schedulingClosedDates as closedDates } from "./scheduling.schema";

export class D1ClosedDates implements ClosedDateRepository {
  readonly #orm;

  constructor(private readonly db: D1Database) {
    this.#orm = drizzle(db);
  }

  list(from: string): Promise<ClosedDate[]> {
    return this.#orm
      .select({ closedOn: closedDates.closedOn, label: closedDates.label })
      .from(closedDates)
      .where(gte(closedDates.closedOn, from))
      .orderBy(asc(closedDates.closedOn))
      .limit(800);
  }

  async insert({ closedOn, label, at }: ClosedDate & { at: number }, actor: Actor): Promise<void> {
    try {
      await new D1UnitOfWork(this.db)
        .add(
          this.#orm
            .insert(closedDates)
            .values({ closedOn, label, createdBy: actor.userId, createdAt: at }),
        )
        .add(this.#audit("closed-date.created", closedOn, actor, at))
        .commit();
    } catch (error) {
      if (isUniqueViolation(error))
        throw new ValidationError({ closedOn: "Tanggal ini sudah ditutup." });
      throw error;
    }
  }

  async remove(
    { closedOn, from, at }: { closedOn: string; from: string; at: number },
    actor: Actor,
  ): Promise<boolean> {
    try {
      // Penjaganya membatalkan audit bila tidak ada baris yang terhapus.
      await new D1UnitOfWork(this.db)
        .addVersioned(
          this.#orm
            .delete(closedDates)
            .where(and(eq(closedDates.closedOn, closedOn), gte(closedDates.closedOn, from))),
        )
        .add(this.#audit("closed-date.removed", closedOn, actor, at))
        .commit();
      return true;
    } catch (error) {
      if (error instanceof StaleVersionError) return false;
      throw error;
    }
  }

  #audit(action: string, closedOn: string, actor: Actor, at: number): D1PreparedStatement {
    return auditLog(this.db, {
      actor,
      action,
      entityType: "closed-date",
      entityId: closedOn,
      at,
    });
  }
}
