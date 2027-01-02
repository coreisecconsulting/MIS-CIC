import { z } from "zod";
import { listQuerySchema, pageSchema } from "./list";

export const userStatusSchema = z.enum(["active", "disabled"]);

export const roleSchema = z.object({ id: z.string(), name: z.string() });
export type Role = z.infer<typeof roleSchema>;
export const roleListSchema = z.object({ data: z.array(roleSchema) });

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  status: userStatusSchema,
  roles: z.array(roleSchema),
  lastLoginAt: z.iso.datetime().nullable(),
  version: z.number(),
});
export type User = z.infer<typeof userSchema>;

export const userListQuerySchema = listQuerySchema.extend({
  status: userStatusSchema.or(z.literal("all")).default("all"),
  /** ID peran; kosong berarti semua peran. */
  role: z.string().max(100).default(""),
});
export type UserListQuery = z.infer<typeof userListQuerySchema>;

const name = z.string().trim().min(2, "Isi minimal 2 huruf.").max(120, "Maksimal 120 huruf.");
const roleIds = z.array(z.string()).min(1, "Pilih minimal satu peran.").max(10);

export const createUserSchema = z.strictObject({
  name,
  email: z.string().trim().max(254).pipe(z.email("Tulis alamat email Google yang benar.")),
  roleIds,
});
export type CreateUser = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.strictObject({
  name,
  roleIds,
  status: userStatusSchema,
  version: z.number().int().positive(),
});
export type UpdateUser = z.infer<typeof updateUserSchema>;

export const userResponseSchema = z.object({ data: userSchema });
/** Rincian satu pengguna. Tautan Google hanya ada atau tidak; ID akunnya tidak pernah dikirim. */
export const userDetailSchema = userSchema.extend({
  createdAt: z.iso.datetime(),
  isGoogleLinked: z.boolean(),
});
export type UserDetail = z.infer<typeof userDetailSchema>;
export const userDetailResponseSchema = z.object({ data: userDetailSchema });
export const userPageSchema = pageSchema(userSchema);
