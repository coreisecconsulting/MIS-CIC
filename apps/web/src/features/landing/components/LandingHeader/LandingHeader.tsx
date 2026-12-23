import { Brand } from "@/components/atoms/Brand";
import { ButtonLink } from "@/components/atoms/Button";
import { landingSections, loginHref } from "../../content";
import type { LandingLink, LandingSection } from "../../landing.types";

/**
 * Prototipe `.lnav`: menempel di atas, latar putih 88% dengan blur 10 px, tinggi 68 px
 * (60 px dan hanya logo di 860 px ke bawah). Link bagian dan kata "member" disembunyikan di
 * 820 px ke bawah seperti prototipe (`.hide-s`); untuk pembaca layar tombolnya tetap
 * "Gabung member".
 */
export function LandingHeader({
  sections = landingSections,
  register,
}: {
  sections?: readonly LandingSection[] | undefined;
  register?: LandingLink | undefined;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface/88 backdrop-blur-[10px]">
      <div className="container-landing flex min-h-15 flex-nowrap items-center justify-between gap-2 desktop:min-h-17 desktop:flex-wrap desktop:gap-3">
        <a
          href="#top"
          aria-label="CORe ISEC Consulting, ke atas halaman"
          className="flex min-h-11 items-center"
        >
          <Brand size="sm" />
        </a>
        <nav aria-label="Menu halaman depan" className="flex flex-wrap items-center gap-1.5">
          {sections.map((section) => (
            <ButtonLink
              key={section.id}
              href={`#${section.id}`}
              variant="ghost"
              size="base"
              className="max-[821px]:hidden"
            >
              {section.label}
            </ButtonLink>
          ))}
          <ButtonLink href={loginHref} variant="secondary" size="base">
            Masuk
          </ButtonLink>
          {register && (
            <ButtonLink href={register.href} size="base">
              Gabung <span className="max-[821px]:sr-only">member</span>
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
