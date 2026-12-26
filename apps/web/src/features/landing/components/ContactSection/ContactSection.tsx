import { ButtonLink } from "@/components/atoms/Button";
import { landingContent } from "../../content";
import type { ContactDetail, LandingLink } from "../../landing.types";
import { ContactDetails } from "./ContactDetails";

/**
 * Prototipe `#lp-kontak`: pita biru dua kolom (satu kolom di 820 px ke bawah); kiri ajakan dan
 * tombol, kanan daftar kontak. Selama layanannya belum dibuka, hanya berisi keterangan jujur, tanpa
 * tombol dan tanpa daftar kontak.
 */
export function ContactSection({
  lead = landingContent.contact,
  action,
  details,
}: {
  lead?: string | undefined;
  action?: LandingLink | undefined;
  details?: readonly ContactDetail[] | undefined;
}) {
  return (
    <section
      id="kontak"
      aria-labelledby="kontak-title"
      className="scroll-mt-15 bg-brand py-[clamp(44px,6vw,80px)] text-on-brand desktop:scroll-mt-17"
    >
      <div className="container-landing grid items-start gap-10 min-[821px]:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div>
          <h2 id="kontak-title" className="heading-section mb-3.5">
            Siap menata bisnis Anda?
          </h2>
          <p className="my-[1em] text-[18px] leading-normal text-on-brand/75">{lead}</p>
          {action && (
            <ButtonLink
              href={action.href}
              size="lg"
              variant="secondary"
              className="focus-visible:outline-on-brand"
            >
              {action.label}
            </ButtonLink>
          )}
        </div>
        {details && <ContactDetails details={details} />}
      </div>
    </section>
  );
}
