import type { ComponentProps } from "react";

const variants = {
  primary: "bg-brand text-surface hover:bg-brand-strong",
  secondary: "border border-line bg-surface text-ink hover:border-ink-soft",
  danger: "bg-danger text-surface hover:bg-danger-strong",
} as const;

type Props = ComponentProps<"button"> & { variant?: keyof typeof variants; busy?: boolean };

export function Button({
  variant = "primary",
  busy = false,
  type = "button",
  disabled,
  className = "",
  children,
  ...rest
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 font-medium disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      {...rest}
    >
      {busy ? "Menyimpan…" : children}
    </button>
  );
}
