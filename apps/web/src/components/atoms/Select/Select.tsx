import type { ComponentProps } from "react";
import { withControl } from "@/styles/control";

export type Choice = { value: string; label: string };

type Props = { choices: readonly Choice[] } & ComponentProps<"select">;

/** Pilihan dasar dengan gaya isian yang sama seperti `Input`. */
export function Select({ choices, className, ...props }: Props) {
  return (
    <select className={withControl(className)} {...props}>
      {choices.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
