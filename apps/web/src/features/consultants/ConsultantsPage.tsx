import { Plus } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useListParams } from "@/lib/list-params";
import { useCan } from "@/session/session";
import { useConsultants } from "./api";
import { ConsultantDetailPanel } from "./components/ConsultantDetail";
import { ConsultantFilters, defaultFilters } from "./components/ConsultantFilters";
import { type Added, ConsultantForm } from "./components/ConsultantForm";
import { ConsultantTable } from "./components/ConsultantTable";

/** Filter kosong tidak dikirim: API menolak kode provinsi atau pilihan yang kosong. */
const withoutEmpty = (query: string) =>
  new URLSearchParams([...new URLSearchParams(query)].filter(([, value]) => value)).toString();

/** Rincian dibuka di atas daftar lewat `/app/konsultan/:id`, dengan filter tetap di alamat. */
export default function ConsultantsPage() {
  const { id } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const can = useCan();
  const { params, query, update } = useListParams(defaultFilters);
  const consultants = useConsultants(withoutEmpty(query));
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<Added | null>(null);
  const seesPrivate = can("consultants.private.read");
  // Formulir berisi kontak, jadi butuh izin kolom juga. API memeriksa hal yang sama.
  const canAdd = can("consultants.manage") && seesPrivate;
  const detailOf = (target: string) => ({ pathname: `/app/konsultan/${target}`, search });

  return (
    <>
      <PageHeader
        title="Database Konsultan"
        description="Alumni AKBS dan kelas CORe ISEC."
        actions={
          canAdd && (
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" className="size-4" />
              Konsultan
            </Button>
          )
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
      {adding && canAdd && (
        <ConsultantForm
          onClose={() => setAdding(false)}
          onAdded={(result) => {
            setAdding(false);
            setAdded(result);
            navigate(detailOf(result.id));
          }}
        />
      )}
      {id && !adding && (
        <ConsultantDetailPanel
          key={id}
          id={id}
          notice={added?.id === id ? added.notice : null}
          onClose={() => navigate({ pathname: "/app/konsultan", search })}
        />
      )}
    </>
  );
}
