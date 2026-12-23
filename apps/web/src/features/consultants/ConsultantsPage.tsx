import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { EmptyState } from "@/components/molecules/EmptyState";
import { PageHeader } from "@/components/molecules/PageHeader";
import { useCan } from "@/session/session";
import { ConsultantDetailPanel } from "./components/ConsultantDetail";
import { type Added, ConsultantForm } from "./components/ConsultantForm";

/**
 * T2: tambah, tautkan, dan rincian. Daftarnya (T3) menggantikan `EmptyState`; panel rincian tetap
 * dibuka lewat alamat `/app/konsultan/:id`.
 */
export default function ConsultantsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<Added | null>(null);
  // Formulir berisi kontak, jadi butuh izin kolom juga. API memeriksa hal yang sama.
  const canAdd = can("consultants.manage") && can("consultants.private.read");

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
      <EmptyState
        icon={Users}
        title="Daftar konsultan belum tersedia"
        description="Pencarian, filter, dan tabel konsultan menyusul di tahap berikutnya."
      />
      {adding && canAdd && (
        <ConsultantForm
          onClose={() => setAdding(false)}
          onAdded={(result) => {
            setAdding(false);
            setAdded(result);
            navigate(`/app/konsultan/${result.id}`);
          }}
        />
      )}
      {id && !adding && (
        <ConsultantDetailPanel
          key={id}
          id={id}
          notice={added?.id === id ? added.notice : null}
          onClose={() => navigate("/app/konsultan")}
        />
      )}
    </>
  );
}
