import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  title: string;
  description?: string;
  /** Ikon hiasan; pesannya tetap ada di judul. */
  icon?: LucideIcon;
  action?: ReactNode;
};

/** Daftar kosong atau pencarian tanpa hasil. */
export function EmptyState({ title, description, icon: Icon, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-line bg-surface p-8 text-center">
      {Icon && <Icon aria-hidden="true" className="size-8 text-ink-soft" />}
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-prose text-sm text-ink-soft">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
