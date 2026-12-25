import type { OptionSet } from "@cic/contracts";
import { FilterSelect } from "@/components/atoms/Select";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SearchInput } from "@/components/molecules/SearchField";
import { Toolbar } from "@/components/organisms/Toolbar";
import { ApiError } from "@/lib/api-client";
import { useProvinces } from "@/lib/regions";
import { useFilterOptions } from "../../api";

/** Sama dengan bawaan `consultantListQuerySchema`. Teks kosong berarti tanpa filter. */
export const defaultFilters = {
  province: "",
  classOrigin: "",
  expertise: "",
  availability: "available",
  status: "active",
  sort: "name:asc",
};
type Filters = typeof defaultFilters & { q: string };

const availabilities = [
  { value: "all", label: "Semua status" },
  { value: "available", label: "Bersedia" },
  { value: "unavailable", label: "Tidak bersedia" },
];
const statuses = [
  { value: "active", label: "Aktif" },
  { value: "archived", label: "Terarsip" },
];
const sorts = [
  { value: "name:asc", label: "Nama A–Z" },
  { value: "name:desc", label: "Nama Z–A" },
  { value: "cohort:asc", label: "Angkatan" },
  { value: "province:asc", label: "Provinsi" },
  { value: "createdAt:desc", label: "Terbaru ditambahkan" },
];

type Props = {
  filters: Filters;
  /** Pencarian kontak hanya berlaku untuk yang berhak; server mengabaikannya untuk yang lain. */
  searchesContacts: boolean;
  onChange: (changes: Partial<Filters>) => void;
};

export function ConsultantFilters({ filters, searchesContacts, onChange }: Props) {
  const provinces = useProvinces();
  const options = useFilterOptions();
  // Penolakan akses sudah dijelaskan di tempat daftarnya.
  const failed = [provinces, options].find(
    ({ error }) => error && !(error instanceof ApiError && error.status === 403),
  );
  const choicesOf = (set: OptionSet) =>
    (options.data ?? [])
      .filter((option) => option.set === set)
      .map(({ id, label }) => ({ value: id, label }));

  return (
    <>
      <Toolbar manyFilters>
        <SearchInput
          label={searchesContacts ? "Cari nama, email, atau WA" : "Cari nama atau kode"}
          value={filters.q}
          onChange={(q) => onChange({ q })}
        />
        <FilterSelect
          label="Provinsi"
          value={filters.province}
          choices={[
            { value: "", label: "Semua provinsi" },
            ...(provinces.data ?? []).map(({ code, name }) => ({ value: code, label: name })),
          ]}
          onChange={(province) => onChange({ province })}
        />
        <FilterSelect
          label="Asal kelas"
          value={filters.classOrigin}
          choices={[{ value: "", label: "Semua kelas" }, ...choicesOf("class_origin")]}
          onChange={(classOrigin) => onChange({ classOrigin })}
        />
        <FilterSelect
          label="Expertise"
          value={filters.expertise}
          choices={[{ value: "", label: "Semua expertise" }, ...choicesOf("expertise")]}
          onChange={(expertise) => onChange({ expertise })}
        />
        <FilterSelect
          label="Status"
          value={filters.availability}
          choices={availabilities}
          onChange={(availability) => onChange({ availability })}
        />
        <FilterSelect
          label="Arsip"
          value={filters.status}
          choices={statuses}
          // Arsip dibuka tanpa filter ketersediaan, supaya yang tidak bersedia tidak terlewat.
          onChange={(status) =>
            onChange({ status, availability: status === "archived" ? "all" : "available" })
          }
        />
        <FilterSelect
          label="Urutkan"
          value={filters.sort}
          choices={sorts}
          onChange={(sort) => onChange({ sort })}
        />
      </Toolbar>
      {failed && (
        <div className="mb-4">
          <ErrorNotice error={failed.error} onRetry={() => failed.refetch()} />
        </div>
      )}
    </>
  );
}
