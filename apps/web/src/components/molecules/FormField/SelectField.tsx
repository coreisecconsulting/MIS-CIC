import type { ComponentProps } from "react";
import { type Choice, Select } from "@/components/atoms/Select";
import { Field, type FieldProps } from "./FormField";

export function SelectField({
  label,
  error,
  hint,
  choices,
  ...select
}: FieldProps & { choices: readonly Choice[] } & ComponentProps<"select">) {
  return (
    <Field label={label} error={error} {...(hint ? { hint } : {})}>
      {(shared) => <Select className="w-full" choices={choices} {...shared} {...select} />}
    </Field>
  );
}
