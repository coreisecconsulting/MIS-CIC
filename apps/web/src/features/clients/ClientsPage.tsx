import { Building2, Plus } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { EmptyState } from "@/components/molecules/EmptyState";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useAccountNavigate, useAuthorizationKey, useRecoveryKey } from "@/session/private-data";
import { useCan } from "@/session/session";
import { ClientDetailPanel } from "./components/ClientDetail";
import { type Added, ClientForm } from "./components/ClientForm";

/** Tambah dan rincian klien (P4-04). Daftar dan menunya menyusul di P4-05. */
export default function ClientsPage() {
  const recovery = useRecoveryKey();
  return <ClientsScreen key={recovery} />;
}

function ClientsScreen() {
  const { id } = useParams();
  const navigate = useAccountNavigate();
  const authorization = useAuthorizationKey();
  /** Pengguna dan izin saat formulir dibuka; null berarti tertutup. */
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const canAdd = useCan()("clients.manage", "all");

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
      <EmptyState
        icon={Building2}
        title="Daftar klien belum tersedia"
        description="Untuk sementara, rincian klien terbuka sesudah klien ditambahkan."
      />
      {adding && authorization && canAdd && (
        <ClientForm
          key={authorization}
          wasReset={adding !== authorization}
          onClose={() => setAdding(null)}
          onAdded={(result) => {
            setAdding(null);
            setAdded(result);
            navigate(`/app/klien/${result.id}`);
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
            navigate("/app/klien");
          }}
        />
      )}
    </>
  );
}
