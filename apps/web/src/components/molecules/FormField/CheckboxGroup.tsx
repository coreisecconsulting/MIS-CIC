import { type ComponentProps, useId } from "react";
import type { Choice } from "@/components/atoms/Select";
import type { FieldProps } from "./FormField";

/**
 * Beberapa pilihan sekaligus. Nilainya menjadi array di react-hook-form. Pesan galat dihubungkan
 * ke setiap kotak centang (`aria-describedby`, `aria-invalid`), karena fokus pindah ke kotak
 * pertama saat simpan gagal dan pembaca layar hanya membacakan kotak yang difokus.
 */
export function CheckboxGroup({
  label,
  error,
  hint,
  choices,
  scrollable = false,
  ...input
}: FieldProps & {
  choices: readonly Choice[];
  /** Kotak bergaris yang bisa digulir untuk pilihan panjang, seperti `.pick` di prototipe. */
  scrollable?: boolean;
} & ComponentProps<"input">) {
  const errorId = useId();
  const boxes = choices.map(({ value, label }) => (
    <label key={value} className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        value={value}
        className="size-5 shrink-0 accent-brand"
        aria-invalid={Boolean(error)}
        {...(error ? { "aria-describedby": errorId } : {})}
        {...input}
      />
      {label}
    </label>
  ));
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{label}</legend>
      {hint && <p className="mb-1 text-sm text-ink-soft">{hint}</p>}
      {scrollable ? (
        <div className="max-h-52 divide-y divide-line overflow-y-auto rounded-control border border-line-strong px-3">
          {boxes}
        </div>
      ) : (
        boxes
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
