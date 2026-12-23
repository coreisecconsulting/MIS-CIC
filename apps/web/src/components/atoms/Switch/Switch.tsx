type Props = {
  /** Nama tetap untuk pembaca layar; keadaannya disampaikan lewat `aria-checked`. */
  label: string;
  /** Teks di sebelah sakelar, disembunyikan di HP seperti prototipe `.sw`. */
  text: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
};

/** Sakelar yang langsung berlaku. Selain warna, keadaan ditandai letak bulatan dan teksnya. */
export function Switch({ label, text, checked, disabled = false, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border bg-surface px-2 text-sm font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60 desktop:min-h-10 desktop:pr-3.5 desktop:pl-1.5 ${
        checked ? "border-brand-bright text-brand" : "border-line-strong text-ink"
      }`}
    >
      <span
        aria-hidden="true"
        className={`relative h-6 w-9.5 shrink-0 rounded-full ${checked ? "bg-brand-bright" : "bg-line-strong"}`}
      >
        <span
          className={`absolute top-0.75 size-4.5 rounded-full bg-surface shadow-sm motion-safe:transition-[left] ${
            checked ? "left-4.25" : "left-0.75"
          }`}
        />
      </span>
      <span className="max-desktop:hidden">{text}</span>
    </button>
  );
}
