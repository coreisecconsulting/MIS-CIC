import type { User } from "@cic/contracts";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SearchInput } from "@/components/molecules/SearchField";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useListParams } from "@/lib/list-params";
import { useAuthorizationKey } from "@/session/private-data";
import { useUsers } from "./api";
import { UserForm } from "./components/UserForm";
import { UserTable } from "./components/UserTable";

const statuses = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "disabled", label: "Nonaktif" },
];

/** Seluruh layar, termasuk formulir yang terbuka, dibuang saat pengguna atau izinnya berganti. */
export default function UsersPage() {
  return <UsersScreen key={useAuthorizationKey()} />;
}

function UsersScreen() {
  const { params, query, update } = useListParams({ status: "all" });
  const users = useUsers(query);
  const [editing, setEditing] = useState<User | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Orang yang boleh masuk ke dashboard, beserta perannya. Mereka masuk dengan akun Google."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            Tambah pengguna
          </Button>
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
      </Toolbar>
      <UserTable
        query={users}
        onEdit={setEditing}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
      {editing && (
        <UserForm user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}
