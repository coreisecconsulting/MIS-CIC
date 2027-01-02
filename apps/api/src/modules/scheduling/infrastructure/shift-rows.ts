import type { ConsultationShift } from "@cic/contracts";
import { asc } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { weekdaysOf } from "../domain/availability";
import { consultationShifts } from "./scheduling.schema";

/** Semua shift, termasuk yang nonaktif, menurut jam mulainya. Jumlahnya dibatasi use case. */
export const selectShifts = (orm: DrizzleD1Database) =>
  orm
    .select({
      id: consultationShifts.id,
      name: consultationShifts.name,
      startMinute: consultationShifts.startMinute,
      endMinute: consultationShifts.endMinute,
      weekdayMask: consultationShifts.weekdayMask,
      isActive: consultationShifts.isActive,
      version: consultationShifts.version,
    })
    .from(consultationShifts)
    .orderBy(asc(consultationShifts.startMinute), asc(consultationShifts.sortOrder))
    .limit(100);

type ShiftRow = Awaited<ReturnType<typeof selectShifts>>[number];
export const toShift = ({ weekdayMask, ...row }: ShiftRow): ConsultationShift => ({
  ...row,
  weekdays: weekdaysOf(weekdayMask),
});
