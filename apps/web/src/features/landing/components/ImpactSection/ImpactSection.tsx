import type { LandingFigure } from "../../landing.types";

/** Prototipe `#lp-dampak`: empat angka (`.figs`, dua kolom di 860 px ke bawah) dan catatan. */
export function ImpactSection({
  figures,
  note,
}: {
  figures: readonly LandingFigure[];
  note: string;
}) {
  return (
    <section
      id="dampak"
      aria-labelledby="dampak-title"
      className="scroll-mt-15 py-[clamp(44px,6vw,80px)] desktop:scroll-mt-17"
    >
      <div className="container-landing">
        <h2 id="dampak-title" className="heading-section mb-3.5">
          Dampak
        </h2>
        <ul className="mb-4.5 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3.5 max-desktop:grid-cols-2 max-desktop:gap-2.5">
          {figures.map((figure) => (
            <li
              key={figure.label}
              className="rounded-card border border-line px-4.5 py-4 max-desktop:px-3.5 max-desktop:py-3"
            >
              <b className="block font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.01em] text-brand max-desktop:text-[22px]">
                {figure.value}
              </b>
              <span className="text-[13px] leading-normal text-ink-soft">{figure.label}</span>
            </li>
          ))}
        </ul>
        <p className="my-3 text-[12px] leading-normal text-ink-soft">{note}</p>
      </div>
    </section>
  );
}
