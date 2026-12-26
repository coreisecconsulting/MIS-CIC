import { z } from "zod";
import { HIDDEN_IN_PARAGRAPH, HIDDEN_MESSAGE, looksBlank } from "./text";

export const followUpChannelSchema = z.enum(["whatsapp", "phone", "video", "in_person", "email"]);
export type FollowUpChannel = z.infer<typeof followUpChannelSchema>;

/** Tanggal WIB. */
const day = z.iso.date("Pilih tanggalnya.");
const id = z.string().min(1, "Pilih PIC-nya.").max(64);
const paragraph = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} huruf.`)
    .refine((value) => !HIDDEN_IN_PARAGRAPH.test(value), HIDDEN_MESSAGE);
const optional = (max: number) =>
  paragraph(max)
    .transform((value) => value || null)
    .nullable()
    .default(null);

/** Pembuat dan waktunya tidak pernah dikirim: server mengisinya sendiri. */
export const scheduleFollowUpSchema = z.strictObject({ dueOn: day, picUserId: id });
export type ScheduleFollowUp = z.infer<typeof scheduleFollowUpSchema>;

export const completeFollowUpSchema = z
  .strictObject({
    channel: followUpChannelSchema,
    summary: optional(2000),
    /** Jadwal berikutnya, disimpan bersama penyelesaiannya atau tidak sama sekali. */
    next: scheduleFollowUpSchema.extend({ action: optional(500) }).optional(),
    noNextReason: paragraph(500)
      .refine((value) => !looksBlank(value), "Tulis alasannya.")
      .optional(),
  })
  .refine(({ next, noNextReason }) => (next === undefined) !== (noNextReason === undefined), {
    message: "Buat jadwal berikutnya, atau tulis alasan tanpa jadwal.",
    path: ["next"],
  });
export type CompleteFollowUp = z.infer<typeof completeFollowUpSchema>;
export type CompleteFollowUpInput = z.input<typeof completeFollowUpSchema>;

/**
 * Penanda klien yang sedang berjalan, dihitung saat dibaca menurut tanggal WIB. `dueOn` hanya ada
 * bila terjadwal.
 */
export const followUpMarkerSchema = z.strictObject({
  status: z.enum(["never", "scheduled", "today", "overdue", "unscheduled"]),
  dueOn: z.string().nullable(),
});
export type FollowUpMarker = z.infer<typeof followUpMarkerSchema>;

export const followUpSchema = z.strictObject({
  id: z.string(),
  state: z.enum(["active", "done", "stopped"]),
  dueOn: z.string(),
  pic: z.object({ id: z.string(), label: z.string() }),
  channel: followUpChannelSchema.nullable(),
  summary: z.string().nullable(),
  nextAction: z.string().nullable(),
  noNextReason: z.string().nullable(),
  createdBy: z.string(),
  createdAt: z.iso.datetime(),
  /** Waktu dilakukan atau dihentikan; null selama masih aktif. */
  closedAt: z.iso.datetime().nullable(),
});
export type FollowUp = z.infer<typeof followUpSchema>;

export const clientFollowUpsSchema = z.strictObject({
  /** Null bila kliennya selesai, tidak lanjut, atau terarsip. */
  marker: followUpMarkerSchema.nullable(),
  /** Hari ini menurut server, WIB. Jadwal baru tidak boleh sebelumnya. */
  today: z.string(),
  active: followUpSchema.nullable(),
  /** Yang selesai dan dihentikan, terbaru lebih dulu, paling banyak 100. */
  history: z.array(followUpSchema),
  /** Tidak ada bagi yang hanya boleh melihat. */
  form: z
    .strictObject({
      /** Akun Tim Pusat yang aktif. */
      pics: z.array(z.object({ id: z.string(), label: z.string() })),
      /** PIC klien, atau pengguna ini bila kliennya belum punya. */
      defaultPicId: z.string().nullable(),
    })
    .optional(),
});
export type ClientFollowUps = z.infer<typeof clientFollowUpsSchema>;
export const clientFollowUpsResponseSchema = z.object({ data: clientFollowUpsSchema });
export const followUpSavedResponseSchema = z.object({ data: z.strictObject({ id: z.string() }) });
