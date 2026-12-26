import type { ClientDetail } from "@cic/contracts";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/atoms/Badge";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { DescriptionItem } from "@/components/molecules/DescriptionList";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Dialog } from "@/components/organisms/Dialog";
import { isAccessError } from "@/session/private-data";
import { useCan } from "@/session/session";
import { useClient } from "../../api";
import { qualificationLabels, statusLabels } from "../../labels";
import { ClientForm } from "../ClientForm";
import { ClientStagesSection, EMPTY_DRAFT, type StageDraft } from "../ClientStages";
import { FieldGroupSection } from "../FieldGroupSection";
import { EMPTY_FOLLOW_UP_DRAFT, type FollowUpDraft, FollowUpsSection } from "../FollowUps";
import { ClientActions } from "./ClientActions";

const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

type Props = { id: string; notice: string | null; onClose: () => void };

/**
 * Pasang dengan `key` dari `useAuthorizationKey` dan ID: formulir ubah dan konfirmasi hidup di sini,
 * jadi ikut dibuang saat pengguna, izin, atau kliennya berganti.
 */
export function ClientDetailPanel({ id, notice, onClose }: Props) {
  const client = useClient(id);
  const can = useCan();
  const canEdit = can("clients.manage", "all");
  const [editing, setEditing] = useState<ClientDetail | null>(null);
  /** Bagian dari `key` formulir: memuat ulang selalu membuat formulir baru, juga bila versinya sama. */
  const [reloads, setReloads] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [stageDraft, setStageDraft] = useState<StageDraft>(EMPTY_DRAFT);
  const [followUpDraft, setFollowUpDraft] = useState<FollowUpDraft>(EMPTY_FOLLOW_UP_DRAFT);
  // Gangguan sementara tidak membuang isian; penolakan akses membuangnya.
  const denied = isAccessError(client.error);
  useEffect(() => {
    if (!denied) return;
    setEditing(null);
    setStageDraft(EMPTY_DRAFT);
    setFollowUpDraft(EMPTY_FOLLOW_UP_DRAFT);
  }, [denied]);

  /** Hasil arsip, pulihkan, atau ubah menggantikan pesan perpindahan sebelumnya. */
  const announce = (text: string | null) => {
    setMessage(text);
    setStageDraft((current) => ({ ...current, message: null, problem: null }));
  };

  /** False bila gagal: formulirnya tetap terbuka, supaya isiannya tidak hilang. */
  async function reload(): Promise<boolean> {
    const { data, isSuccess } = await client.refetch();
    if (!isSuccess) return false;
    // Formulir yang ditutup selagi memuat tidak dibuka lagi.
    setEditing((open) => (open && !data.groups.origin?.archivedAt ? data : null));
    setReloads((count) => count + 1);
    return true;
  }
  return (
    <Dialog title="Rincian klien" placement="side" onClose={onClose}>
      <div className="pr-12">
        {(message ?? notice) && (
          <p role="status" className="mb-4 rounded-control bg-brand-soft px-3 py-2 text-brand">
            {message ?? notice}
          </p>
        )}
        {client.isPending && <LoadingSkeleton label="Memuat rincian klien…" rows={8} />}
        {client.isError && <ErrorNotice error={client.error} onRetry={() => client.refetch()} />}
      </div>
      {/* Bila pemeriksaan ulang gagal, hak aksesnya tidak pasti: data lama tidak ditampilkan. */}
      {client.isSuccess && (
        <>
          <Groups groups={client.data.groups} />
          <ClientActions
            client={client.data}
            onEdit={canEdit ? () => setEditing(client.data) : null}
            canArchive={can("clients.archive", "all")}
            onMessage={announce}
          />
          {can("clients.notes.read", "all") && (
            <FollowUpsSection
              clientId={id}
              draft={followUpDraft}
              onDraft={(change) => setFollowUpDraft((current) => ({ ...current, ...change }))}
            />
          )}
          <ClientStagesSection
            clientId={id}
            draft={stageDraft}
            onDraft={(change) => {
              // Pesan lama di atas panel tidak berlaku lagi begitu ada perpindahan baru.
              if ("message" in change) setMessage(null);
              setStageDraft((current) => ({ ...current, ...change }));
            }}
          />
        </>
      )}
      {editing && !denied && (
        <ClientForm
          key={`${editing.version} ${reloads}`}
          editing={editing}
          onClose={() => setEditing(null)}
          onReload={reload}
          onSaved={() => {
            setEditing(null);
            announce("Perubahan disimpan.");
          }}
        />
      )}
    </Dialog>
  );
}

/** Kelompok yang tidak dikirim server tidak ditampilkan sama sekali, juga tidak sebagai kosong. */
function Groups({ groups }: Pick<ClientDetail, "groups">) {
  const { summary, identity, business, staffing, operations, financial, performance } = groups;
  const { system, notes, origin } = groups;
  return (
    <>
      <div className="mb-4.5 pr-12">
        <h3 className="text-lg font-bold break-words">{summary?.businessName}</h3>
        {origin && (
          <>
            <p className="text-small text-ink-soft">{origin.code}</p>
            <p className="mt-2 flex flex-wrap gap-1">
              <StatusBadge tone={statusLabels[origin.status].tone}>
                {statusLabels[origin.status].label}
              </StatusBadge>
              <StatusBadge tone="neutral">{origin.stage.label}</StatusBadge>
              {origin.archivedAt && <StatusBadge tone="attention">Terarsip</StatusBadge>}
            </p>
          </>
        )}
      </div>
      {identity && (
        <FieldGroupSection title="Pemilik">
          <DescriptionItem label="Nama">{identity.ownerName}</DescriptionItem>
          <DescriptionItem label="WA">{identity.ownerPhoneE164}</DescriptionItem>
          <DescriptionItem label="Jabatan">{identity.ownerPosition}</DescriptionItem>
        </FieldGroupSection>
      )}
      {business && (
        <FieldGroupSection title="Profil usaha">
          <DescriptionItem label="Bidang usaha">{summary?.sector?.label}</DescriptionItem>
          <DescriptionItem label="Kepemilikan">{business.ownership?.label}</DescriptionItem>
          <DescriptionItem label="Bentuk usaha">{business.legalForm?.label}</DescriptionItem>
          <DescriptionItem label="Masa usaha">{business.businessAge?.label}</DescriptionItem>
          <DescriptionItem label="Lokasi">{business.city?.label}</DescriptionItem>
          <DescriptionItem label="Jumlah karyawan">{business.employeeCount}</DescriptionItem>
          <DescriptionItem label="Jumlah cabang">{business.branchCount}</DescriptionItem>
        </FieldGroupSection>
      )}
      {staffing && (
        <FieldGroupSection title="SDM">
          <DescriptionItem label="Skema imbalan">{staffing.payScheme?.label}</DescriptionItem>
          <DescriptionItem label="Tugas jelas sejak awal">
            {staffing.dutyClarity?.label}
          </DescriptionItem>
        </FieldGroupSection>
      )}
      {operations && (
        <FieldGroupSection title="Operasional">
          <DescriptionItem label="Pengelola harian">
            {operations.dailyManager?.label}
          </DescriptionItem>
        </FieldGroupSection>
      )}
      {financial && (
        <FieldGroupSection title="Keuangan">
          <DescriptionItem label="Omzet per bulan">{financial.revenueRange?.label}</DescriptionItem>
          <DescriptionItem label="Sumber modal">{financial.capitalSource?.label}</DescriptionItem>
        </FieldGroupSection>
      )}
      {performance && (
        <FieldGroupSection title="Kinerja">
          <DescriptionItem label="Fase usaha">{performance.operatingPhase?.label}</DescriptionItem>
          <DescriptionItem label="Model bisnis">
            {performance.businessModel && (
              <span className="whitespace-pre-line">{performance.businessModel}</span>
            )}
          </DescriptionItem>
        </FieldGroupSection>
      )}
      <FieldGroupSection title="Data sistem">
        {system && (
          <>
            <DescriptionItem label="Kelayakan">
              {qualificationLabels[system.qualification]}
            </DescriptionItem>
            <DescriptionItem label="Sumber">{system.intakeSource?.label}</DescriptionItem>
            <DescriptionItem label="PIC">{system.pic?.label}</DescriptionItem>
          </>
        )}
        {notes?.lostReason && (
          <DescriptionItem label="Alasan tidak lanjut">
            <span className="whitespace-pre-line">{notes.lostReason}</span>
          </DescriptionItem>
        )}
        {origin && (
          <DescriptionItem label="Ditambahkan">
            {`${day.format(new Date(origin.createdAt))} oleh ${origin.createdBy}`}
          </DescriptionItem>
        )}
      </FieldGroupSection>
    </>
  );
}
