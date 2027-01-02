import { auditActionSchema } from "@cic/contracts";
import { X } from "lucide-react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { FilterSelect } from "@/components/atoms/Select";
import { PageHeader } from "@/components/molecules/PageHeader";
import { Toolbar } from "@/components/organisms/Toolbar";
import { useAuditLogs } from "./api";
import { AuditTable } from "./components/AuditTable";
import { actionLabels } from "./labels";

const actions = [
  { value: "", label: "Semua kejadian" },
  ...auditActionSchema.options.map((action) => ({ value: action, label: actionLabels[action] })),
];
const FILTERS = ["action", "actor", "from", "to", "pageSize"] as const;
const POSITION = ["before", "after"] as const;
/** Nomor halaman hanya untuk ditampilkan; posisinya tetap ditentukan `before` dan `after`. */
const PAGE = "page";

function pageOf(written: string | null, paged: boolean, isNewer: boolean): number | null {
  if (!paged) return 1;
  if (written && /^[1-9]\d{0,5}$/.test(written)) return Number(written);
  return isNewer ? 1 : null;
}

export default function AuditLogsPage() {
  const [search, setSearch] = useSearchParams();
  // Hanya parameter yang dikenal API yang dikirim; yang lain di alamat diabaikan.
  const sent = new URLSearchParams();
  for (const key of [...FILTERS, ...POSITION]) {
    const value = search.get(key);
    if (value) sent.set(key, value);
  }
  const logs = useAuditLogs(sent.toString());
  const actorId = search.get("actor");
  const actorName = logs.data?.data.find((entry) => entry.actor?.id === actorId)?.actor?.name;

  const paged = POSITION.some((key) => search.has(key));
  /** Null bila alamatnya menunjuk posisi tanpa nomor, jadi nomornya tidak ditebak. */
  const page = pageOf(search.get(PAGE), paged, search.has("after"));

  /** Filter baru selalu kembali ke catatan terbaru. */
  function update(changes: Partial<Record<(typeof FILTERS)[number], string>>) {
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        for (const key of [...POSITION, PAGE]) next.delete(key);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  function move(direction: "before" | "after" | "latest", cursor?: string) {
    setSearch((current) => {
      const next = new URLSearchParams(current);
      for (const key of [...POSITION, PAGE]) next.delete(key);
      if (direction !== "latest" && cursor) {
        next.set(direction, cursor);
        const target = page === null ? 0 : page + (direction === "before" ? 1 : -1);
        if (target > 1) next.set(PAGE, String(target));
      }
      return next;
    });
  }

  return (
    <>
      <PageHeader
        title="Riwayat Aktivitas"
        description="Catatan siapa melakukan apa dan kapan. Hanya bisa dibaca; catatan tidak bisa diubah atau dihapus."
      />
      <Toolbar>
        <FilterSelect
          label="Jenis kejadian"
          value={search.get("action") ?? ""}
          choices={actions}
          onChange={(action) => update({ action })}
        />
        <span className="inline-flex items-center gap-2 text-sm">
          <span aria-hidden="true">Dari</span>
          <Input
            type="date"
            aria-label="Dari tanggal (WIB)"
            value={search.get("from") ?? ""}
            onChange={(event) => update({ from: event.target.value })}
          />
        </span>
        <span className="inline-flex items-center gap-2 text-sm">
          <span aria-hidden="true">Sampai</span>
          <Input
            type="date"
            aria-label="Sampai tanggal (WIB)"
            value={search.get("to") ?? ""}
            onChange={(event) => update({ to: event.target.value })}
          />
        </span>
        {actorId && (
          <Button variant="secondary" size="sm" onClick={() => update({ actor: "" })}>
            Pelaku: {actorName ?? "terpilih"}
            <X aria-hidden="true" className="size-4" />
            <span className="sr-only">, hapus filter pelaku</span>
          </Button>
        )}
      </Toolbar>
      <AuditTable
        query={logs}
        paged={paged}
        page={page}
        onPageSizeChange={(pageSize) => update({ pageSize: pageSize === "25" ? "" : pageSize })}
        onActor={(actor) => update({ actor })}
        onMove={move}
      />
    </>
  );
}
