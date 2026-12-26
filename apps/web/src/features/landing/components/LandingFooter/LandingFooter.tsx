import { ButtonLink } from "@/components/atoms/Button";
import type { LandingLink } from "../../landing.types";

/** Prototipe `.lfoot`: hak cipta di kiri, tombol mini di kanan bila `links` diisi. */
export function LandingFooter({ links }: { links?: readonly LandingLink[] | undefined }) {
  return (
    <footer className="container-landing flex min-h-14 flex-wrap items-center justify-between gap-3 text-[14px] leading-normal text-ink-soft">
      <span>© {new Date().getFullYear()} CORe ISEC Consulting</span>
      {links && (
        <span className="flex flex-wrap items-center gap-1.5">
          {links.map((link) => (
            <ButtonLink key={link.label} href={link.href} variant="ghost" size="mini">
              {link.label}
            </ButtonLink>
          ))}
        </span>
      )}
    </footer>
  );
}
