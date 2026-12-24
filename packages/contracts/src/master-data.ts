import { z } from "zod";
import { listQuerySchema, pageSchema } from "./list";

/** Kelompok pilihan yang bisa diatur dari layar Kategori & Pilihan. */
export const optionSetSchema = z.enum([
  "expertise",
  "business_sector",
  "batch",
  "class_origin",
  "business_ownership",
  "legal_form",
  "business_age",
  "pay_scheme",
  "duty_clarity",
  "daily_manager",
  "operating_phase",
  "revenue_range",
  "capital_source",
]);
export type OptionSet = z.infer<typeof optionSetSchema>;

export const optionSchema = z.object({
  id: z.string(),
  set: optionSetSchema,
  code: z.string(),
  label: z.string(),
  isActive: z.boolean(),
  version: z.number(),
});
export type Option = z.infer<typeof optionSchema>;

export const optionListQuerySchema = listQuerySchema.extend({
  set: optionSetSchema,
  status: z.enum(["active", "inactive", "all"]).default("all"),
});
export type OptionListQuery = z.infer<typeof optionListQuerySchema>;

const label = z
  .string()
  .trim()
  .min(2, "Isi minimal 2 huruf.")
  .max(80, "Maksimal 80 huruf.")
  .regex(/[\p{L}\p{N}]/u, "Isi dengan huruf atau angka.");

export const createOptionSchema = z.strictObject({ set: optionSetSchema, label });
export type CreateOption = z.infer<typeof createOptionSchema>;

/** `version` adalah versi yang sedang dilihat pengguna, untuk mendeteksi perubahan bersamaan. */
export const updateOptionSchema = z.strictObject({
  label: label.optional(),
  isActive: z.boolean().optional(),
  version: z.number().int().positive(),
});
export type UpdateOption = z.infer<typeof updateOptionSchema>;

export const optionResponseSchema = z.object({ data: optionSchema });
export const optionPageSchema = pageSchema(optionSchema);

export const moveOptionSchema = z.strictObject({
  direction: z.enum(["up", "down"]),
  version: updateOptionSchema.shape.version,
  neighbor: z
    .strictObject({ id: z.string().min(1).max(100), version: updateOptionSchema.shape.version })
    .optional(),
});
export type MoveOption = z.infer<typeof moveOptionSchema>;
