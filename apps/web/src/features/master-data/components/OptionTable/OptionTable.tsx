import type { Option, Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { type Column, DataTable } from "@/components/organisms/DataTable";

type Props = {
  /** Nama kelompok untuk keterangan tabel, misalnya "Expertise". */
  setLabel: string;
  query: UseQueryResult<Page<Option>>;
  onEdit: (option: Option) => void;
  /** Dipanggil saat Nonaktifkan atau Aktifkan ditekan; konfirmasi diurus pemakainya. */
  onToggle: (option: Option) => void;
  onPageChange: (page: string) => void;
  onPageSizeChange: (pageSize: string) => void;
};

/** Daftar pilihan satu kelompok, dengan tombol Ubah dan Nonaktifkan atau Aktifkan. */
export function OptionTable(props: Props) {
  const { setLabel, query, onEdit, onToggle, onPageChange, onPageSizeChange } = props;
  const columns: Column<Option>[] = [
    { header: "Nama", cell: (option) => <span className="font-medium">{option.label}</span> },
    { header: "Kode", cell: (option) => <span className="text-ink-soft">{option.code}</span> },
    { header: "Status", cell: (option) => <StatusBadge active={option.isActive} /> },
    {
      header: "Tindakan",
      cell: (option) => (
        <span className="inline-flex flex-wrap gap-2 max-desktop:justify-end">
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Ubah ${option.label}`}
            onClick={() => onEdit(option)}
          >
            Ubah
          </Button>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`${option.isActive ? "Nonaktifkan" : "Aktifkan"} ${option.label}`}
            onClick={() => onToggle(option)}
          >
            {option.isActive ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <DataTable
      caption={`Daftar ${setLabel}`}
      query={query}
      columns={columns}
      emptyMessage="Belum ada pilihan yang cocok."
      onPageChange={onPageChange}
      onPageSizeChange={onPageSizeChange}
    />
  );
}
