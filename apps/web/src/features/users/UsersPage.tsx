import type { User } from "@cic/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useLocation, useParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SearchInput } from "@/components/molecules/SearchField";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useBulkOperation } from "@/lib/import/use-bulk-operation";
import { useListParams } from "@/lib/list-params";
import { useAccountNavigate, useAuthorizationKey } from "@/session/private-data";
import { useCan } from "@/session/session";
import { useRoles, useUsers } from "./api";
import { UserDetailPanel } from "./components/UserDetail";
import { UserForm } from "./components/UserForm";
import { UserImport } from "./components/UserImport";
import { UserTable } from "./components/UserTable";

const statuses = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "disabled", label: "Nonaktif" },
];

/**
 * Rincian dibuka di atas daftar lewat `/app/pengguna/:id`, dengan filter tetap di alamat. Seluruh
 * layar, termasuk formulir yang terbuka, dibuang saat pengguna atau izinnya berganti.
 */
export default function UsersPage() {
  return <UsersScreen key={useAuthorizationKey()} />;
}

function UsersScreen() {
  const { id } = useParams();
  const { search } = useLocation();
  const navigate = useAccountNavigate();
  const { params, query, update } = useListParams({ status: "all", role: "" });
  const users = useUsers(query);
  const roles = useRoles();
  const roleChoices = [
    { value: "", label: roles.isError ? "Peran gagal dimuat" : "Semua peran" },
    ...(roles.data ?? []).map((role) => ({ value: role.id, label: role.name })),
  ];
  const detailOf = (target: string) => ({ pathname: `/app/pengguna/${target}`, search });
  const can = useCan();
  const importIsOpen = useBulkOperation("import");
  const canImport = importIsOpen && can("users.manage", "all");
  const [editing, setEditing] = useState<User | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Orang yang boleh masuk ke dashboard, beserta perannya. Mereka masuk dengan akun Google."
        actions={
          <>
            {canImport && <UserImport />}
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              Tambah pengguna
            </Button>
          </>
        }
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
        <FilterSelect
          label="Peran"
          value={params.role}
          choices={roleChoices}
          onChange={(role) => update({ role })}
        />
      </Toolbar>
      <UserTable
        query={users}
        detailOf={detailOf}
        onOpen={(target) => navigate(detailOf(target))}
        onEdit={setEditing}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
      {id && (
        <UserDetailPanel
          key={id}
          id={id}
          seesActivity={can("audit-logs.read")}
          onEdit={setEditing}
          onClose={() => navigate({ pathname: "/app/pengguna", search })}
        />
      )}
      {editing && (
        <UserForm user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
