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

type Phase = "idle" | "reading" | "checking" | "saving";
/** Baris yang tampil, terikat pada pemilihan berkasnya. `selection` berbeda setiap kali memilih. */
type Dataset = { selection: object; name: string; rows: TrackedRow[] };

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
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [fileProblems, setFileProblems] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * Pemilihan berkas yang berlaku. Berkas baru menggantinya, dan menutup dialog mengosongkannya;
   * jawaban atau bacaan milik pemilihan lain diabaikan. Ref, bukan state, supaya kejadian yang
   * datang sebelum layar digambar ulang pun memakai nilai terbaru.
   */
  const selected = useRef<object | null>(null);
  const saving = useRef(false);
  const stop = useRef(false);
  const write = useImportConsultants();
  useEffect(() => {
    return () => {
      selected.current = null;
    };
  }, []);

  /** Mengirim potongan satu per satu; hasil setiap potongan langsung tercatat di layar. */
  async function send(dryRun: boolean, { selection, name, rows }: Dataset) {
    const isCurrent = () => selected.current === selection && write.isCurrent();
    if (!isCurrent() || saving.current) return;
    saving.current = !dryRun;
    stop.current = false;
    setPhase(dryRun ? "checking" : "saving");
    setError(null);
    let current = rows;
    const wanted = rows.filter((row) => row.status === (dryRun ? "unchecked" : "ready"));
    let problem: string | null = null;
    try {
      for (let start = 0; start < wanted.length; start += CONSULTANT_IMPORT_CHUNK) {
        if (stop.current) break;
        const sent = wanted.slice(start, start + CONSULTANT_IMPORT_CHUNK);
        const data = sent.flatMap((row): ConsultantImportRow[] => (row.data ? [row.data] : []));
        const results = await write.send(dryRun, data);
        if (!isCurrent()) return;
        current = applyResults(current, sent, results);
        setDataset({ selection, name, rows: current });
      }
    } catch (cause) {
      problem = cause instanceof ApiError ? cause.message : "Sambungan terputus. Coba lagi.";
    } finally {
      if (!dryRun) saving.current = false;
    }
    if (!isCurrent()) return;
    setError(problem);
    setStopping(false);
    setPhase("idle");
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    // Selama menyimpan, berkas tidak bisa diganti: hasil yang sedang masuk harus tetap terlihat.
    if (!file || saving.current) return;
    const selection = {};
    selected.current = selection;
    setDataset(null);
    setError(null);
    setFileProblems([]);
    const fail = (problems: string[]) => {
      setFileProblems(problems);
      setPhase("idle");
    };
    // Satu karakter UTF-8 paling banyak empat byte, jadi berkas sebesar ini pasti melewati batas.
    if (file.size > MAX_IMPORT_CHARACTERS * 4)
      return fail(["Berkas terlalu besar. Bagi menjadi beberapa berkas."]);
    setPhase("reading");
    const text = await file.text().catch(() => null);
    // Berkas lain bisa dipilih, atau dialog ditutup, selagi berkas ini dibaca.
    if (selected.current !== selection || !write.isCurrent()) return;
    if (text === null) return fail(["Berkas tidak bisa dibaca. Pilih berkasnya lagi."]);
    const preview = previewConsultantImport(text);
    if (!preview.ok)
      return fail(
        preview.problems.map(({ line, message }) => (line ? `Baris ${line}: ${message}` : message)),
      );
    const next = { selection, name: file.name, rows: trackRows(preview.rows) };
    setDataset(next);
    await send(true, next);
  }

  /** Saat menyimpan, menutup berarti berhenti sesudah potongan ini, supaya hasilnya tetap terlihat. */
  function close() {
    if (!saving.current) return onClose();
    stop.current = true;
    setStopping(true);
  }

  const rows = dataset?.rows ?? [];
  const busy = phase !== "idle";
  const ready = countOf(rows, "ready");
  const unchecked = countOf(rows, "unchecked");
  const saved = countOf(rows, "imported");
  const failed = rows.filter((row) => row.status === "failed");
  const archived = rows.filter((row) => row.status === "archived");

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
          disabled={phase === "saving"}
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
      {phase === "reading" && (
        <p role="status" className="mb-3 text-sm">
          Membaca berkas…
        </p>
      )}
      {dataset && (
        <p role="status" className="mb-3 text-sm wrap-anywhere">
          <strong>{dataset.name}:</strong>{" "}
          {phase === "checking" && `Memeriksa ${rows.length} baris… `}
          {phase === "saving" && (stopping ? "Berhenti setelah potongan ini… " : "Menyimpan… ")}
          <Summary rows={rows} />
        </p>
      )}
      {archived.length > 0 && (
        <p className="mb-3 text-sm text-ink-soft">
          Konsultan terarsip tidak dipulihkan oleh impor: baris{" "}
          {archived
            .slice(0, SHOWN_ISSUES)
            .map(({ line }) => line)
            .join(", ")}
          {archived.length > SHOWN_ISSUES && ` dan ${archived.length - SHOWN_ISSUES} lainnya`}.
          Pulihkan lewat rinciannya bila perlu.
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
        {dataset && !busy && unchecked > 0 && (
          <Button onClick={() => send(true, dataset)}>Periksa lagi</Button>
        )}
        {dataset && ready > 0 && unchecked === 0 && phase !== "checking" && (
          <Button disabled={busy} onClick={() => send(false, dataset)}>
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
    [countOf(rows, "archived"), "terarsip"],
    [countOf(rows, "failed"), "perlu diperbaiki"],
    [countOf(rows, "unchecked"), "belum diperiksa"],
  ] as const;
  return parts
    .filter(([count]) => count > 0)
    .map(([count, label]) => `${count} ${label}`)
    .join(", ");
}
