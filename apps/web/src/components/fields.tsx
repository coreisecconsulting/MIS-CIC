import { type ComponentProps, type ReactNode, useId } from "react";

const control =
  "min-h-11 w-full rounded-md border border-line bg-surface px-3 text-base aria-invalid:border-danger";

type FieldProps = { label: string; error?: string | undefined; hint?: string };

function Field({
  label,
  error,
  hint,
  children,
}: FieldProps & {
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string;
  }) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": `${id}-note` })}
      <p id={`${id}-note`} className={`mt-1 text-sm ${error ? "text-danger" : "text-ink-soft"}`}>
        {error ?? hint}
      </p>
    </div>
  );
}

/** Pakai bersama react-hook-form: `<TextField label="Nama" {...form.register("name")} />`. */
export function TextField({ label, error, hint, ...input }: FieldProps & ComponentProps<"input">) {
  return (
    <Field label={label} error={error} {...(hint ? { hint } : {})}>
      {(shared) => <input className={control} {...shared} {...input} />}
    </Field>
  );
}

export type Choice = { value: string; label: string };

export function SelectField({
  label,
  error,
  hint,
  choices,
  ...select
}: FieldProps & { choices: readonly Choice[] } & ComponentProps<"select">) {
  return (
    <Field label={label} error={error} {...(hint ? { hint } : {})}>
      {(shared) => (
        <select className={control} {...shared} {...select}>
          {choices.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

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
          <input type="checkbox" value={value} className="size-5 accent-brand" {...input} />
          {label}
        </label>
      ))}
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
