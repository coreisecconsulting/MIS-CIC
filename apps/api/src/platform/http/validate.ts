import { REQUEST_MAX_BYTES } from "@cic/contracts";
import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import type { ZodType } from "zod";
import { ValidationError } from "../../kernel/app-error";
import { limitBody } from "./body-limit";

/**
 * Memeriksa input dan mengubah kesalahannya menjadi response 400 standar. Isi JSON yang terlalu
 * besar ditolak sebelum diurai, jadi pasang ini sesudah pemeriksaan izin dan `sameActor`.
 */
export function validate<Schema extends ZodType, Target extends "json" | "query">(
  target: Target,
  schema: Schema,
) {
  const check = zValidator(target, schema, (result, c) => {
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
  if (target === "query") return check;
  const limited: typeof check = async (c, next) => {
    await limitBody(c, REQUEST_MAX_BYTES);
    try {
      // Hono throws before the validation hook when the JSON cannot be parsed.
      await check(c, async () => {});
    } catch (error) {
      if (error instanceof HTTPException && error.status === 400)
        throw new ValidationError({ _: "Kirim isi JSON yang valid." });
      throw error;
    }
    await next();
  };
  return limited;
}
