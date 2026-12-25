import { z } from "zod";
import { HIDDEN, HIDDEN_IN_PARAGRAPH, HIDDEN_MESSAGE, looksBlank } from "./text";

/** Kunci tahap (PHASE_4_PLAN 2A). Tetap, walau namanya diganti. */
export const clientStageKeySchema = z.enum([
  "lead_in",
  "qualification",
  "follow_up",
  "initial_consultation",
  "assessment",
  "result_presentation",
  "agreement",
  "engagement",
  "extended_engagement",
  "completed",
  "lost",
]);
export type ClientStageKey = z.infer<typeof clientStageKeySchema>;

const version = z.number().int().min(1);
const stage = z.object({ key: clientStageKeySchema, label: z.string() });

/** Tahap asal, pelaku, dan waktunya tidak pernah dikirim: server membacanya sendiri. */
export const moveClientStageSchema = z.strictObject({
  version,
  to: clientStageKeySchema,
  reason: z
    .string()
    .trim()
    .max(500, "Maksimal 500 huruf.")
    .refine((value) => !HIDDEN_IN_PARAGRAPH.test(value), HIDDEN_MESSAGE)
    // Riwayat tidak bisa diperbaiki, jadi alasan yang tampak kosong ditolak di sini. Yang benar-benar
    // kosong dibiarkan: wajib tidaknya tergantung perpindahannya.
    .refine((value) => value === "" || !looksBlank(value), "Tulis alasannya.")
    .optional(),
});
export type MoveClientStage = z.infer<typeof moveClientStageSchema>;

export const clientStagesSchema = z.strictObject({
  /** Versi klien saat `moves` dihitung. Sertakan saat memindahkan. */
  version,
  /** Terbaru lebih dulu, paling banyak 100. */
  history: z.array(
    z.strictObject({
      id: z.string(),
      from: stage.nullable(),
      to: stage,
      changedBy: z.string().nullable(),
      changedAt: z.iso.datetime(),
      /** Tidak ada bagi yang tidak boleh melihat catatan klien. */
      reason: z.string().nullable().optional(),
    }),
  ),
  /** Tujuan yang boleh bagi pengguna ini, menurut aturan yang sama dengan saat memindahkan. */
  moves: z.array(
    stage.extend({
      kind: z.enum(["advance", "skip", "back", "complete", "lose", "reopen"]),
      needsReason: z.boolean(),
    }),
  ),
});
export type ClientStages = z.infer<typeof clientStagesSchema>;
export const clientStagesResponseSchema = z.object({ data: clientStagesSchema });

const label = z
  .string()
  .trim()
  .min(2, "Isi nama, minimal 2 huruf.")
  .max(80, "Maksimal 80 huruf.")
  .refine((value) => !HIDDEN.test(value), HIDDEN_MESSAGE);
const columnKey = z.string().min(1).max(40);

export const crmSettingsSchema = z.strictObject({
  /** Kolom papan, sesuai urutannya. */
  columns: z.array(z.strictObject({ key: columnKey, label: z.string(), version })),
  stages: z.array(
    z.strictObject({
      key: clientStageKeySchema,
      label: z.string(),
      /** Null untuk tahap akhir, yang tidak tampil di papan. */
      columnKey: columnKey.nullable(),
      version,
    }),
  ),
});
export type CrmSettings = z.infer<typeof crmSettingsSchema>;
export const crmSettingsResponseSchema = z.object({ data: crmSettingsSchema });

export const updateCrmStageSchema = z.strictObject({
  version,
  label,
  /** Wajib untuk tahap 1 sampai 9, dan null untuk tahap akhir. */
  columnKey: columnKey.nullable(),
});
export type UpdateCrmStage = z.infer<typeof updateCrmStageSchema>;

export const updateCrmColumnSchema = z.strictObject({ version, label });
export type UpdateCrmColumn = z.infer<typeof updateCrmColumnSchema>;

/** Semua kolom dalam urutan yang baru. Kolom yang kurang, ganda, atau sudah berubah ditolak. */
export const orderCrmColumnsSchema = z.strictObject({
  columns: z
    .array(z.strictObject({ key: columnKey, version }))
    .min(1)
    .max(20),
});
export type OrderCrmColumns = z.infer<typeof orderCrmColumnsSchema>;
