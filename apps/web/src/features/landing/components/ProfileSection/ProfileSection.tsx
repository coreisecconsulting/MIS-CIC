import { landingContent } from "../../content";

const { about, steps, services } = landingContent;

/** Prototipe `#lp-profil`: tentang, alur lima langkah (`.sth`), dan tiga kartu layanan (`.box`). */
export function ProfileSection({ note }: { note?: string | undefined }) {
  return (
    <section
      id="profil"
      aria-labelledby="profil-title"
      className="scroll-mt-15 bg-canvas py-[clamp(44px,6vw,80px)] desktop:scroll-mt-17"
    >
      <div className="container-landing">
        <div className="grid items-start gap-10 min-[821px]:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div>
            <h2 id="profil-title" className="heading-section mb-3.5">
              Tentang CORe ISEC
            </h2>
            <p className="max-w-[34em] text-[18px] leading-normal text-ink-soft">{about}</p>
          </div>
          <div>
            <ol
              aria-label="Alur layanan"
              className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3"
            >
              {steps.map((step, index) => (
                <li key={step} className="rounded-card bg-surface p-4">
                  <span
                    aria-hidden="true"
                    className="mb-2.5 grid size-7.5 place-items-center rounded-full bg-brand font-display text-[13px] leading-normal font-bold text-on-brand"
                  >
                    {index + 1}
                  </span>
                  {/* Prototipe meminta 700, tetapi hanya memuat Inter 400–600 (V-09), jadi yang tampil 600. */}
                  <span className="text-[13px] leading-normal font-semibold">{step}</span>
                </li>
              ))}
            </ol>
            {note && <p className="mt-3 text-[13px] leading-normal text-ink-soft">{note}</p>}
          </div>
        </div>
        <ul aria-label="Layanan" className="grid-cards mt-7 max-desktop:gap-3">
          {services.map((service) => (
            <li
              key={service.title}
              className="rounded-card border border-line bg-surface p-4.5 max-desktop:p-4"
            >
              <h3 className="mb-3 text-[18px] leading-normal font-bold">{service.title}</h3>
              <p className="text-ink-soft">{service.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
