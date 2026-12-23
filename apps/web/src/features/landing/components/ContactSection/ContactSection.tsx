import { ButtonLink } from "@/components/atoms/Button";
import { loginHref } from "../../content";
import type { ContactDetail, LandingLink } from "../../landing.types";
import { ContactDetails } from "./ContactDetails";

const defaults = {
  lead: "Pendaftaran member dan pengajuan konsultasi lewat website sedang disiapkan. Konsultan bergabung lewat undangan Tim Pusat.",
  action: { label: "Masuk ke dashboard", href: loginHref },
};

/**
 * Prototipe `#lp-kontak`: pita biru dua kolom (satu kolom di 820 px ke bawah); kiri ajakan dan
 * tombol, kanan daftar kontak. Tanpa data kontak yang disetujui, kiri berisi keterangan jujur
 * dan tombol masuk, dan kolom kanan kosong.
 */
export function ContactSection({
  lead = defaults.lead,
  action = defaults.action,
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
          <ButtonLink
            href={action.href}
            size="lg"
            variant="secondary"
            className="focus-visible:outline-on-brand"
          >
            {action.label}
          </ButtonLink>
        </div>
        {details && <ContactDetails details={details} />}
      </div>
    </section>
  );
}
