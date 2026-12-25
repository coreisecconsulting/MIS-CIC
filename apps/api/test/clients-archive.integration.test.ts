import { env } from "cloudflare:workers";
import { clientVersionResponseSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import {
  auditOf,
  basic,
  changesNothing,
  created,
  customRole,
  full,
  move,
  patch,
  prepareClients,
  request,
  requestRacing,
  rowOf,
  setArchived,
  stateOf,
} from "./client-api";

beforeEach(prepareClients);

describe("arsip dan pulihkan", () => {
  it("menyembunyikan klien tanpa menyentuh data, tahap, atau riwayatnya", async () => {
    const id = await full();
    await move(id, "stage-lead-in", "stage-follow-up");
    const before = await stateOf(id);
    const archived = await setArchived("operations", id, "archive");
    expect(clientVersionResponseSchema.parse(await archived.json()).data).toEqual({ version: 2 });
    const during = await rowOf(id);
    expect(during.archived_at).toEqual(expect.any(Number));
    expect(
      (await changesNothing(id, () => patch("operations", id, { businessName: "X y", version: 2 })))
        .status,
    ).toBe(422);
    expect(
      (await changesNothing(id, () => setArchived("operations", id, "archive", 2))).status,
    ).toBe(422);

    expect((await setArchived("super-admin", id, "restore", 2)).status).toBe(200);
    const after = await stateOf(id);
    expect(after.row).toEqual({ ...before.row, version: 3, updated_at: after.row.updated_at });
    expect(after.history).toEqual(before.history);
    expect(after.audit.map(({ action, actor, metadata }) => [action, actor, metadata])).toEqual([
      ["client.archived", "operations", null],
      ["client.restored", "super-admin", null],
    ]);
    expect(
      (await changesNothing(id, () => setArchived("operations", id, "restore", 3))).status,
    ).toBe(422);
  });

  it.each(["archive", "restore"] as const)(
    "%s: perubahan orang lain tepat sebelumnya tidak tertimpa",
    async (action) => {
      const id = await full();
      if (action === "restore") await setArchived("operations", id, "archive");
      const { version, archived_at: archivedAt } = await rowOf(id);
      const audits = (await auditOf(id)).length;
      const rival = env.DB.prepare(
        "UPDATE clients SET owner_position = 'Menang', version = version + 1 WHERE id = ?",
      ).bind(id);
      const response = await requestRacing(rival, "POST", `/clients/${id}/${action}`, { version });
      expect(response.status).toBe(409);
      expect(await rowOf(id)).toMatchObject({
        owner_position: "Menang",
        archived_at: archivedAt,
        version: version + 1,
      });
      expect(await auditOf(id)).toHaveLength(audits);
    },
  );

  it("berpindah antara daftar aktif dan arsip", async () => {
    const mark = `uji${crypto.randomUUID().slice(0, 8)}`;
    const { id } = await created("operations", basic({ businessName: mark }));
    const total = async (archive: string) => {
      const response = await request("qa", "POST", "/clients/search", { q: mark, archive });
      return ((await response.json()) as { meta: { total: number } }).meta.total;
    };
    expect([await total("active"), await total("archived")]).toEqual([1, 0]);
    await setArchived("operations", id, "archive");
    expect([await total("active"), await total("archived")]).toEqual([0, 1]);
    await setArchived("operations", id, "restore", 2);
    expect([await total("active"), await total("archived")]).toEqual([1, 0]);
  });

  it.each(["management", "marketing", "qa", "consultant"] as const)("%s ditolak", async (role) => {
    const id = await full();
    for (const action of ["archive", "restore"] as const)
      expect((await changesNothing(id, () => setArchived(role, id, action))).status).toBe(403);
  });

  it.each([
    ["arsip bercakupan own", { "clients.read": "all", "clients.archive": "own" }],
    ["arsip tanpa melihat", { "clients.archive": "all" }],
  ] as [string, Record<string, "all" | "own">][])("%s ditolak", async (_, grants) => {
    const role = await customRole(grants);
    const id = await full();
    expect((await changesNothing(id, () => setArchived(role, id, "archive"))).status).toBe(403);
  });

  it("isian lain di permintaan arsip ditolak", async () => {
    const id = await full();
    const response = await changesNothing(id, () =>
      request("operations", "POST", `/clients/${id}/archive`, { version: 1, archivedAt: 5 }),
    );
    expect(response.status).toBe(400);
  });
});
