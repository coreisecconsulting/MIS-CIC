import { z } from "zod";
import { permissionSchema } from "./permissions";

export const meResponseSchema = z.object({
  data: z.object({ id: z.string(), name: z.string(), permissions: z.array(permissionSchema) }),
});

export type MeResponse = z.infer<typeof meResponseSchema>;
