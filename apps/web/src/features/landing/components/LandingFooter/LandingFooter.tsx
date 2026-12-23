import { ButtonLink } from "@/components/atoms/Button";
import { loginHref } from "../../content";

/**
 * Prototipe `.lfoot`: hak cipta di kiri, dua tombol mini di kanan. Kedua tombol menuju halaman
 * masuk yang sama, seperti di prototipe; halaman itu melayani semua peran.
 */
export function LandingFooter() {
  return (
    <footer className="container-landing flex flex-wrap items-center justify-between gap-3 text-[14px] leading-normal text-ink-soft">
      <span>© {new Date().getFullYear()} CORe ISEC Consulting</span>
      <span className="flex flex-wrap items-center gap-1.5">
        <ButtonLink href={loginHref} variant="ghost" size="mini">
          Masuk member
        </ButtonLink>
        <ButtonLink href={loginHref} variant="ghost" size="mini">
          Masuk konsultan
        </ButtonLink>
      </span>
    </footer>
  );
}
