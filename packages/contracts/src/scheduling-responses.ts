import { z } from "zod";
import {
  closedDateSchema,
  consultationShiftSchema,
  dateExceptionSchema,
  schedulingSettingsSchema,
} from "./scheduling-availability";

/** Versi jadwal mingguan sesudah disimpan, untuk penyimpanan berikutnya. */
export const weeklyScheduleSavedSchema = z.strictObject({
  data: z.strictObject({ version: z.number().int() }),
});
export const dateExceptionResponseSchema = z.strictObject({ data: dateExceptionSchema });

/** Setelan beserta semua shift, termasuk yang nonaktif. */
export const schedulingSetupResponseSchema = z.strictObject({
  data: z.strictObject({
    settings: schedulingSettingsSchema,
    shifts: z.array(consultationShiftSchema),
  }),
});
export type SchedulingSetup = z.infer<typeof schedulingSetupResponseSchema>["data"];
export const schedulingSettingsResponseSchema = z.strictObject({ data: schedulingSettingsSchema });
export const shiftResponseSchema = z.strictObject({ data: consultationShiftSchema });

/** Tanggal tutup mulai hari ini, terdekat lebih dulu. */
export const closedDatesResponseSchema = z.strictObject({ data: z.array(closedDateSchema) });
export const closedDateResponseSchema = z.strictObject({ data: closedDateSchema });
