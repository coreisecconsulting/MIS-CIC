import type { ConsultantDetail, OwnConsultant, PrivateConsultant } from "@cic/contracts";
import { type ReactNode, useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge, type StatusTone } from "@/components/atoms/Badge";
import { Button, ButtonLink } from "@/components/atoms/Button";
import { DescriptionItem, DescriptionList } from "@/components/molecules/DescriptionList";

const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });

type AnyConsultant = ConsultantDetail | OwnConsultant;

/** Server hanya mengirim kolom ini kepada yang berhak; tanpa kolomnya, barisnya tidak ditampilkan. */
const hasContact = (consultant: AnyConsultant): consultant is OwnConsultant | PrivateConsultant =>
  "email" in consultant;
const hasInternal = (consultant: AnyConsultant): consultant is PrivateConsultant =>
  "internalNotes" in consultant;

type Props = {
  consultant: AnyConsultant;
  /** Oranye menandai profil sendiri, seperti prototipe. */
  tone?: "brand" | "accent";
  /** Tindakan di bawah kartu. */
  children?: ReactNode;
};

/** Kartu profil (prototipe `kCard`), dipakai panel rincian dan halaman Profil Saya. */
export function ConsultantCard({ consultant, tone = "brand", children }: Props) {
  const contact = hasContact(consultant) ? consultant : null;
  const internal = hasInternal(consultant) ? consultant : null;
  return (
    <>
      <div className="mb-4.5 flex items-center gap-3 pr-12">
        <Avatar name={consultant.name} size="xl" tone={tone} decorative />
        <div className="min-w-0">
          <h3 className="text-lg font-bold break-words">{consultant.name}</h3>
          <p className="text-small text-ink-soft">
            {consultant.code} · {consultant.cohortLabel}
          </p>
        </div>
      </div>
      {contact && <ContactActions contact={contact} />}
      <DescriptionList>
        <DescriptionItem label="Panggilan">{consultant.nickname}</DescriptionItem>
        <DescriptionItem label="Jenis kelamin">
          {consultant.gender === "male" ? "Laki-laki" : "Perempuan"}
        </DescriptionItem>
        {contact && (
          <>
            <DescriptionItem label="WA">{contact.phoneE164}</DescriptionItem>
            <DescriptionItem label="Email">{contact.email}</DescriptionItem>
          </>
        )}
        <DescriptionItem label="Domisili">
          {consultant.cityName}, {consultant.provinceName}
        </DescriptionItem>
        <DescriptionItem label="Asal kelas">{consultant.classOriginLabel}</DescriptionItem>
        <DescriptionItem label="Expertise">
          <Chips labels={consultant.expertise} tone="info" />
        </DescriptionItem>
        <DescriptionItem label="Bidang keahlian">
          <Chips labels={consultant.businessSectors} tone="neutral" />
        </DescriptionItem>
        <DescriptionItem label="Wilayah tugas">
          <Chips labels={consultant.serviceProvinces} tone="neutral" />
        </DescriptionItem>
        <DescriptionItem label="Aktivitas">{consultant.currentActivity}</DescriptionItem>
        <DescriptionItem label="Bergabung">
          {day.format(new Date(consultant.joinedOn))}
        </DescriptionItem>
        <DescriptionItem label="Ketersediaan">
          <Chips
            labels={[
              consultant.isAvailable ? "Bersedia" : "Tidak bersedia",
              ...(consultant.archivedAt ? ["Terarsip"] : []),
            ]}
            tone={consultant.isAvailable && !consultant.archivedAt ? "success" : "attention"}
          />
        </DescriptionItem>
        {contact && !internal && (
          <DescriptionItem label="Link rapat pribadi">
            <MeetingLink url={contact.personalMeetingUrl} />
          </DescriptionItem>
        )}
      </DescriptionList>
      {internal && (
        <section aria-label="Data internal" className="mt-5">
          <h4 className="mb-2.5 font-display font-bold text-brand">Data internal</h4>
          <DescriptionList>
            <DescriptionItem label="Link rapat pribadi">
              <MeetingLink url={internal.personalMeetingUrl} />
            </DescriptionItem>
            <DescriptionItem label="Landing page">
              {internal.isHiddenOnLanding ? "Disembunyikan" : "Tidak disembunyikan"}
            </DescriptionItem>
            <DescriptionItem label="Catatan internal">
              {internal.internalNotes && (
                <span className="whitespace-pre-line">{internal.internalNotes}</span>
              )}
            </DescriptionItem>
          </DescriptionList>
        </section>
      )}
      {children}
    </>
  );
}

function MeetingLink({ url }: { url: string | null }) {
  if (!url) return "–";
  return (
    <a href={url} target="_blank" rel="noreferrer" className="link break-all">
      {url}
    </a>
  );
}

function ContactActions({ contact }: { contact: OwnConsultant }) {
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  // Toast berada di belakang panel, jadi hasilnya ditampilkan di sebelah tombolnya.
  const copyEmail = () =>
    navigator.clipboard.writeText(contact.email).then(
      () => setCopy("done"),
      () => setCopy("failed"),
    );
  return (
    <div className="mb-4.5 flex flex-wrap items-center gap-2.5">
      {contact.phoneE164 && (
        <ButtonLink
          href={`https://wa.me/${contact.phoneE164.slice(1)}`}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp
        </ButtonLink>
      )}
      <Button variant="secondary" onClick={copyEmail}>
        Salin email
      </Button>
      <span role="status" className="text-sm text-ink-soft">
        {copy === "done" && "Email disalin."}
        {copy === "failed" && "Gagal menyalin. Pilih teks emailnya."}
      </span>
    </div>
  );
}

function Chips({ labels, tone }: { labels: string[]; tone: StatusTone }) {
  if (labels.length === 0) return "–";
  return (
    <span className="flex flex-wrap gap-1">
      {labels.map((label) => (
        <StatusBadge key={label} tone={tone}>
          {label}
        </StatusBadge>
      ))}
    </span>
  );
}
