import type { ComponentProps } from "react";
import { withControl } from "@/styles/control";
import { Field, type FieldProps } from "./FormField";

/** Teks panjang beberapa baris, misalnya catatan. */
export function TextAreaField({
  label,
  error,
  hint,
  ...textarea
}: FieldProps & ComponentProps<"textarea">) {
  return (
    <Field label={label} error={error} {...(hint ? { hint } : {})}>
      {(shared) => (
        <textarea rows={3} className={withControl("w-full py-2.5")} {...shared} {...textarea} />
      )}
    </Field>
  );
}
