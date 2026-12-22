import { type ReactNode, useId } from "react";

type Props = {
  /** Judul `h2`. Tanpa judul, panel hanya menjadi kotak. */
  title?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

/** Kotak bergaris di atas latar halaman, untuk mengelompokkan isi. */
export function Panel({ title, actions, footer, children }: Props) {
  const titleId = useId();
  const Tag = title ? "section" : "div";
  return (
    <Tag
      aria-labelledby={title ? titleId : undefined}
      className="rounded-card border border-line bg-surface p-4"
    >
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 id={titleId} className="text-lg font-bold">
              {title}
            </h2>
          )}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
      {footer && <div className="mt-4 border-t border-line pt-4">{footer}</div>}
    </Tag>
  );
}
