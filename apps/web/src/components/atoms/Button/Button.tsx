import type { ComponentProps } from "react";

/**
 * Warna garis per varian. Lebar garis 1 px ada pada ukuran landing (`base`, `mini`, `lg`),
 * seperti prototipe `button{border:1px solid …}`; ukuran dashboard tidak berubah.
 * Hover dan link mengikuti V-01 dan V-02, garis tombol sekunder mengikuti V-05.
 */
const variants = {
  primary: "border-brand bg-brand text-on-brand hover:border-brand-strong hover:bg-brand-strong",
  secondary: "border border-line-strong bg-surface text-ink hover:border-ink hover:bg-canvas",
  ghost: "border-transparent text-brand-strong hover:bg-brand-soft",
  danger: "border-danger bg-danger text-on-brand hover:border-danger-strong hover:bg-danger-strong",
} as const;

/**
 * V-08: di HP minimal 44 px; di desktop mengikuti prototipe.
 * - `md`, `sm`: tombol dashboard (40 px dan 32 px di desktop).
 * - `base`: tombol bawaan prototipe di landing page (40 px, jarak sisi 14 px; 12 px di HP).
 * - `mini`: prototipe `.mini` (32 px, teks 13 px, sudut 8 px).
 * - `lg`: prototipe `.lgb` (50 px, jarak sisi 22 px, teks 16 px, sudut 12 px).
 */
const sizes = {
  md: "min-h-11 gap-2 rounded-control px-4 text-sm desktop:min-h-10",
  sm: "min-h-11 gap-2 rounded-control px-3 text-sm desktop:min-h-8",
  base: "min-h-11 gap-1.5 whitespace-nowrap border rounded-control px-3 text-sm desktop:min-h-10 desktop:px-3.5",
  mini: "min-h-11 gap-1.5 whitespace-nowrap border rounded-lg px-2.5 text-small desktop:min-h-8",
  lg: "min-h-12.5 gap-1.5 whitespace-nowrap border rounded-xl px-5.5 text-base",
} as const;

type Look = { variant?: keyof typeof variants; size?: keyof typeof sizes };

function buttonClass(
  variant: Look["variant"] | undefined,
  size: Look["size"] | undefined,
  extra: string,
) {
  return `inline-flex cursor-pointer items-center justify-center font-medium ${sizes[size ?? "md"]} ${variants[variant ?? "primary"]} ${extra}`;
}

type Props = ComponentProps<"button"> & Look & { busy?: boolean };

export function Button({
  variant,
  size,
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
      className={buttonClass(
        variant,
        size,
        `disabled:cursor-not-allowed disabled:opacity-60 ${className}`,
      )}
      {...rest}
    >
      {busy ? "Menyimpan…" : children}
    </button>
  );
}

/** Link yang tampil seperti tombol: untuk pindah halaman atau ke bagian lain di halaman yang sama. */
export function ButtonLink({
  variant,
  size,
  className = "",
  ...rest
}: ComponentProps<"a"> & Look & { href: string }) {
  return <a className={buttonClass(variant, size, className)} {...rest} />;
}
