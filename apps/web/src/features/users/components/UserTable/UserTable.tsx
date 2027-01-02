import type { Page, User } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { Link, type To } from "react-router";
import { Avatar } from "@/components/atoms/Avatar";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { type Column, DataTable } from "@/components/organisms/DataTable";
import { dateTime } from "../../date-time";

type Props = {
  query: UseQueryResult<Page<User>>;
  detailOf: (id: string) => To;
  onOpen: (id: string) => void;
  onEdit: (user: User) => void;
  onPageChange: (page: string) => void;
  onPageSizeChange: (pageSize: string) => void;
};

/** Daftar pengguna. Nama adalah link ke rinciannya; klik di mana pun pada baris melakukan hal sama. */
export function UserTable(props: Props) {
  const { query, detailOf, onOpen, onEdit, onPageChange, onPageSizeChange } = props;
  const columns: Column<User>[] = [
    {
      header: "Nama",
      cell: (user) => (
        <span className="inline-flex items-center gap-3 text-left">
          <Avatar name={user.name} size="sm" decorative />
          <span className="min-w-0">
            <Link to={detailOf(user.id)} className="block font-medium hover:text-brand-strong">
              {user.name}
            </Link>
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
          <Pencil aria-hidden="true" className="size-4" />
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
      onRowClick={({ id }) => onOpen(id)}
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
