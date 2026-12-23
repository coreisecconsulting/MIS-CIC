import { env } from "cloudflare:workers";
import { auditLogPageSchema, errorResponseSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { addUser, admin, clearIdentity } from "./fixtures";

const LOGS = "/api/v1/admin/audit-logs";
const app = createApp({ resolveActor: async () => admin });
const get = (path: string, target = app) => target.request(path, {}, env);
const pageOf = async (path: string) => {
  const response = await get(path);
  expect(response.status).toBe(200);
  return auditLogPageSchema.parse(await response.json());
};

/** 23 Desember 2026 pukul 10.00 WIB. */
const T = Date.parse("2026-12-23T03:00:00Z");

type Entry = {
  at: number;
  actor?: string | null;
  action?: string;
  entityType?: string;
  entityId?: string | null;
  metadata?: unknown;
};

async function addEntries(entries: Entry[]) {
  await env.DB.batch(
    entries.map((entry) =>
      env.DB.prepare(
        `INSERT INTO audit_logs
           (occurred_at, actor_user_id, action, entity_type, entity_id, metadata_json, request_id, ip_hash)
         VALUES (?, ?, ?, ?, ?, ?, 'permintaan-rahasia', 'hash-ip-rahasia')`,
      ).bind(
        entry.at,
        entry.actor === undefined ? admin.userId : entry.actor,
        entry.action ?? "session.started",
        entry.entityType ?? "user",
        entry.entityId === undefined ? admin.userId : entry.entityId,
        entry.metadata === undefined ? null : JSON.stringify(entry.metadata),
      ),
    ),
  );
}

beforeEach(async () => {
  await env.DB.exec("DELETE FROM master_options");
  await clearIdentity();
  await addUser({ id: admin.userId });
  await addUser({ id: "user-lain" });
});

describe("riwayat aktivitas", () => {
  it("menampilkan catatan terbaru lebih dulu dengan nama pelaku dan data", async () => {
    await addEntries([
      { at: T, action: "session.started" },
      {
        at: T + 1000,
        action: "user.updated",
        entityId: "user-lain",
        metadata: { roleIds: ["role-super-admin"], status: "disabled" },
      },
    ]);
    const response = await get(LOGS);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const page = auditLogPageSchema.parse(await response.json());
    expect(page.data.map((row) => row.action)).toEqual(["user.updated", "session.started"]);
    expect(page.data[0]).toMatchObject({
      occurredAt: new Date(T + 1000).toISOString(),
      actor: { id: admin.userId, name: `Nama ${admin.userId}` },
      target: { type: "user", name: "Nama user-lain" },
      details: [
        { label: "Peran", value: "Super Admin" },
        { label: "Status", value: "Nonaktif" },
      ],
    });
    expect(page.meta).toEqual({ pageSize: 25, newer: null, older: null });
  });

  it("tidak mengirim hash IP, nomor permintaan, atau metadata yang tidak terdaftar", async () => {
    await addEntries([
      {
        at: T,
        actor: null,
        action: "session.denied",
        entityId: null,
        metadata: { reason: "belum-terdaftar", email: "tamu@contoh.test", token: "token-rahasia" },
      },
      { at: T + 1, action: "client.viewed", metadata: { phone: "+620000000000" } },
    ]);
    const text = await (await get(LOGS)).text();
    for (const secret of [
      "hash-ip-rahasia",
      "permintaan-rahasia",
      "tamu@contoh.test",
      "token-rahasia",
      "+620000000000",
      "ipHash",
      "requestId",
      "metadata",
    ]) {
      expect(text).not.toContain(secret);
    }
    const page = auditLogPageSchema.parse(JSON.parse(text));
    expect(page.data[1]).toMatchObject({
      actor: null,
      action: "session.denied",
      target: { type: "user", name: null },
      details: [{ label: "Alasan", value: "Email belum terdaftar" }],
    });
    expect(page.data[0]?.details).toEqual([]);
  });

  it("menyaring jenis kejadian, pelaku, dan tanggal WIB", async () => {
    await addEntries([
      { at: Date.parse("2026-12-22T16:59:59Z"), action: "session.started" }, // 22 Des 23.59 WIB
      { at: Date.parse("2026-12-22T17:00:00Z"), action: "session.started" }, // 23 Des 00.00 WIB
      { at: T, action: "session.revoked", actor: "user-lain", entityId: "user-lain" },
      { at: Date.parse("2026-12-23T16:59:59Z"), action: "session.started" }, // 23 Des 23.59 WIB
      { at: Date.parse("2026-12-23T17:00:00Z"), action: "session.started" }, // 24 Des 00.00 WIB
    ]);
    const day = await pageOf(`${LOGS}?from=2026-12-23&to=2026-12-23`);
    expect(day.data).toHaveLength(3);
    const started = await pageOf(`${LOGS}?action=session.started&from=2026-12-23&to=2026-12-23`);
    expect(started.data).toHaveLength(2);
    const byActor = await pageOf(`${LOGS}?actor=user-lain`);
    expect(byActor.data.map((row) => row.action)).toEqual(["session.revoked"]);
  });

  it("berpindah halaman ke yang lebih lama dan kembali, tanpa bergeser saat ada catatan baru", async () => {
    await addEntries(Array.from({ length: 25 }, (_, i) => ({ at: T + i })));
    const first = await pageOf(`${LOGS}?pageSize=10`);
    expect(first.meta.newer).toBeNull();
    const second = await pageOf(`${LOGS}?pageSize=10&before=${first.meta.older}`);
    await addEntries([{ at: T + 100 }]);
    const third = await pageOf(`${LOGS}?pageSize=10&before=${second.meta.older}`);
    expect(third.data).toHaveLength(5);
    expect(third.meta.older).toBeNull();

    const back = await pageOf(`${LOGS}?pageSize=10&after=${third.meta.newer}`);
    expect(back.data.map((row) => row.id)).toEqual(second.data.map((row) => row.id));
    const top = await pageOf(`${LOGS}?pageSize=10&after=${back.meta.newer}`);
    expect(top.data.map((row) => row.id)).toEqual(first.data.map((row) => row.id));
    // Catatan baru terlihat sebagai halaman yang lebih baru lagi.
    expect(top.meta.newer).not.toBeNull();

    const ids = [...first.data, ...second.data, ...third.data].map((row) => row.id);
    expect(new Set(ids).size).toBe(25);
  });

  it("menjelaskan isian yang salah", async () => {
    const response = await get(`${LOGS}?pageSize=30&from=23-12-2026&ipHash=1`);
    expect(response.status).toBe(400);
    const { fields } = errorResponseSchema.parse(await response.json()).error;
    expect(Object.keys(fields ?? {})).toEqual(
      expect.arrayContaining(["pageSize", "from", "ipHash"]),
    );
  });

  it("menolak yang belum login dan yang tidak punya izin", async () => {
    const signedOut = createApp({ resolveActor: async () => null });
    expect((await get(LOGS, signedOut)).status).toBe(401);
    const withoutAudit = createApp({
      resolveActor: async () => ({
        ...admin,
        permissions: new Map([
          ["users.manage", "all"],
          ["master-data.manage", "all"],
        ]),
      }),
    });
    expect((await get(LOGS, withoutAudit)).status).toBe(403);
  });

  it("tidak punya route untuk mengubah atau menghapus catatan", async () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const response = await app.request(
        `${LOGS}/1`,
        { method, headers: { "Sec-Fetch-Site": "same-origin" } },
        env,
      );
      expect(response.status).toBe(404);
    }
  });

  it("izin hanya diberikan ke Super Admin", async () => {
    const { results } = await env.DB.prepare(
      "SELECT role_id, scope FROM role_permissions WHERE permission_key = 'audit-logs.read'",
    ).all();
    expect(results).toEqual([{ role_id: "role-super-admin", scope: "all" }]);
  });

  it("memakai index untuk setiap filter", async () => {
    const plan = async (where: string) => {
      const { results } = await env.DB.prepare(
        `EXPLAIN QUERY PLAN SELECT a.id FROM audit_logs a ${where}
         ORDER BY a.occurred_at DESC, a.id DESC LIMIT 26`,
      ).all<{ detail: string }>();
      return results.map((row) => row.detail).join(" | ");
    };
    expect(await plan("")).toContain("ix_audit_time");
    expect(await plan("WHERE a.action = 'session.started'")).toContain("ix_audit_action");
    expect(await plan("WHERE a.actor_user_id = 'u'")).toContain("ix_audit_actor");
    expect(await plan("WHERE (a.occurred_at, a.id) < (1, 1)")).toContain("ix_audit_time");
    expect(await plan("")).not.toContain("TEMP B-TREE");
  });
});
