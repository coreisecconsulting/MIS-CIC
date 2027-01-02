import { requestStatusSchema } from "@cic/contracts";
import { useState } from "react";
import { FilterSelect } from "@/components/atoms/Select";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SearchInput } from "@/components/molecules/SearchField";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useListParams } from "@/lib/list-params";
import { requestStatuses } from "@/lib/request-status";
import { useAuthorizationKey } from "@/session/private-data";
import { useConsultationRequests, useRequestPrograms } from "./api";
import { RequestTable } from "./components/RequestTable";

/** Sama dengan bawaan `consultationRequestSearchSchema`. */
const defaultFilters = { status: "", program: "", sort: "createdAt:desc" };

const statuses = [
  { value: "", label: "Semua status" },
  ...requestStatusSchema.options.map((value) => ({ value, label: requestStatuses[value].label })),
];
const sorts = [
  { value: "createdAt:desc", label: "Terbaru" },
  { value: "createdAt:asc", label: "Terlama" },
];

export default function RequestsPage() {
  return <RequestsScreen key={useAuthorizationKey()} />;
}

function RequestsScreen() {
  const { params, update } = useListParams(defaultFilters);
  // Nama usaha yang dicari hanya di memori layar ini, seperti di Data Klien.
  const { q: _ignored, ...filters } = params;
  const [q, setQ] = useState("");
  const requests = useConsultationRequests({ ...filters, q });
  const services = useRequestPrograms();
  const programs = [
    { value: "", label: services.isError ? "Layanan gagal dimuat" : "Semua layanan" },
    ...(services.data?.data ?? []).map(({ key, name }) => ({ value: key, label: name })),
  ];
  const isFiltered = q !== "" || params.status !== "" || params.program !== "";

  return (
    <>
      <PageHeader
        title="Pengajuan"
        description="Pengajuan konsultasi yang dikirim member lewat portal."
      />
      <Toolbar>
        <SearchInput
          label="Cari usaha atau kode klien"
          value={q}
          onChange={(text) => {
            setQ(text);
            // Hasil baru selalu dimulai dari halaman pertama.
            update({});
          }}
        />
        <FilterSelect
          label="Status pengajuan"
          value={params.status}
          choices={statuses}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          label="Layanan"
          value={params.program}
          choices={programs}
          onChange={(program) => update({ program })}
        />
        <FilterSelect
          label="Urutkan"
          value={params.sort}
          choices={sorts}
          onChange={(sort) => update({ sort })}
        />
      </Toolbar>
      <RequestTable
        query={requests}
        emptyMessage={isFiltered ? "Tidak ada pengajuan yang cocok." : "Belum ada pengajuan."}
        onPageChange={(page) => update({ page })}
        onPageSizeChange={(pageSize) => update({ pageSize })}
      />
    </>
  );
}
