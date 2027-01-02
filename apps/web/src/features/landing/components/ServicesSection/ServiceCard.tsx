import type { LandingService, ServiceAccent } from "../../landing.types";
import { cardClass } from "../../styles";
import { IconTile } from "../IconTile";

const accents: Record<ServiceAccent, { bar: string; wash: string }> = {
  brand: { bar: "bg-brand-strong", wash: "from-brand-soft" },
  accent: { bar: "bg-accent", wash: "from-accent-soft" },
  ink: { bar: "bg-brand", wash: "from-canvas" },
};

/** Satu layanan: pita warna, ikon, nama, dan keterangannya bila ada. Mendatar di HP, bertumpuk mulai layar tablet. */
export function ServiceCard({ title, summary, icon, accent }: LandingService) {
  const look = accents[accent];
  return (
    <li
      className={`relative flex items-center gap-4 overflow-hidden p-4 pt-6 transition-[translate,box-shadow] duration-200 hover:shadow-float motion-safe:hover:-translate-y-1 min-[661px]:flex-col min-[661px]:items-start min-[661px]:gap-5 min-[661px]:p-6 min-[661px]:pt-8 wide:px-5 ${cardClass}`}
    >
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-2 ${look.bar}`} />
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-2 h-1/2 bg-linear-to-b to-surface opacity-70 ${look.wash}`}
      />
      <span className="relative">
        <IconTile icon={icon} tone={accent} size="lg" />
      </span>
      <div className="relative min-w-0">
        <h3 className="text-lg leading-snug font-bold text-balance wide:text-base">{title}</h3>
        {summary && <p className="mt-1.5 text-sm text-ink-soft wrap-anywhere">{summary}</p>}
      </div>
    </li>
  );
}
