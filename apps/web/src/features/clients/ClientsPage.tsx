import { Plus } from "lucide-react";
import { useState } from "react";
import { useLocation, useParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useListParams } from "@/lib/list-params";
import { useAccountNavigate, useAuthorizationKey, useRecoveryKey } from "@/session/private-data";
import { useCan } from "@/session/session";
import { useClients } from "./api";
import { ClientDetailPanel } from "./components/ClientDetail";
import { ClientFilters, defaultFilters } from "./components/ClientFilters";
import { type Added, ClientForm } from "./components/ClientForm";
import { ClientTable } from "./components/ClientTable";

/** Rincian dibuka di atas daftar lewat `/app/klien/:id`, dengan saringan tetap di alamat. */
export default function ClientsPage() {
  const recovery = useRecoveryKey();
  return <ClientsScreen key={recovery} />;
}

function ClientsScreen() {
  const { id } = useParams();
  const { search: address } = useLocation();
  const navigate = useAccountNavigate();
  const can = useCan();
  // Halaman, urutan, dan saringan ada di alamat. Kata pencarian hanya di memori layar ini, karena bisa
  // berisi nama atau nomor telepon; `q` di alamat yang diketik orang diabaikan.
  const { params, update } = useListParams(defaultFilters);
  const { q: _ignored, page, pageSize, ...filters } = params;
  const [q, setQ] = useState("");
  const clients = useClients({ ...filters, page, pageSize, q });
  const authorization = useAuthorizationKey();
  /** Pengguna dan izin saat formulir dibuka; null berarti tertutup. */
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const seesOwner = can("clients.identity.read", "all");
  const seesFollowUps = can("clients.notes.read", "all");
  const canAdd = can("clients.manage", "all");
  const isFiltered =
    q !== "" ||
    Object.entries(defaultFilters).some(
      ([name, value]) => name !== "sort" && params[name as keyof typeof defaultFilters] !== value,
    );
  const detailOf = (target: string) => ({ pathname: `/app/klien/${target}`, search: address });

  return (
    <>
      <PageHeader
        title="Data Klien"
        description="Calon klien dan klien CORe ISEC."
        actions={
          canAdd && (
            <Button onClick={() => setAdding(authorization)}>
              <Plus aria-hidden="true" className="size-4" />
              Klien
            </Button>
          )
        }
      />
      <ClientFilters
        filters={filters}
        search={q}
        searchesOwner={seesOwner}
        stageCounts={clients.data?.stageCounts}
        onSearch={(text) => {
          setQ(text);
          // Hasil baru selalu dimulai dari halaman pertama.
          update({});
        }}
        onChange={update}
      />
      <ClientTable
        query={clients}
        seesOwner={seesOwner}
        seesFollowUps={seesFollowUps}
        emptyMessage={isFiltered ? "Tidak ada klien yang cocok." : "Belum ada klien."}
        detailOf={detailOf}
        onOpen={(target) => navigate(detailOf(target))}
        onPageChange={(next) => update({ page: next })}
        onPageSizeChange={(size) => update({ pageSize: size })}
      />
      {adding && authorization && canAdd && (
        <ClientForm
          key={authorization}
          wasReset={adding !== authorization}
          onClose={() => setAdding(null)}
          onAdded={(result) => {
            setAdding(null);
            setAdded(result);
            navigate(detailOf(result.id));
          }}
        />
      )}
      {id && !adding && (
        <ClientDetailPanel
          key={`${authorization} ${id}`}
          id={id}
          notice={added?.id === id ? added.notice : null}
          onClose={() => {
            setAdded(null);
            navigate({ pathname: "/app/klien", search: address });
          }}
        />
      )}
    </>
  );
}
