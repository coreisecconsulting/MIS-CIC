import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/atoms/Button";

type Props = {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Tanpa tindakan bila Member memang belum bisa berbuat apa-apa. */
  action?: { label: string; onClick: () => void };
};

/** Satu langkah berikutnya bagi Member. Beranda hanya menampilkan satu, supaya arahnya jelas. */
export function NextStep({ icon: Icon, title, description, action }: Props) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="grid min-w-0 gap-4 rounded-panel bg-brand-strong p-5 text-on-brand shadow-panel sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:p-6"
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
        <div className="grid min-w-0 gap-1">
          <h2 id={titleId} className="font-display text-lg font-bold sm:text-xl">
            {title}
          </h2>
          <p className="max-w-prose text-sm leading-relaxed text-on-brand/85">{description}</p>
        </div>
      </div>
      {action && (
        <Button variant="secondary" className="w-full sm:w-auto" onClick={action.onClick}>
          {action.label} <ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      )}
    </section>
  );
}
