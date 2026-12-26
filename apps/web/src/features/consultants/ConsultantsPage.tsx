import { Plus } from "lucide-react";
import { useState } from "react";
import { useLocation, useParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useSystemHealth } from "@/features/system-status/api";
import { useListParams } from "@/lib/list-params";
import { useAccountNavigate, useAuthorizationKey, useRecoveryKey } from "@/session/private-data";
import { useCan } from "@/session/session";
import { useConsultants } from "./api";
import { ConsultantDetailPanel } from "./components/ConsultantDetail";
import { ConsultantExport } from "./components/ConsultantExport";
import { ConsultantFilters, defaultFilters } from "./components/ConsultantFilters";
import { type Added, ConsultantForm } from "./components/ConsultantForm";
import { ConsultantImport } from "./components/ConsultantImport";
import { ConsultantTable } from "./components/ConsultantTable";

/** Filter kosong tidak dikirim: API menolak kode provinsi atau pilihan yang kosong. */
const withoutEmpty = (query: string) =>
  new URLSearchParams([...new URLSearchParams(query)].filter(([, value]) => value)).toString();

/** Rincian dibuka di atas daftar lewat `/app/konsultan/:id`, dengan filter tetap di alamat. */
export default function ConsultantsPage() {
  const recovery = useRecoveryKey();
  return <ConsultantsScreen key={recovery} />;
}

function ConsultantsScreen() {
  const { id } = useParams();
  const { search } = useLocation();
  const navigate = useAccountNavigate();
  const can = useCan();
  const { params, query, update } = useListParams(defaultFilters);
  const consultants = useConsultants(withoutEmpty(query));
  const authorization = useAuthorizationKey();
  /** Pengguna dan izin saat formulir dibuka; null berarti tertutup. */
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const seesPrivate = can("consultants.private.read");
  // Formulir berisi kontak, jadi butuh izin kolom juga. API memeriksa hal yang sama.
  const canManage = can("consultants.manage", "all");
  const canAdd = canManage && seesPrivate;
  const { data: health, isSuccess: knowsEnvironment } = useSystemHealth();
  const canUseBulkData =
    knowsEnvironment && (health.environment === "local" || health.environment === "development");
  const detailOf = (target: string) => ({ pathname: `/app/konsultan/${target}`, search });

  return (
    <>
      <PageHeader
        title="Database Konsultan"
        description="Alumni AKBS dan kelas CORe ISEC."
        actions={
          <>
            {canUseBulkData && authorization && can("consultants.export", "all") && (
              <ConsultantExport key={authorization} query={withoutEmpty(query)} />
            )}
            {canUseBulkData && authorization && canAdd && (
              <ConsultantImport key={`import ${authorization}`} />
            )}
            {canAdd && (
              <Button onClick={() => setAdding(authorization)}>
                <Plus aria-hidden="true" className="size-4" />
                Konsultan
              </Button>
            )}
          </>
        }
      />
      <ConsultantFilters filters={params} searchesContacts={seesPrivate} onChange={update} />
      <ConsultantTable
        query={consultants}
        detailOf={detailOf}
        onOpen={(target) => navigate(detailOf(target))}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
      {adding && authorization && canAdd && (
        <ConsultantForm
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
        <ConsultantDetailPanel
          key={`${authorization} ${id}`}
          id={id}
          canManage={canManage}
          notice={added?.id === id ? added.notice : null}
          onClose={() => navigate({ pathname: "/app/konsultan", search })}
        />
      )}
    </>
  );
}
