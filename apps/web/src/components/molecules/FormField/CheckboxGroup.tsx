import type { ComponentProps } from "react";
import type { Choice } from "@/components/atoms/Select";
import type { FieldProps } from "./FormField";

/** Beberapa pilihan sekaligus. Nilainya menjadi array di react-hook-form. */
export function CheckboxGroup({
  label,
  error,
  choices,
  ...input
}: FieldProps & { choices: readonly Choice[] } & ComponentProps<"input">) {
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{label}</legend>
      {choices.map(({ value, label }) => (
        <label key={value} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            value={value}
            className="size-5 shrink-0 accent-brand"
            {...input}
          />
          {label}
        </label>
      ))}
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
