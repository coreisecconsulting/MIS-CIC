import type { ComponentProps } from "react";

const variants = {
  primary: "bg-brand text-on-brand hover:bg-brand-strong",
  secondary: "border border-line-strong bg-surface text-ink hover:border-ink hover:bg-canvas",
  ghost: "text-brand-strong hover:bg-brand-soft",
  danger: "bg-danger text-on-brand hover:bg-danger-strong",
} as const;

/** V-08: di HP minimal 44 px; di desktop mengikuti prototipe (40 px dan 32 px). */
const sizes = {
  md: "min-h-11 px-4 desktop:min-h-10",
  sm: "min-h-11 px-3 desktop:min-h-8",
} as const;

type Props = ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  busy?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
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
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-control text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${sizes[size]} ${variants[variant]} ${className}`}
      {...rest}
    >
      {busy ? "Menyimpan…" : children}
    </button>
  );
}
