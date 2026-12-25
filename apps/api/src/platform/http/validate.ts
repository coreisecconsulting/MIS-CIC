import { zValidator } from "@hono/zod-validator";
import type { ZodType } from "zod";
import { ValidationError } from "../../kernel/app-error";

/** Memeriksa input dan mengubah kesalahannya menjadi response 400 standar. */
export function validate<Schema extends ZodType, Target extends "json" | "query">(
  target: Target,
  schema: Schema,
) {
  return zValidator(target, schema, (result, c) => {
    // Hono mengabaikan isi yang bukan JSON dan memeriksa objek kosong, sehingga skema yang semua
    // isiannya punya nilai bawaan akan lolos tanpa isian yang sebenarnya dikirim.
    const [mediaType = ""] = (c.req.header("Content-Type") ?? "").split(";");
    if (target === "json" && mediaType.trim().toLowerCase() !== "application/json")
      throw new ValidationError({ _: "Kirim isinya sebagai JSON." });
    if (result.success) return;
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const names = issue.code === "unrecognized_keys" ? issue.keys : [issue.path.join(".")];
      for (const name of names) fields[name || "_"] ??= issue.message;
    }
    throw new ValidationError(fields);
  });
}
