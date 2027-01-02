import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useToast } from "@/components/molecules/Toast";
import { useAccountNavigate, useAuthorizationKey } from "@/session/private-data";
import { ConsultationForm } from "./ConsultationForm";
import { ProfileNeeded } from "./MemberRequestsPage";
import { useMemberProfile } from "./member-profile-api";
import { availableConsultationForm, useMemberRequests } from "./member-requests-api";

const HISTORY = "/portal/pengajuan";

/** Draf dibuang saat akun atau izinnya berganti. */
export default function NewRequestPage() {
  const authorization = useAuthorizationKey();
  return (
    <>
      <PageHeader title="Ajukan konsultasi" />
      {authorization && <NewRequest key={authorization} />}
    </>
  );
}

function NewRequest() {
  const requests = useMemberRequests();
  const profile = useMemberProfile();
  const navigate = useAccountNavigate();
  const toast = useToast();
  const form = availableConsultationForm(requests.data);
  const isPending = requests.isPending || profile.isPending;

  if (form && requests.data && profile.data?.complete)
    return (
      <ConsultationForm
        key={form.version}
        form={form}
        profile={profile.data}
        programs={requests.data.programs}
        onCancel={() => navigate(HISTORY)}
        onSaved={() => {
          toast("Pengajuan berhasil dikirim.");
          navigate(HISTORY);
        }}
      />
    );
  return (
    <div className="grid min-w-0 gap-4">
      {isPending && <LoadingSkeleton label="Memuat formulir…" rows={5} />}
      {requests.isError && (
        <ErrorNotice error={requests.error} onRetry={() => requests.refetch()} />
      )}
      {profile.isError && <ErrorNotice error={profile.error} onRetry={() => profile.refetch()} />}
      {requests.data && !form && (
        <EmptyState title="Formulir pengajuan belum tersedia." description="Coba lagi nanti." />
      )}
      {form && profile.data && <ProfileNeeded />}
    </div>
  );
}
