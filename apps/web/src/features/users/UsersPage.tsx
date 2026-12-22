import type { User } from "@cic/contracts";
import { useState } from "react";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SearchInput } from "@/components/molecules/SearchField";
import { type Column, DataTable } from "@/components/organisms/DataTable";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useListParams } from "@/lib/list-params";
import { useUsers } from "./api";
import { UserForm } from "./UserForm";

const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

const statuses = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "disabled", label: "Nonaktif" },
];

export default function UsersPage() {
  const { params, query, update } = useListParams({ status: "all" });
  const users = useUsers(query);
  const [editing, setEditing] = useState<User | "new" | null>(null);

  const columns: Column<User>[] = [
    { header: "Nama", cell: (user) => <span className="font-medium">{user.name}</span> },
    { header: "Email", cell: (user) => <span className="break-all">{user.email}</span> },
    { header: "Peran", cell: (user) => user.roles.map((role) => role.name).join(", ") },
    { header: "Status", cell: (user) => <StatusBadge active={user.status === "active"} /> },
    {
      header: "Login terakhir",
      cell: (user) =>
        user.lastLoginAt ? dateTime.format(new Date(user.lastLoginAt)) : "Belum pernah",
    },
    {
      header: "Tindakan",
      cell: (user) => (
        <button
          type="button"
          className="link min-h-11 cursor-pointer"
          aria-label={`Ubah ${user.name}`}
          onClick={() => setEditing(user)}
        >
          Ubah
        </button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Orang yang boleh masuk ke dashboard, beserta perannya. Mereka masuk dengan akun Google."
      />
      <Toolbar>
        <SearchInput
          label="Cari nama atau email"
          value={params.q}
          onChange={(q) => update({ q })}
        />
        <FilterSelect
          label="Status"
          value={params.status}
          choices={statuses}
          onChange={(status) => update({ status })}
        />
        <Button onClick={() => setEditing("new")}>Tambah pengguna</Button>
      </Toolbar>
      <DataTable
        caption="Daftar pengguna"
        query={users}
        columns={columns}
        emptyMessage="Tidak ada pengguna yang cocok."
        onPageChange={(page) => update({ page })}
      />
      {editing && (
        <UserForm user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
