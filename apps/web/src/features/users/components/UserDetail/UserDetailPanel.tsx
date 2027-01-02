import type { User } from "@cic/contracts";
import { Pencil } from "lucide-react";
import { Link } from "react-router";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { LoadingSkeleton } from "@/components/atoms/Skeleton";
import { DescriptionItem, DescriptionList } from "@/components/molecules/DescriptionList";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { Dialog } from "@/components/organisms/Dialog";
import { useUser } from "../../api";
import { dateTime } from "../../date-time";

type Props = {
  id: string;
  /** Link ke Riwayat Aktivitas orang ini, hanya bagi yang boleh membukanya. */
  seesActivity: boolean;
  onEdit: (user: User) => void;
  onClose: () => void;
};

const when = (value: string) => dateTime.format(new Date(value));

export function UserDetailPanel({ id, seesActivity, onEdit, onClose }: Props) {
  const detail = useUser(id);
  const user = detail.isSuccess ? detail.data : null;
  return (
    <Dialog title="Rincian pengguna" placement="side" onClose={onClose}>
      {detail.isPending && <LoadingSkeleton label="Memuat rincian pengguna…" rows={6} />}
      {detail.isError && (
        <div className="pr-12">
          <ErrorNotice error={detail.error} onRetry={() => detail.refetch()} />
        </div>
      )}
      {user && (
        <div className="grid gap-5">
          <div className="flex items-center gap-3 pr-12">
            <Avatar name={user.name} decorative />
            <div className="min-w-0">
              <h3 className="text-lg font-bold wrap-anywhere">{user.name}</h3>
              <p className="text-sm break-all text-ink-soft">{user.email}</p>
            </div>
          </div>
          <DescriptionList>
            <DescriptionItem label="Status">
              <StatusBadge active={user.status === "active"} />
            </DescriptionItem>
            <DescriptionItem label="Peran">
              {user.roles.length > 0 && (
                <span className="inline-flex flex-wrap gap-1">
                  {user.roles.map((role) => (
                    <StatusBadge key={role.id} tone="neutral">
                      {role.name}
                    </StatusBadge>
                  ))}
                </span>
              )}
            </DescriptionItem>
            <DescriptionItem label="Akun Google">
              {user.isGoogleLinked ? "Sudah tertaut" : "Belum tertaut; tertaut saat login pertama"}
            </DescriptionItem>
            <DescriptionItem label="Login terakhir">
              {user.lastLoginAt ? when(user.lastLoginAt) : "Belum pernah"}
            </DescriptionItem>
            <DescriptionItem label="Ditambahkan">{when(user.createdAt)}</DescriptionItem>
          </DescriptionList>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => onEdit(user)}>
              <Pencil aria-hidden="true" className="size-4" />
              Ubah pengguna
            </Button>
            {seesActivity && (
              <Link
                to={`/app/riwayat-aktivitas?actor=${encodeURIComponent(user.id)}`}
                className="font-medium text-brand-strong underline"
              >
                Lihat aktivitasnya
              </Link>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
