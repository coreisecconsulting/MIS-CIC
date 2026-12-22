import type { ComponentProps } from "react";
import { Input } from "@/components/atoms/Input";
import { Field, type FieldProps } from "./FormField";

/** Pakai bersama react-hook-form: `<TextField label="Nama" {...form.register("name")} />`. */
export function TextField({ label, error, hint, ...input }: FieldProps & ComponentProps<"input">) {
  return (
    <Field label={label} error={error} {...(hint ? { hint } : {})}>
      {(shared) => <Input className="w-full" {...shared} {...input} />}
    </Field>
  );
}
