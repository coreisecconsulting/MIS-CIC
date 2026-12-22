import { zValidator } from "@hono/zod-validator";
import type { ZodType } from "zod";
import { ValidationError } from "../../kernel/app-error";

/** Memeriksa input dan mengubah kesalahannya menjadi response 400 standar. */
export function validate<Schema extends ZodType, Target extends "json" | "query">(
  target: Target,
  schema: Schema,
) {
  return zValidator(target, schema, (result) => {
    if (result.success) return;
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const names = issue.code === "unrecognized_keys" ? issue.keys : [issue.path.join(".")];
      for (const name of names) fields[name || "_"] ??= issue.message;
    }
    throw new ValidationError(fields);
  });
}
