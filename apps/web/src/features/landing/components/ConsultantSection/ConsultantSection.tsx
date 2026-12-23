import { useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import type { ConsultantDirectory } from "../../landing.types";
import { Chip } from "../Chip";
import { ConsultantMap } from "./ConsultantMap";

const box = "rounded-card border border-line bg-surface p-4.5 max-desktop:p-4";

/**
 * Prototipe `#lp-konsultan`: peta dan daerah terbanyak (`.g2`, satu kolom di 960 px ke bawah),
 * filter expertise, dan delapan kartu konsultan pertama (`.kgrid`).
 */
export function ConsultantSection({ directory }: { directory: ConsultantDirectory }) {
  const [expertise, setExpertise] = useState("");
  const shown = directory.people
    .filter((person) => !expertise || person.expertise.includes(expertise))
    .slice(0, 8);

  return (
    <section
      id="konsultan"
      aria-labelledby="konsultan-title"
      className="scroll-mt-15 bg-canvas py-[clamp(44px,6vw,80px)] desktop:scroll-mt-17"
    >
      <div className="container-landing">
        <h2 id="konsultan-title" className="heading-section mb-3.5">
          Konsultan di seluruh Indonesia
        </h2>
        <div className="mb-4 grid grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] gap-4 max-[961px]:grid-cols-1 max-desktop:gap-3">
          <div className={box}>
            <ConsultantMap map={directory.map} counts={directory.provinceCounts} />
          </div>
          <div className={box}>
            <h3 className="mb-3 text-[18px] leading-normal font-bold">Daerah terbanyak</h3>
            {directory.topRegions.map((region) => (
              <div
                key={region.name}
                className="my-3 grid grid-cols-[minmax(0,1fr)_40px] items-center gap-x-2.5 gap-y-1"
              >
                <b className="text-[13px] leading-normal font-semibold">{region.name}</b>
                <span className="text-right text-[13px] leading-normal text-ink-soft">
                  {region.count}
                </span>
                <i
                  className="col-span-full block h-1.5 rounded-full bg-[linear-gradient(90deg,var(--color-brand),var(--color-brand-bright))]"
                  style={{
                    width: `${(region.count / (directory.topRegions[0]?.count || 1)) * 100}%`,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 mb-4 flex flex-wrap items-center gap-2.5">
          {["", ...directory.expertise].map((name) => (
            <Button
              key={name || "semua"}
              size="mini"
              variant={expertise === name ? "primary" : "secondary"}
              aria-pressed={expertise === name}
              onClick={() => setExpertise(name)}
            >
              {name || "Semua"}
            </Button>
          ))}
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3.5">
          {shown.map((person) => (
            <li
              key={person.name}
              className="rounded-2xl border border-line bg-surface p-4.5 text-center"
            >
              <span className="mx-auto mb-2.5 block w-fit">
                <Avatar name={person.name} size="xl" decorative />
              </span>
              {/* Prototipe meminta tebal 700, tetapi hanya memuat Inter sampai 600 (V-09). */}
              <b className="font-semibold">{person.name}</b>
              <div className="text-[13px] leading-normal text-ink-soft">{person.place}</div>
              <div className="mt-2">
                {person.expertise.map((item) => (
                  <Chip key={item} tone="brand">
                    {item}
                  </Chip>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="my-3 text-[12px] leading-normal text-ink-soft">{directory.note}</p>
      </div>
    </section>
  );
}
