import { logoMark } from "@/components/atoms/Brand";
import { ButtonLink } from "@/components/atoms/Button";
import { landingContent } from "../../content";
import type { LandingFigure, LandingLink } from "../../landing.types";
import { Chip } from "../Chip";
import { StatCard } from "./StatCard";

const { hero } = landingContent;

/**
 * Prototipe `.hero`: dua kolom 1,1 : 0,9 (satu kolom di 820 px ke bawah, seperti prototipe) dengan
 * lingkaran gradien berisi logo selebar 52%. Dua kartu angka hanya tampil bila datanya ada. Selama
 * pengajuan konsultasi belum dibuka, hanya ada satu tombol.
 */
export function HeroSection({
  primary = { label: "Kenali layanan kami", href: "#profil" },
  secondary,
  stats,
}: {
  primary?: LandingLink | undefined;
  secondary?: LandingLink | undefined;
  stats?: readonly [LandingFigure, LandingFigure] | undefined;
}) {
  return (
    <section
      aria-labelledby="hero-title"
      className="bg-[radial-gradient(60%_80%_at_85%_30%,color-mix(in_srgb,var(--color-brand-bright)_14%,transparent),transparent),radial-gradient(40%_60%_at_95%_90%,color-mix(in_srgb,var(--color-accent)_14%,transparent),transparent)] py-[clamp(40px,7vw,96px)]"
    >
      <div className="container-landing grid items-center gap-10 min-[821px]:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div>
          <Chip tone="accent">{hero.label}</Chip>
          <h1 id="hero-title" className="heading-hero my-4 text-ink">
            {hero.title}
          </h1>
          <p className="mb-6.5 max-w-[34em] text-[18px] leading-normal text-ink-soft">
            {hero.lead}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <ButtonLink href={primary.href} size="lg">
              {primary.label}
            </ButtonLink>
            {secondary && (
              <ButtonLink href={secondary.href} size="lg" variant="secondary">
                {secondary.label}
              </ButtonLink>
            )}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="relative mx-auto grid aspect-square w-full max-w-110 place-items-center"
        >
          <div className="absolute inset-[6%] rounded-full bg-[linear-gradient(140deg,var(--color-brand-soft),var(--color-accent-soft))]" />
          <img
            src={logoMark.large}
            alt=""
            width={512}
            height={512}
            decoding="async"
            className="relative h-auto w-[52%]"
          />
          {stats && (
            <>
              <StatCard figure={stats[0]} placement="start" />
              <StatCard figure={stats[1]} placement="end" />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
