import { z } from "zod";
import { listQuerySchema, pageSchema } from "./list";
import { permissionSchema, scopeSchema } from "./permissions";

export const meResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    name: z.string(),
    permissions: z.array(permissionSchema),
    /** Cakupan setiap izin di atas. Hanya untuk tampilan; API memeriksanya sendiri. */
    scopes: z.partialRecord(permissionSchema, scopeSchema),
    /** Izin yang juga diberikan dengan cakupan `own`, walau cakupan terluasnya lebih luas. */
    ownPermissions: z.array(permissionSchema),
  }),
});

export type MeResponse = z.infer<typeof meResponseSchema>;

export const sessionQuerySchema = listQuerySchema.pick({ page: true, pageSize: true });
export type SessionQuery = z.infer<typeof sessionQuerySchema>;
export const deviceIdSchema = z.string().regex(/^[1-9][0-9]{0,18}\.[A-Za-z0-9_-]{43}$/);
const deviceSchema = z.strictObject({
  id: deviceIdSchema,
  current: z.boolean(),
  browser: z.string().nullable(),
  os: z.string().nullable(),
  createdAt: z.number().int(),
  lastSeenAt: z.number().int(),
});
export type SignedInDevice = z.infer<typeof deviceSchema>;
export const sessionPageSchema = pageSchema(deviceSchema);

/**
 * Header wajib pada setiap penulisan data pribadi: ID pengguna yang membuka layarnya. Server
 * menolak dengan 409 `ACTOR_MISMATCH` bila berbeda dari pengguna yang sedang masuk.
 */
export const EXPECTED_ACTOR_HEADER = "X-Expected-Actor";
