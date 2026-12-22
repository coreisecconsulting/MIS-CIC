import { type Option, type OptionSet, optionSetSchema } from "@cic/contracts";
import { useState } from "react";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";
import { ErrorNotice } from "@/components/molecules/ErrorNotice";
import { PageHeader } from "@/components/molecules/PageHeader";
import { SearchInput } from "@/components/molecules/SearchField";
import { useToast } from "@/components/molecules/Toast";
import { type Column, DataTable } from "@/components/organisms/DataTable";
import { ConfirmDialog } from "@/components/organisms/Dialog";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useListParams } from "@/lib/list-params";
import { useOptions, useUpdateOption } from "./api";
import { OptionForm } from "./OptionForm";

const setLabels: Record<OptionSet, string> = {
  expertise: "Expertise",
  business_sector: "Bidang usaha",
  batch: "Angkatan",
};
const sets = optionSetSchema.options.map((value) => ({ value, label: setLabels[value] }));

const statuses = [
  { value: "all", label: "Semua status" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
];

export default function OptionsPage() {
  const { params, query, update } = useListParams({ set: "expertise", status: "all" });
  const set = optionSetSchema.catch("expertise").parse(params.set);
  const options = useOptions(query);
  const toggle = useUpdateOption();
  const toast = useToast();
  const [editing, setEditing] = useState<Option | "new" | null>(null);
  const [disabling, setDisabling] = useState<Option | null>(null);

  const setActive = (option: Option, isActive: boolean) =>
    toggle.mutate(
      { id: option.id, isActive, version: option.version },
      {
        onSuccess: () => toast(isActive ? "Pilihan diaktifkan." : "Pilihan dinonaktifkan."),
        onSettled: () => setDisabling(null),
      },
    );

  const columns: Column<Option>[] = [
    { header: "Nama", cell: (option) => <span className="font-medium">{option.label}</span> },
    { header: "Kode", cell: (option) => option.code },
    { header: "Status", cell: (option) => <StatusBadge active={option.isActive} /> },
    {
      header: "Tindakan",
      cell: (option) => (
        <span className="flex gap-4">
          <button
            type="button"
            className="link min-h-11 cursor-pointer"
            aria-label={`Ubah ${option.label}`}
            onClick={() => setEditing(option)}
          >
            Ubah
          </button>
          <button
            type="button"
            className="link min-h-11 cursor-pointer"
            aria-label={`${option.isActive ? "Nonaktifkan" : "Aktifkan"} ${option.label}`}
            onClick={() => (option.isActive ? setDisabling(option) : setActive(option, true))}
          >
            {option.isActive ? "Nonaktifkan" : "Aktifkan"}
          </button>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Kategori & Pilihan"
        description="Daftar pilihan yang muncul di formulir. Pilihan lama dinonaktifkan, tidak dihapus."
      />
      <Toolbar>
        <FilterSelect
          label="Kelompok"
          value={set}
          choices={sets}
          onChange={(value) => update({ set: value })}
        />
        <SearchInput label="Cari nama" value={params.q} onChange={(q) => update({ q })} />
        <FilterSelect
          label="Status"
          value={params.status}
          choices={statuses}
          onChange={(status) => update({ status })}
        />
        <Button onClick={() => setEditing("new")}>Tambah pilihan</Button>
      </Toolbar>
      {toggle.isError && <ErrorNotice error={toggle.error} />}
      <DataTable
        caption={`Daftar ${setLabels[set]}`}
        query={options}
        columns={columns}
        emptyMessage="Belum ada pilihan yang cocok."
        onPageChange={(page) => update({ page })}
      />
      {editing && (
        <OptionForm
          set={set}
          option={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {disabling && (
        <ConfirmDialog
          title={`Nonaktifkan ${disabling.label}?`}
          message="Pilihan ini tidak muncul lagi di formulir baru. Data lama tetap menampilkannya, dan Anda bisa mengaktifkannya kembali."
          confirmLabel="Nonaktifkan"
          busy={toggle.isPending}
          onConfirm={() => setActive(disabling, false)}
          onClose={() => setDisabling(null)}
        />
      )}
    </>
  );
}
