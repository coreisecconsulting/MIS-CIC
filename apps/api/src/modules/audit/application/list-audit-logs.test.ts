import { auditLogQuerySchema } from "@cic/contracts";
import { describe, expect, it } from "vitest";
import {
  type AuditLogFilter,
  type AuditLogReader,
  createListAuditLogs,
  type StoredAuditEntry,
} from "./list-audit-logs";

const entry = (id: number): StoredAuditEntry => ({
  id,
  occurredAt: 1_000_000 + id,
  actorId: "u-1",
  actorName: "Admin Contoh",
  action: "session.started",
  entityType: "user",
  targetName: "Admin Contoh",
  metadataJson: null,
});

/** Pembaca palsu: mencatat filter dan mengembalikan baris yang sudah diurutkan sesuai arah. */
function reader(rows: StoredAuditEntry[]) {
  const calls: AuditLogFilter[] = [];
  const logs: AuditLogReader = {
    async list(filter) {
      calls.push(filter);
      return { entries: rows.slice(0, filter.limit), roleNames: new Map() };
    },
  };
  return { logs, calls };
}

const query = (input: Record<string, string>) => auditLogQuerySchema.parse(input);

describe("createListAuditLogs", () => {
  it("halaman pertama: terbaru lebih dulu, ada posisi untuk halaman lebih lama", async () => {
    const { logs, calls } = reader([entry(5), entry(4), entry(3)]);
    const page = await createListAuditLogs({ logs })(query({ pageSize: "10" }));
    expect(calls[0]).toEqual({ limit: 11 });
    expect(page.meta).toEqual({ pageSize: 10, newer: null, older: null });

    const { logs: more } = reader(Array.from({ length: 11 }, (_, i) => entry(20 - i)));
    const full = await createListAuditLogs({ logs: more })(query({ pageSize: "10" }));
    expect(full.data).toHaveLength(10);
    expect(full.meta.older).toBe(`${1_000_000 + 11}-11`);
    expect(full.meta.newer).toBeNull();
  });

  it("halaman lebih lama punya jalan kembali ke yang lebih baru", async () => {
    const { logs, calls } = reader([entry(3), entry(2)]);
    const page = await createListAuditLogs({ logs })(query({ before: "1000004-4" }));
    expect(calls[0]?.position).toEqual({
      direction: "older",
      cursor: { at: 1_000_004, id: 4 },
    });
    expect(page.meta).toEqual({ pageSize: 25, newer: "1000003-3", older: null });
  });

  it("halaman lebih baru dibalik supaya tetap terbaru lebih dulu", async () => {
    const { logs } = reader([entry(6), entry(7), entry(8)]);
    const page = await createListAuditLogs({ logs })(query({ pageSize: "10", after: "1000005-5" }));
    expect(page.data.map((row) => row.id)).toEqual(["1000008-8", "1000007-7", "1000006-6"]);
    expect(page.meta).toEqual({ pageSize: 10, newer: null, older: "1000006-6" });
  });

  it("mengubah tanggal WIB menjadi rentang waktu UTC", async () => {
    const { logs, calls } = reader([]);
    await createListAuditLogs({ logs })(
      query({ from: "2026-12-23", to: "2026-12-23", action: "session.denied", actor: "u-1" }),
    );
    expect(calls[0]).toMatchObject({
      action: "session.denied",
      actorId: "u-1",
      fromAt: Date.parse("2026-12-22T17:00:00Z"),
      toAt: Date.parse("2026-12-23T17:00:00Z") - 1,
    });
  });

  it("menampilkan pelaku kosong untuk tamu dan nama pengganti untuk akun yang hilang", async () => {
    const guest = { ...entry(1), actorId: null, actorName: null };
    const gone = { ...entry(2), actorName: null };
    const { logs } = reader([gone, guest]);
    const page = await createListAuditLogs({ logs })(query({}));
    expect(page.data.map((row) => row.actor)).toEqual([
      { id: "u-1", name: "Pengguna terhapus" },
      null,
    ]);
  });
});

describe("auditLogQuerySchema", () => {
  it.each([
    [{ pageSize: "30" }],
    [{ action: "user.deleted" }],
    [{ from: "23-12-2026" }],
    [{ before: "abc" }],
    [{ before: "1-1", after: "2-2" }],
    [{ from: "2026-12-24", to: "2026-12-23" }],
    [{ ipHash: "x" }],
  ])("menolak %j", (input) => {
    expect(auditLogQuerySchema.safeParse(input).success).toBe(false);
  });
});
