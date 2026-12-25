import type { ReactNode } from "react";

/** Pasangan label dan nilai di panel rincian. Isinya `DescriptionItem`. */
export function DescriptionList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,40%)_minmax(0,1fr)] gap-x-3.5 gap-y-2">
      {children}
    </dl>
  );
}

/** Nilai kosong tampil sebagai tanda pisah. Angka nol bukan nilai kosong. */
export function DescriptionItem({ label, children }: { label: string; children: ReactNode }) {
  const isEmpty =
    children === null || children === undefined || children === "" || children === false;
  return (
    <>
      <dt className="text-small text-ink-soft">{label}</dt>
      <dd className="min-w-0 break-words">{isEmpty ? "–" : children}</dd>
    </>
  );
}
