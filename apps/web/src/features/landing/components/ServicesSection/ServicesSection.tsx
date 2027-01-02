import type { ReactNode } from "react";
import type { LandingHeading, LandingService } from "../../landing.types";
import { sectionClass } from "../../styles";
import { SectionHeading } from "../SectionHeading";
import { ServiceCard } from "./ServiceCard";

type Props = LandingHeading & {
  items: readonly LandingService[];
  /** Keterangan pengganti selama daftarnya kosong. */
  children?: ReactNode;
};

export function ServicesSection({ items, children, ...heading }: Props) {
  return (
    <section id="layanan" aria-labelledby="layanan-title" className={sectionClass}>
      <div className="container-landing">
        <SectionHeading id="layanan-title" {...heading} />
        {items.length > 0 ? (
          <ul
            aria-label="Layanan"
            className="mt-10 grid gap-3 min-[661px]:grid-cols-2 min-[661px]:auto-rows-fr min-[661px]:gap-5 wide:grid-cols-4"
          >
            {items.map((service) => (
              <ServiceCard key={service.title} {...service} />
            ))}
          </ul>
        ) : (
          <div className="mt-10 grid min-h-40 place-content-center justify-items-center gap-3 text-center text-ink-soft">
            {children}
          </div>
        )}
      </div>
    </section>
  );
}
