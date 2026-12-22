import type { ReactNode } from "react";

type Props = { title: string; description?: string; actions?: ReactNode };

/** Satu `h1` per halaman. `actions` untuk tombol di kanan judul, misalnya Tambah. */
export function PageHeader({ title, description, actions }: Props) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="heading-page">{title}</h1>
        {description && <p className="mt-2 max-w-prose text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}
