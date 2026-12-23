import {
  type ConsultantExportQuery,
  consultantExportPageSchema,
  consultantExportQuerySchema,
} from "@cic/contracts";
import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/atoms/Button";
import { Dialog } from "@/components/organisms/Dialog";
import { ApiError, apiSend } from "@/lib/api-client";
import { useConsultantWrite } from "../../api";
import { CSV_BOM, csvHeader, csvRows } from "./csv";

function download(csv: string) {
  const file = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "konsultan.csv";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

type Result = { message: string; error?: boolean };
type ExportRun = {
  filters: ConsultantExportQuery;
  isCurrent: () => boolean;
  ready: (csv: string) => void;
};

export function ConsultantExport({ query }: { query: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState<string | null>(null);
  const run = useRef<object | null>(null);
  useEffect(() => {
    return () => {
      run.current = null;
    };
  }, []);
  const write = useConsultantWrite({
    send: async ({ filters, isCurrent, ready }: ExportRun, headers) => {
      let cursor: ConsultantExportQuery["cursor"];
      let contacts: boolean | undefined;
      let count = 0;
      const chunks: string[] = [CSV_BOM];
      const seen = new Set<string>();
      do {
        if (!isCurrent()) return 0;
        const page = await apiSend(
          "POST",
          "/consultants/export",
          { ...filters, cursor },
          consultantExportPageSchema,
          headers,
        );
        if (!isCurrent()) return 0;
        if (contacts === undefined) {
          contacts = page.includesContacts;
          chunks.push(csvHeader(contacts));
        }
        if (contacts !== page.includesContacts)
          throw new ApiError("Izin ekspor berubah. Mulai ekspor kembali.", 403, "FORBIDDEN");
        chunks.push(csvRows(page.data, contacts));
        count += page.data.length;
        cursor = page.nextCursor ?? undefined;
        if (cursor) {
          if (seen.has(cursor.code)) throw new Error("Posisi ekspor berulang.");
          seen.add(cursor.code);
        }
      } while (cursor);
      if (count > 0) ready(chunks.join(""));
      return count;
    },
  });

  async function start() {
    if (open || run.current) return;
    setOpen(true);
    setResult(null);
    const params = new URLSearchParams(query);
    params.delete("page");
    params.delete("pageSize");
    const filters = consultantExportQuerySchema.safeParse(Object.fromEntries(params));
    if (!filters.success) {
      setResult({ error: true, message: "Periksa filter sebelum mengekspor." });
      return;
    }
    const request = {};
    run.current = request;
    const isCurrent = () => run.current === request && write.isCurrent();
    try {
      const count = await write.mutateAsync({ filters: filters.data, isCurrent, ready: setCsv });
      if (isCurrent())
        setResult({
          message: count
            ? `CSV siap (${count} konsultan).`
            : "Tidak ada konsultan yang cocok untuk diekspor.",
        });
    } catch (error) {
      if (isCurrent())
        setResult({
          error: true,
          message: error instanceof ApiError ? error.message : "Ekspor gagal. Coba lagi.",
        });
    }
  }

  function close() {
    run.current = null;
    setCsv(null);
    setResult(null);
    setOpen(false);
  }

  async function copy() {
    if (!csv || !write.isCurrent()) return;
    const request = run.current;
    const isCurrent = () => run.current === request && write.isCurrent();
    try {
      await navigator.clipboard.writeText(csv.slice(1));
      if (isCurrent()) setResult({ message: "CSV disalin." });
    } catch {
      if (isCurrent())
        setResult({ error: true, message: "CSV tidak bisa disalin. Gunakan Unduh CSV." });
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={start} aria-haspopup="dialog">
        <Download aria-hidden="true" className="size-4" />
        Ekspor CSV
      </Button>
      {open && (
        <Dialog title="Ekspor konsultan" onClose={close}>
          <p className="mb-3 text-sm text-ink-soft">
            Sesuai filter dan urutan daftar saat ekspor dimulai.
          </p>
          {write.isPending && <p role="status">Mengekspor?</p>}
          {result && (
            <p role={result.error ? "alert" : "status"} className="mb-3 text-sm">
              {result.message}
            </p>
          )}
          {csv && (
            <textarea
              aria-label="Pratinjau CSV"
              readOnly
              value={csv.slice(1)}
              className="min-h-44 w-full rounded-control border border-line p-2 font-mono text-sm"
            />
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={close}>
              Tutup
            </Button>
            {csv && (
              <>
                <Button variant="secondary" onClick={copy}>
                  Salin CSV
                </Button>
                <Button
                  onClick={() => {
                    if (!write.isCurrent()) return;
                    download(csv);
                    setResult({ message: "CSV diunduh." });
                  }}
                >
                  Unduh CSV
                </Button>
              </>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
