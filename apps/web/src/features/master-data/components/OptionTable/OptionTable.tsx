import type { MoveOption, Option, Page } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { OrderButtons } from "@/components/molecules/OrderButtons";
import { type Column, DataTable } from "@/components/organisms/DataTable";

type Props = {
  /** Nama kelompok untuk keterangan tabel, misalnya "Expertise". */
  setLabel: string;
  query: UseQueryResult<Page<Option>>;
  moveDisabled: boolean;
  onMove: (
    option: Option,
    direction: MoveOption["direction"],
    neighbor: Option | undefined,
  ) => void;
  onEdit: (option: Option) => void;
  /** Dipanggil saat Nonaktifkan atau Aktifkan ditekan; konfirmasi diurus pemakainya. */
  onToggle: (option: Option) => void;
  onPageChange: (page: string) => void;
  onPageSizeChange: (pageSize: string) => void;
};

/** Urutan mencakup pilihan aktif dan nonaktif dalam satu kelompok. */
export function OptionTable(props: Props) {
  const { setLabel, query, onEdit, onToggle, onPageChange, onPageSizeChange } = props;
  const columns: Column<Option>[] = [
    {
      header: "Urutan",
      cell: (option) => {
        if (!query.data) return null;
        const { data, meta } = query.data;
        const index = data.indexOf(option);
        const position = (meta.page - 1) * meta.pageSize + index + 1;
        const disabled = props.moveDisabled || query.isPlaceholderData || query.isFetching;
        return (
          <OrderButtons
            label={option.label}
            isFirst={position === 1}
            isLast={position >= meta.total}
            disabled={disabled}
            onMove={(direction) =>
              props.onMove(option, direction, data[direction === "up" ? index - 1 : index + 1])
            }
          />
        );
      },
    },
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
