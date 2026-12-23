import type { ConsultantDetail, PrivateConsultant } from "@cic/contracts";
import { type ReactNode, useEffect, useState } from "react";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge, type StatusTone } from "@/components/atoms/Badge";
import { Button, ButtonLink } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Dialog } from "@/components/organisms/Dialog";
import { isAccessError, useConsultant } from "../../api";
import { ConsultantForm } from "../ConsultantForm";
import { ConsultantActions } from "./ConsultantActions";

type Props = {
  id: string;
  notice: string | null;
  /** Tindakan pengelola. API memeriksa hal yang sama. */
  canManage: boolean;
  onClose: () => void;
};

const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });

/** Server hanya mengirim kolom ini kepada yang berhak; tanpa kolomnya, barisnya tidak ditampilkan. */
const hasPrivate = (consultant: ConsultantDetail): consultant is PrivateConsultant =>
  "email" in consultant;

/**
 * Pasang dengan `key` dari `useAuthorizationKey` dan ID: formulir ubah dan konfirmasi hidup di sini,
 * jadi ikut dibuang saat pengguna atau izinnya berganti.
 */
export function ConsultantDetailPanel({ id, notice, canManage, onClose }: Props) {
  const consultant = useConsultant(id);
  const [editing, setEditing] = useState<PrivateConsultant | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Gangguan sementara tidak membuang isian; penolakan akses membuangnya.
  const denied = isAccessError(consultant.error);
  useEffect(() => {
    if (denied) setEditing(null);
  }, [denied]);

  async function reload() {
    const { data, isSuccess } = await consultant.refetch();
    setEditing(isSuccess && hasPrivate(data) && !data.archivedAt ? data : null);
  }

  return (
    <Dialog title="Rincian konsultan" placement="side" onClose={onClose}>
      <div className="pr-12">
        {notice && !message && (
          <p role="status" className="mb-4 rounded-control bg-brand-soft px-3 py-2 text-brand">
            {notice}
          </p>
        )}
        {consultant.isPending && <LoadingSkeleton label="Memuat rincian konsultan…" rows={8} />}
        {consultant.isError && (
          <ErrorNotice error={consultant.error} onRetry={() => consultant.refetch()} />
        )}
      </div>
      {/* Bila pemeriksaan ulang gagal, hak aksesnya tidak pasti: data lama tidak ditampilkan. */}
      {consultant.isSuccess && (
        <Card consultant={consultant.data}>
          {canManage && (
            <ConsultantActions
              consultant={consultant.data}
              onEdit={
                hasPrivate(consultant.data)
                  ? () => setEditing(consultant.data as PrivateConsultant)
                  : null
              }
              message={message}
              onMessage={setMessage}
            />
          )}
        </Card>
      )}
      {editing && !denied && (
        <ConsultantForm
          key={editing.version}
          editing={editing}
          onClose={() => setEditing(null)}
          onReload={reload}
          onSaved={() => {
            setEditing(null);
            setMessage("Perubahan disimpan.");
          }}
        />
      )}
    </Dialog>
  );
}

function Card({ consultant, children }: { consultant: ConsultantDetail; children: ReactNode }) {
  const contact = hasPrivate(consultant) ? consultant : null;
  return (
    <>
      <div className="mb-4.5 flex items-center gap-3 pr-12">
        <Avatar name={consultant.name} size="xl" decorative />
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
      </dl>
      {contact && (
        <section aria-label="Data internal" className="mt-5">
          <h4 className="mb-2.5 font-display font-bold text-brand">Data internal</h4>
          <dl className="grid grid-cols-[minmax(110px,40%)_minmax(0,1fr)] gap-x-3.5 gap-y-2">
            <Row label="Link rapat pribadi">
              {contact.personalMeetingUrl && (
                <a
                  href={contact.personalMeetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link break-all"
                >
                  {contact.personalMeetingUrl}
                </a>
              )}
            </Row>
            <Row label="Landing page">
              {contact.isHiddenOnLanding ? "Disembunyikan" : "Tidak disembunyikan"}
            </Row>
            <Row label="Catatan internal">
              {contact.internalNotes && (
                <span className="whitespace-pre-line">{contact.internalNotes}</span>
              )}
            </Row>
          </dl>
        </section>
      )}
      {children}
    </>
  );
}

function ContactActions({ contact }: { contact: PrivateConsultant }) {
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
