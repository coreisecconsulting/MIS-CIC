import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ApiError } from "./api-client";

/**
 * Menampilkan kesalahan dari server di isian yang tepat. Mengembalikan pesan umum bila
 * kesalahannya bukan milik isian tertentu.
 */
export function applyServerErrors<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  error: unknown,
): string | null {
  if (!(error instanceof ApiError)) return "Terjadi kesalahan. Coba lagi.";
  const known = Object.entries(error.fields).filter(([name]) => name in form.getValues());
  for (const [name, message] of known) form.setError(name as Path<Values>, { message });
  return known.length > 0 ? null : error.message;
}
