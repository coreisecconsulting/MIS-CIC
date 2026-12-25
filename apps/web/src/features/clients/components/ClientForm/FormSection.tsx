import { type ReactNode, useEffect, useState } from "react";

type Props = {
  title: string;
  hint: string;
  /** Ada isian yang ditandai di dalamnya, jadi bagiannya dibuka. */
  hasError: boolean;
  /** Saat mengubah, isinya langsung terlihat. */
  startsOpen: boolean;
  children: ReactNode;
};

/** Bagian isian yang boleh dilengkapi nanti. Tertutup dari awal supaya tiga isian wajib menonjol. */
export function FormSection({ title, hint, hasError, startsOpen, children }: Props) {
  const [open, setOpen] = useState(startsOpen);
  useEffect(() => {
    if (hasError) setOpen(true);
  }, [hasError]);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="rounded-card border border-line px-4"
    >
      <summary className="min-h-11 cursor-pointer py-2.5 font-medium">
        {title}
        <span className="block text-sm font-normal text-ink-soft">{hint}</span>
      </summary>
      <div className="grid gap-3 pt-1 pb-4">{children}</div>
    </details>
  );
}
