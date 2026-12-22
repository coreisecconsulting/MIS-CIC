import { type ReactNode, useId } from "react";

export type FieldProps = { label: string; error?: string | undefined; hint?: string };

/** Label, isian, dan teks bantuan atau galat yang saling terhubung. Internal untuk family ini. */
export function Field({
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
