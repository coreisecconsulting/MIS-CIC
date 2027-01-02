import type { MoveProgram, Page, Program } from "@cic/contracts";
import type { UseQueryResult } from "@tanstack/react-query";
import { StatusBadge } from "@/components/atoms/Badge";
import { Button } from "@/components/atoms/Button";
import { OrderButtons } from "@/components/molecules/OrderButtons";
import { type Column, DataTable } from "@/components/organisms/DataTable";
import { serviceIcons } from "@/lib/service-icons";

type Props = {
  query: UseQueryResult<Page<Program>>;
  busy: boolean;
  onMove: (program: Program, direction: MoveProgram["direction"]) => void;
  onEdit: (program: Program) => void;
  /** Konfirmasinya diurus pemakainya. */
  onToggle: (program: Program) => void;
};

const yesNo = (value: boolean) => (value ? "Ya" : "Tidak");

export function ProgramTable({ query, busy, onMove, onEdit, onToggle }: Props) {
  const columns: Column<Program>[] = [
    {
      header: "Urutan",
      cell: (program) => {
        const rows = query.data?.data ?? [];
        const index = rows.indexOf(program);
        return (
          <OrderButtons
            label={program.name}
            isFirst={index === 0}
            isLast={index === rows.length - 1}
            disabled={busy || query.isFetching}
            onMove={(direction) => onMove(program, direction)}
          />
        );
      },
    },
    {
      header: "Layanan",
      cell: (program) => {
        const { icon: Icon } = serviceIcons[program.icon];
        return (
          <span className="flex items-start gap-2.5">
            <Icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-brand" />
            <span className="min-w-0">
              <span className="block font-medium wrap-anywhere">{program.name}</span>
              {program.summary && (
                <span className="block text-sm text-ink-soft wrap-anywhere">{program.summary}</span>
              )}
            </span>
          </span>
        );
      },
    },
    { header: "Halaman depan", cell: ({ isPublic }) => yesNo(isPublic) },
    { header: "Bisa diajukan", cell: ({ isRequestable }) => yesNo(isRequestable) },
    { header: "Status", cell: ({ isActive }) => <StatusBadge active={isActive} /> },
    {
      header: "Tindakan",
      cell: (program) => {
        const verb = program.isActive ? "Nonaktifkan" : "Aktifkan";
        return (
          <span className="inline-flex flex-wrap gap-2 max-desktop:justify-end">
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Ubah ${program.name}`}
              onClick={() => onEdit(program)}
            >
              Ubah
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-label={`${verb} ${program.name}`}
              disabled={busy}
              onClick={() => onToggle(program)}
            >
              {verb}
            </Button>
          </span>
        );
      },
    },
  ];
  return (
    <DataTable
      caption="Daftar layanan"
      query={query}
      columns={columns}
      emptyMessage="Belum ada layanan."
      onPageChange={() => {}}
    />
  );
}
