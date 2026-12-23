import {
  CONSULTANT_IMPORT_CHUNK,
  CONSULTANT_IMPORT_COLUMNS,
  type ConsultantImportRow,
} from "@cic/contracts";
import { Upload } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/atoms/Button";
import { Dialog } from "@/components/organisms/Dialog";
import { ApiError } from "@/lib/api-client";
import { useImportConsultants } from "../../api";
import { downloadCsv } from "../../csv-download";
import { MAX_IMPORT_CHARACTERS, previewConsultantImport } from "../../import/consultant-import";
import { applyResults, countOf, type TrackedRow, trackRows } from "./import-rows";

/** Daftar perbaikan dipotong supaya dialog tetap ringan untuk berkas yang seluruhnya salah. */
const SHOWN_ISSUES = 100;
const TEMPLATE = `\uFEFF${CONSULTANT_IMPORT_COLUMNS.map(({ header }) => header).join(",")}\r\n`;

type Phase = "idle" | "checking" | "saving";

/** Isi berkas hanya hidup di dialog ini, dan hilang saat ditutup atau akunnya berganti. */
export function ConsultantImport() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Upload aria-hidden="true" className="size-4" />
        Impor CSV
      </Button>
      {open && <ImportDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<TrackedRow[]>([]);
  const [fileProblems, setFileProblems] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Proses yang sedang berjalan. Diganti atau dikosongkan berarti proses lama harus berhenti. */
  const run = useRef<object | null>(null);
  const mounted = useRef(true);
  const write = useImportConsultants();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      run.current = null;
    };
  }, []);

  /** Mengirim potongan satu per satu; hasil setiap potongan langsung tercatat di layar. */
  async function process(dryRun: boolean, all: TrackedRow[]) {
    const request = {};
    run.current = request;
    const isCurrent = () => run.current === request && write.isCurrent();
    setPhase(dryRun ? "checking" : "saving");
    setError(null);
    let current = all;
    const wanted = all.filter((row) => row.status === (dryRun ? "unchecked" : "ready"));
    try {
      for (let start = 0; start < wanted.length; start += CONSULTANT_IMPORT_CHUNK) {
        if (!isCurrent()) break;
        const sent = wanted.slice(start, start + CONSULTANT_IMPORT_CHUNK);
        const data = sent.flatMap((row): ConsultantImportRow[] => (row.data ? [row.data] : []));
        const results = await write.send(dryRun, data);
        // Potongan yang terlanjur tersimpan tetap dicatat walau proses diminta berhenti.
        if (!write.isCurrent()) return;
        current = applyResults(current, sent, results);
        setRows(current);
      }
    } catch (cause) {
      if (write.isCurrent())
        setError(cause instanceof ApiError ? cause.message : "Sambungan terputus. Coba lagi.");
    }
    if (!write.isCurrent()) return;
    run.current = null;
    setStopping(false);
    setPhase("idle");
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setRows([]);
    setError(null);
    setFileProblems([]);
    // Satu karakter UTF-8 paling banyak empat byte, jadi berkas sebesar ini pasti melewati batas.
    if (file.size > MAX_IMPORT_CHARACTERS * 4) {
      setFileProblems(["Berkas terlalu besar. Bagi menjadi beberapa berkas."]);
      return;
    }
    const text = await file.text();
    // Dialog bisa ditutup selagi berkas dibaca; isinya tidak boleh terkirim sesudah itu.
    if (!mounted.current || !write.isCurrent()) return;
    const preview = previewConsultantImport(text);
    if (!preview.ok) {
      setFileProblems(
        preview.problems.map(({ line, message }) => (line ? `Baris ${line}: ${message}` : message)),
      );
      return;
    }
    const tracked = trackRows(preview.rows);
    setRows(tracked);
    await process(true, tracked);
  }

  /** Saat menyimpan, menutup berarti berhenti sesudah potongan ini, supaya hasilnya tetap terlihat. */
  function close() {
    if (phase !== "saving") return onClose();
    run.current = null;
    setStopping(true);
  }

  const busy = phase !== "idle";
  const ready = countOf(rows, "ready");
  const unchecked = countOf(rows, "unchecked");
  const saved = countOf(rows, "imported");
  const failed = rows.filter((row) => row.status === "failed");

  return (
    <Dialog title="Impor konsultan" onClose={close}>
      <p className="mb-3 text-sm text-ink-soft">
        Setiap baris membuat akun nonaktif beserta profilnya. Judul kolom dan kodenya sama dengan
        berkas Ekspor CSV.
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="Berkas CSV"
          disabled={busy}
          // Dikosongkan supaya berkas yang sama bisa dipilih lagi setelah diperbaiki.
          onClick={(event) => {
            event.currentTarget.value = "";
          }}
          onChange={choose}
          className="min-w-0 max-w-full flex-1 text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-control file:border file:border-line file:bg-surface file:px-4 file:font-medium"
        />
        <Button variant="secondary" onClick={() => downloadCsv(TEMPLATE, "template-konsultan.csv")}>
          Unduh template
        </Button>
      </div>

      {fileProblems.length > 0 && (
        <ul role="alert" className="mb-3 grid gap-1 text-sm text-danger">
          {fileProblems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {error}
          {saved > 0 && " Baris yang sudah masuk tetap tersimpan."}
        </p>
      )}
      {rows.length > 0 && (
        <p role="status" className="mb-3 text-sm">
          {phase === "checking" && `Memeriksa ${rows.length} baris… `}
          {phase === "saving" && (stopping ? "Berhenti setelah potongan ini… " : "Menyimpan… ")}
          <Summary rows={rows} />
        </p>
      )}
      {failed.length > 0 && (
        <section aria-label="Baris yang perlu diperbaiki">
          <ul className="max-h-60 overflow-y-auto rounded-control border border-line text-sm">
            {failed.slice(0, SHOWN_ISSUES).map((row) => (
              <li key={row.line} className="border-b border-line px-3 py-2 last:border-b-0">
                <strong>Baris {row.line}</strong>
                {row.issues.map(({ column, message }) => (
                  <span key={`${column} ${message}`} className="block text-ink-soft">
                    {column ? `${column}: ` : ""}
                    {message}
                  </span>
                ))}
              </li>
            ))}
          </ul>
          {failed.length > SHOWN_ISSUES && (
            <p className="mt-2 text-sm text-ink-soft">
              Menampilkan {SHOWN_ISSUES} dari {failed.length} baris.
            </p>
          )}
        </section>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={close} disabled={stopping}>
          {phase === "saving" ? "Hentikan" : "Tutup"}
        </Button>
        {!busy && unchecked > 0 && (
          <Button onClick={() => process(true, rows)}>Periksa lagi</Button>
        )}
        {ready > 0 && unchecked === 0 && phase !== "checking" && (
          <Button disabled={busy} onClick={() => process(false, rows)}>
            Impor {ready} konsultan
          </Button>
        )}
      </div>
    </Dialog>
  );
}

function Summary({ rows }: { rows: readonly TrackedRow[] }) {
  const parts = [
    [countOf(rows, "imported"), "masuk"],
    [countOf(rows, "ready"), "siap diimpor"],
    [countOf(rows, "exists"), "sudah ada"],
    [countOf(rows, "failed"), "perlu diperbaiki"],
    [countOf(rows, "unchecked"), "belum diperiksa"],
  ] as const;
  return parts
    .filter(([count]) => count > 0)
    .map(([count, label]) => `${count} ${label}`)
    .join(", ");
}
