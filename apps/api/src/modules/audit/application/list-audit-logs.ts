import type { AuditEntry, AuditLogPage, AuditLogQuery } from "@cic/contracts";
import { auditDetails } from "../domain/audit-details";

/** Posisi dalam urutan terbaru lebih dulu: waktu kejadian, lalu nomor catatan. */
export type AuditCursor = { at: number; id: number };

export type AuditLogFilter = {
  /** Jumlah baris yang diambil. */
  limit: number;
  action?: string;
  actorId?: string;
  fromAt?: number;
  toAt?: number;
  /** `older`: urut terbaru lebih dulu setelah posisi. `newer`: urut terlama lebih dulu sebelum posisi. */
  position?: { direction: "older" | "newer"; cursor: AuditCursor };
};

export type StoredAuditEntry = {
  id: number;
  occurredAt: number;
  actorId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  targetName: string | null;
  metadataJson: string | null;
};

export interface AuditLogReader {
  list(filter: AuditLogFilter): Promise<{
    entries: StoredAuditEntry[];
    roleNames: ReadonlyMap<string, string>;
  }>;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Awal hari WIB dalam epoch ms UTC. Tanggal sudah diperiksa formatnya oleh kontrak. */
function startOfWibDay(day: string): number {
  return Date.parse(`${day}T00:00:00Z`) - WIB_OFFSET_MS;
}

function parseCursor(value: string): AuditCursor {
  const [at = "0", id = "0"] = value.split("-");
  return { at: Number(at), id: Number(id) };
}

const cursorOf = (entry: StoredAuditEntry) => `${entry.occurredAt}-${entry.id}`;

function present(entry: StoredAuditEntry, roleNames: ReadonlyMap<string, string>): AuditEntry {
  return {
    id: cursorOf(entry),
    occurredAt: new Date(entry.occurredAt).toISOString(),
    actor: entry.actorId
      ? { id: entry.actorId, name: entry.actorName ?? "Pengguna terhapus" }
      : null,
    action: entry.action,
    target: { type: entry.entityType, name: entry.targetName },
    details: auditDetails(entry.action, entry.metadataJson, roleNames),
  };
}

/**
 * Riwayat Aktivitas, terbaru lebih dulu. Halaman memakai posisi, bukan nomor halaman, supaya tidak
 * perlu menghitung seluruh catatan dan halaman tidak bergeser saat ada catatan baru.
 */
export function createListAuditLogs(deps: { logs: AuditLogReader }) {
  return async (query: AuditLogQuery): Promise<AuditLogPage> => {
    const position = query.before
      ? { direction: "older" as const, cursor: parseCursor(query.before) }
      : query.after
        ? { direction: "newer" as const, cursor: parseCursor(query.after) }
        : undefined;
    const filter: AuditLogFilter = { limit: query.pageSize + 1 };
    if (query.action !== "all") filter.action = query.action;
    if (query.actor) filter.actorId = query.actor;
    if (query.from) filter.fromAt = startOfWibDay(query.from);
    if (query.to) filter.toAt = startOfWibDay(query.to) + DAY_MS - 1;
    if (position) filter.position = position;

    const { entries, roleNames } = await deps.logs.list(filter);
    const hasMore = entries.length > query.pageSize;
    const page = entries.slice(0, query.pageSize);
    // Arah "lebih baru" dibaca dari yang terlama, lalu dibalik supaya tetap terbaru lebih dulu.
    if (position?.direction === "newer") page.reverse();

    const first = page[0];
    const last = page.at(-1);
    const newer =
      position?.direction === "newer"
        ? hasMore && first
          ? cursorOf(first)
          : null
        : position && first
          ? cursorOf(first)
          : null;
    const older =
      position?.direction === "newer"
        ? last
          ? cursorOf(last)
          : null
        : hasMore && last
          ? cursorOf(last)
          : null;

    return {
      data: page.map((entry) => present(entry, roleNames)),
      meta: { pageSize: query.pageSize, newer, older },
    };
  };
}
