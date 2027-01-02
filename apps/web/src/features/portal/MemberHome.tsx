import type { MemberProfileData, OwnRequests } from "@cic/contracts";
import { ClipboardList, Clock, UserRound } from "lucide-react";
import { Link } from "react-router";
import { StatusBadge } from "@/components/atoms/Badge";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { DescriptionItem, DescriptionList } from "@/components/molecules/DescriptionList";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { useAccountNavigate } from "@/session/private-data";
import { useCan, useMe } from "@/session/session";
import { NextStep } from "./components/NextStep";
import { CurrentStep, RequestList } from "./components/RequestList";
import { useMemberProfile } from "./member-profile-api";
import { availableConsultationForm, useMemberRequests } from "./member-requests-api";

const RECENT = 3;
const panelLink =
  "inline-flex min-h-11 items-center text-sm font-semibold text-brand-strong underline";

/** Satu langkah berikutnya di atas, lalu ringkasan pengajuan dan profil. */
export default function MemberHome() {
  const name = useMe().data?.name;
  const canRequest = useCan()("portal.requests", "own");
  const profile = useMemberProfile();
  const requests = useMemberRequests(canRequest);
  const isPending = profile.isPending || (canRequest && requests.isPending);
  return (
    <>
      <PageHeader
        title={name ? `Selamat datang, ${name}` : "Portal Member"}
        description="Kelola profil dan pengajuan layanan Anda di satu tempat."
      />
      <div className="grid min-w-0 gap-4 sm:gap-5">
        {isPending && <LoadingSkeleton label="Memuat beranda…" />}
        {profile.isError && <ErrorNotice error={profile.error} onRetry={() => profile.refetch()} />}
        {requests.isError && (
          <ErrorNotice error={requests.error} onRetry={() => requests.refetch()} />
        )}
        {profile.isSuccess && !isPending && (
          <MemberNextStep profile={profile.data} requests={requests.data} canRequest={canRequest} />
        )}
        <div className="grid min-w-0 gap-4 sm:gap-5 desktop:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] desktop:items-start">
          {requests.isSuccess && <RecentRequests data={requests.data} />}
          {profile.isSuccess && <ProfileSummary profile={profile.data} />}
        </div>
      </div>
    </>
  );
}

function MemberNextStep({
  profile,
  requests,
  canRequest,
}: {
  profile: MemberProfileData;
  requests: OwnRequests | undefined;
  canRequest: boolean;
}) {
  const navigate = useAccountNavigate();
  if (!profile.complete)
    return (
      <NextStep
        icon={UserRound}
        title="Lengkapi profil Anda"
        description="Isi nomor WhatsApp dan domisili supaya Anda bisa mengajukan layanan."
        action={{ label: "Lengkapi profil", onClick: () => navigate("/portal/profil") }}
      />
    );
  // Daftar yang gagal dimuat sudah punya pesannya sendiri.
  if (!canRequest || !requests) return null;
  return availableConsultationForm(requests) ? (
    <NextStep
      icon={ClipboardList}
      title="Ajukan konsultasi"
      description="Pilih layanan dan ceritakan kebutuhan usaha Anda."
      action={{ label: "Ajukan konsultasi", onClick: () => navigate("/portal/pengajuan/baru") }}
    />
  ) : (
    <NextStep
      icon={Clock}
      title="Pengajuan belum dibuka"
      description="Profil Anda sudah lengkap. Pengajuan konsultasi bisa dibuat di sini setelah dibuka."
    />
  );
}

function RecentRequests({ data }: { data: OwnRequests }) {
  return (
    <Panel title="Pengajuan Anda">
      <CurrentStep step={data.step} />
      {data.requests.length === 0 ? (
        <p className="text-sm text-ink-soft">Belum ada pengajuan.</p>
      ) : (
        <>
          <RequestList requests={data.requests.slice(0, RECENT)} />
          <Link to="/portal/pengajuan" className={`mt-2 ${panelLink}`}>
            Lihat semua pengajuan
          </Link>
        </>
      )}
    </Panel>
  );
}

function ProfileSummary({ profile }: { profile: MemberProfileData }) {
  return (
    <Panel title="Profil Anda">
      <DescriptionList>
        <DescriptionItem label="Status">
          <StatusBadge tone={profile.complete ? "success" : "attention"}>
            {profile.complete ? "Lengkap" : "Belum lengkap"}
          </StatusBadge>
        </DescriptionItem>
        <DescriptionItem label="Email">{profile.email}</DescriptionItem>
        <DescriptionItem label="WhatsApp">{profile.phoneE164}</DescriptionItem>
        <DescriptionItem label="Nama usaha">{profile.businessName}</DescriptionItem>
      </DescriptionList>
      {profile.complete && (
        <Link to="/portal/profil" className={`mt-2 ${panelLink}`}>
          Ubah profil
        </Link>
      )}
    </Panel>
  );
}
