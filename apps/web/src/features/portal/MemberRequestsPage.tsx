import { ClipboardList, Plus } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { EmptyState } from "@/components/molecules/EmptyState";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Panel } from "@/components/molecules/Panel";
import { useAccountNavigate } from "@/session/private-data";
import { CurrentStep, RequestList } from "./components/RequestList";
import { useMemberProfile } from "./member-profile-api";
import { availableConsultationForm, useMemberRequests } from "./member-requests-api";

/** Status dan riwayat. Formulirnya halaman sendiri di `/portal/pengajuan/baru`. */
export default function MemberRequestsPage() {
  const requests = useMemberRequests();
  const profile = useMemberProfile();
  const navigate = useAccountNavigate();
  const { data } = requests;
  const isOpen = availableConsultationForm(data) !== undefined;
  const create = isOpen && profile.data?.complete && (
    <Button className="w-full sm:w-auto" onClick={() => navigate("/portal/pengajuan/baru")}>
      <Plus aria-hidden="true" className="size-4" /> Buat pengajuan
    </Button>
  );
  return (
    <>
      <PageHeader
        title="Pengajuan"
        description="Pantau status layanan dan riwayat pengajuan Anda."
        actions={data && data.requests.length > 0 && create}
      />
      <div className="grid min-w-0 gap-4">
        {requests.isPending && <LoadingSkeleton label="Memuat pengajuan…" />}
        {requests.isError && (
          <ErrorNotice error={requests.error} onRetry={() => requests.refetch()} />
        )}
        {profile.isError && <ErrorNotice error={profile.error} onRetry={() => profile.refetch()} />}
        {isOpen && profile.data?.complete === false && <ProfileNeeded />}
        {data && !isOpen && (
          <p className="rounded-control border border-line bg-surface px-4 py-3 text-sm text-ink-soft">
            Pengajuan baru belum dibuka.
          </p>
        )}
        {data &&
          (data.requests.length > 0 ? (
            <Panel title="Riwayat pengajuan">
              <CurrentStep step={data.step} />
              <RequestList requests={data.requests} />
            </Panel>
          ) : (
            <EmptyState title="Belum ada pengajuan." icon={ClipboardList} action={create} />
          ))}
      </div>
    </>
  );
}

/** Dipakai juga oleh halaman formulir, yang bisa dibuka langsung dari alamatnya. */
export function ProfileNeeded() {
  return (
    <p className="rounded-control border border-line bg-accent-soft px-4 py-3 text-sm text-accent-ink">
      Lengkapi profil dasar untuk mengajukan layanan.{" "}
      <Link
        to="/portal/profil"
        className="flex min-h-11 w-fit items-center font-semibold text-brand underline"
      >
        Lengkapi profil
      </Link>
    </p>
  );
}
