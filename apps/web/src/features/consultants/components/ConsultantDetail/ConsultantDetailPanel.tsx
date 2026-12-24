import type { ConsultantDetail, PrivateConsultant } from "@cic/contracts";
import { useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Dialog } from "@/components/organisms/Dialog";
import { isAccessError } from "@/session/private-data";
import { useConsultant } from "../../api";
import { ConsultantCard } from "../ConsultantCard";
import { ConsultantForm } from "../ConsultantForm";
import { ConsultantActions } from "./ConsultantActions";

type Props = {
  id: string;
  notice: string | null;
  /** Tindakan pengelola. API memeriksa hal yang sama. */
  canManage: boolean;
  onClose: () => void;
};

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
        <ConsultantCard consultant={consultant.data}>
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
        </ConsultantCard>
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
