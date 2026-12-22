import type { Page, User } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { type Column, DataTable } from "@/components/organisms/DataTable";

const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

type Props = {
  query: UseQueryResult<Page<User>>;
  onEdit: (user: User) => void;
  onPageChange: (page: string) => void;
  onPageSizeChange: (pageSize: string) => void;
};

/** Daftar pengguna: nama dan email bersama avatar, peran sebagai chip, dan tombol Ubah. */
export function UserTable({ query, onEdit, onPageChange, onPageSizeChange }: Props) {
  const columns: Column<User>[] = [
    {
      header: "Nama",
      cell: (user) => (
        <span className="inline-flex items-center gap-3 text-left">
          <Avatar name={user.name} size="sm" decorative />
          <span className="min-w-0">
            <span className="block font-medium">{user.name}</span>
            <span className="block break-all text-sm text-ink-soft">{user.email}</span>
          </span>
        </span>
      ),
    },
    {
      header: "Peran",
      cell: (user) =>
        user.roles.length > 0 ? (
          <span className="inline-flex flex-wrap gap-1 max-desktop:justify-end">
            {user.roles.map((role) => (
              <StatusBadge key={role.id} tone="neutral">
                {role.name}
              </StatusBadge>
            ))}
          </span>
        ) : (
          <span className="text-ink-soft">Belum ada peran</span>
        ),
    },
    { header: "Status", cell: (user) => <StatusBadge active={user.status === "active"} /> },
    {
      header: "Login terakhir",
      cell: (user) =>
        user.lastLoginAt ? dateTime.format(new Date(user.lastLoginAt)) : "Belum pernah",
    },
    {
      header: "Tindakan",
      cell: (user) => (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`Ubah ${user.name}`}
          onClick={() => onEdit(user)}
        >
          Ubah
        </Button>
      ),
    },
  ];

  return (
    <DataTable
      caption="Daftar pengguna"
      query={query}
      columns={columns}
      emptyMessage="Tidak ada pengguna yang cocok."
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
