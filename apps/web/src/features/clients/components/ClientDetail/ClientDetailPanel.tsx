import type { ClientDetail } from "@cic/contracts";
import { StatusBadge } from "@/components/atoms/Badge";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { DescriptionItem } from "@/components/molecules/DescriptionList";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Dialog } from "@/components/organisms/Dialog";
import { useClient } from "../../api";
import { qualificationLabels, statusLabels } from "../../labels";
import { FieldGroupSection } from "../FieldGroupSection";

const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

type Props = { id: string; notice: string | null; onClose: () => void };

/** Pasang dengan `key` dari `useAuthorizationKey` dan ID. */
export function ClientDetailPanel({ id, notice, onClose }: Props) {
  const client = useClient(id);
  return (
    <Dialog title="Rincian klien" placement="side" onClose={onClose}>
      <div className="pr-12">
        {notice && (
          <p role="status" className="mb-4 rounded-control bg-brand-soft px-3 py-2 text-brand">
            {notice}
          </p>
        )}
        {client.isPending && <LoadingSkeleton label="Memuat rincian klien…" rows={8} />}
        {client.isError && <ErrorNotice error={client.error} onRetry={() => client.refetch()} />}
      </div>
      {/* Bila pemeriksaan ulang gagal, hak aksesnya tidak pasti: data lama tidak ditampilkan. */}
      {client.isSuccess && <Groups groups={client.data.groups} />}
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
