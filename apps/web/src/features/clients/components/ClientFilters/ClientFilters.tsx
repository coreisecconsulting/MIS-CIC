import type { ClientPage } from "@cic/contracts";
import { FilterSelect } from "@/components/atoms/Select";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { SearchInput } from "@/components/molecules/SearchField";
import { Toolbar } from "@/components/organisms/Toolbar";
import { ApiError } from "@/lib/api-client";
import { useProvinces } from "@/lib/regions";
import { useClientFilterOptions } from "../../api";
import { qualificationLabels, statusLabels } from "../../labels";

/** Sama dengan bawaan `clientSearchSchema`. Teks kosong berarti tanpa saringan. */
export const defaultFilters = {
  stage: "",
  status: "",
  qualification: "",
  sector: "",
  source: "",
  province: "",
  pic: "",
  archive: "active",
  sort: "createdAt:desc",
};
export type Filters = typeof defaultFilters;

const archives = [
  { value: "active", label: "Tidak terarsip" },
  { value: "archived", label: "Terarsip" },
];
const sorts = [
  { value: "createdAt:desc", label: "Terbaru ditambahkan" },
  { value: "createdAt:asc", label: "Terlama ditambahkan" },
  { value: "name:asc", label: "Nama usaha A–Z" },
  { value: "name:desc", label: "Nama usaha Z–A" },
  { value: "stage:asc", label: "Tahap" },
];
const statuses = Object.entries(statusLabels).map(([value, { label }]) => ({ value, label }));
const qualifications = Object.entries(qualificationLabels).map(([value, label]) => ({
  value,
  label,
}));
const toChoices = (items: { id: string; label: string }[] | undefined) =>
  (items ?? []).map(({ id, label }) => ({ value: id, label }));

type Props = {
  filters: Filters;
  /** Kata pencarian. Tidak pernah ditulis ke alamat. */
  search: string;
  searchesOwner: boolean;
  /** Jumlah klien per tahap untuk saringan sekarang; kosong selama belum diketahui. */
  stageCounts: ClientPage["stageCounts"] | undefined;
  onSearch: (search: string) => void;
  onChange: (changes: Partial<Filters>) => void;
};

export function ClientFilters(props: Props) {
  const { filters, search, searchesOwner, stageCounts, onSearch, onChange } = props;
  const provinces = useProvinces();
  const options = useClientFilterOptions();
  // Penolakan akses sudah dijelaskan di tempat daftarnya.
  const failed = [provinces, options].find(
    ({ error }) => error && !(error instanceof ApiError && error.status === 403),
  );
  const stages = toChoices(options.data?.stages).map(({ value, label }) => {
    const count = stageCounts?.find(({ key }) => key === value);
    return { value, label: count ? `${label} (${count.total})` : label };
  });
  const select = (
    label: string,
    name: keyof Filters,
    choices: { value: string; label: string }[],
    all?: string,
  ) => (
    <FilterSelect
      label={label}
      value={filters[name]}
      choices={all ? [{ value: "", label: all }, ...choices] : choices}
      onChange={(value) => onChange({ [name]: value })}
    />
  );

  return (
    <>
      <Toolbar manyFilters>
        <SearchInput
          label={searchesOwner ? "Cari usaha, kode, pemilik, atau WA" : "Cari nama usaha atau kode"}
          value={search}
          onChange={onSearch}
        />
        {select("Tahap", "stage", stages, "Semua tahap")}
        {select("Status", "status", statuses, "Semua status")}
        {select("Kelayakan", "qualification", qualifications, "Semua kelayakan")}
        {select("Bidang usaha", "sector", toChoices(options.data?.sectors), "Semua bidang")}
        {select("Sumber", "source", toChoices(options.data?.sources), "Semua sumber")}
        {select(
          "Provinsi",
          "province",
          (provinces.data ?? []).map(({ code, name }) => ({ value: code, label: name })),
          "Semua provinsi",
        )}
        {select("PIC", "pic", toChoices(options.data?.pics), "Semua PIC")}
        {select("Arsip", "archive", archives)}
        {select("Urutkan", "sort", sorts)}
      </Toolbar>
      {failed && (
        <div className="mb-4">
          <ErrorNotice error={failed.error} onRetry={() => failed.refetch()} />
        </div>
      )}
    </>
  );
}
