import type { ConsultantDetail, OwnConsultant, PrivateConsultant } from "@cic/contracts";
import { type ReactNode, useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge, type StatusTone } from "@/components/atoms/Badge";
import { Button, ButtonLink } from "@/components/atoms/Button";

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
      <dl className="grid grid-cols-[minmax(110px,40%)_minmax(0,1fr)] gap-x-3.5 gap-y-2">
        <Row label="Panggilan">{consultant.nickname}</Row>
        <Row label="Jenis kelamin">{consultant.gender === "male" ? "Laki-laki" : "Perempuan"}</Row>
        {contact && (
          <>
            <Row label="WA">{contact.phoneE164}</Row>
            <Row label="Email">{contact.email}</Row>
          </>
        )}
        <Row label="Domisili">
          {consultant.cityName}, {consultant.provinceName}
        </Row>
        <Row label="Asal kelas">{consultant.classOriginLabel}</Row>
        <Row label="Expertise">
          <Chips labels={consultant.expertise} tone="info" />
        </Row>
        <Row label="Bidang keahlian">
          <Chips labels={consultant.businessSectors} tone="neutral" />
        </Row>
        <Row label="Wilayah tugas">
          <Chips labels={consultant.serviceProvinces} tone="neutral" />
        </Row>
        <Row label="Aktivitas">{consultant.currentActivity}</Row>
        <Row label="Bergabung">{day.format(new Date(consultant.joinedOn))}</Row>
        <Row label="Ketersediaan">
          <Chips
            labels={[
              consultant.isAvailable ? "Bersedia" : "Tidak bersedia",
              ...(consultant.archivedAt ? ["Terarsip"] : []),
            ]}
            tone={consultant.isAvailable && !consultant.archivedAt ? "success" : "attention"}
          />
        </Row>
        {contact && !internal && (
          <Row label="Link rapat pribadi">
            <MeetingLink url={contact.personalMeetingUrl} />
          </Row>
        )}
      </dl>
      {internal && (
        <section aria-label="Data internal" className="mt-5">
          <h4 className="mb-2.5 font-display font-bold text-brand">Data internal</h4>
          <dl className="grid grid-cols-[minmax(110px,40%)_minmax(0,1fr)] gap-x-3.5 gap-y-2">
            <Row label="Link rapat pribadi">
              <MeetingLink url={internal.personalMeetingUrl} />
            </Row>
            <Row label="Landing page">
              {internal.isHiddenOnLanding ? "Disembunyikan" : "Tidak disembunyikan"}
            </Row>
            <Row label="Catatan internal">
              {internal.internalNotes && (
                <span className="whitespace-pre-line">{internal.internalNotes}</span>
              )}
            </Row>
          </dl>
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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-small text-ink-soft">{label}</dt>
      <dd className="min-w-0 break-words">{children || "–"}</dd>
    </>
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
