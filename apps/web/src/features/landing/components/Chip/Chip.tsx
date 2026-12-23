import type { ReactNode } from "react";

/**
 * Prototipe `.chip.o` dan `.chip.b`. Teks oranye memakai `accent-ink` (V-03) karena oranye
 * prototipe di atas latar oranye muda hanya 2,7:1.
 */
const tones = {
  accent: "bg-accent-soft text-accent-ink",
  brand: "bg-brand-soft text-brand",
} as const;

export function Chip({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <span
      className={`mt-px mr-0.5 mb-px inline-block rounded-full px-2.5 py-0.5 text-xs leading-normal font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
