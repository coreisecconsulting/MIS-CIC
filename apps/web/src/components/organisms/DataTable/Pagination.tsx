import { PAGE_SIZES, type Page } from "@cic/contracts";
import { Button } from "@/components/atoms/Button";
import { FilterSelect } from "@/components/atoms/Select";

const pageSizes = PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} baris` }));

/** Paling banyak lima nomor halaman di sekitar halaman yang sedang dibuka. */
function pageNumbers(page: number, lastPage: number) {
  const first = Math.max(1, Math.min(page - 2, lastPage - 4));
  const last = Math.min(lastPage, first + 4);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

type Props = {
  meta: Page<unknown>["meta"];
  lastPage: number;
  onPageChange: (page: string) => void;
  onPageSizeChange?: (pageSize: string) => void;
};

/** Ringkasan, pilihan baris per halaman, dan tombol halaman. Internal untuk `DataTable`. */
export function Pagination({ meta, lastPage, onPageChange, onPageSizeChange }: Props) {
  return (
    <nav aria-label="Halaman" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-ink-soft">
          {meta.total} data, halaman {meta.page} dari {lastPage}
        </p>
        {onPageSizeChange && (
          <FilterSelect
            label="Baris per halaman"
            value={String(meta.pageSize)}
            choices={pageSizes}
            onChange={onPageSizeChange}
          />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(String(meta.page - 1))}
        >
          Sebelumnya
        </Button>
        {lastPage > 1 &&
          pageNumbers(meta.page, lastPage).map((number) => (
            <Button
              key={number}
              variant={number === meta.page ? "primary" : "secondary"}
              className="min-w-11 desktop:min-w-10"
              aria-label={`Halaman ${number}`}
              aria-current={number === meta.page ? "page" : undefined}
              onClick={() => number !== meta.page && onPageChange(String(number))}
            >
              {number}
            </Button>
          ))}
        <Button
          variant="secondary"
          disabled={meta.page >= lastPage}
          onClick={() => onPageChange(String(meta.page + 1))}
        >
          Berikutnya
        </Button>
      </div>
    </nav>
  );
}
