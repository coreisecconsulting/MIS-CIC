import { env } from "cloudflare:workers";
import {
  auditLogPageSchema,
  type CrmSettings,
  crmSettingsResponseSchema,
  EXPECTED_ACTOR_HEADER,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import {
  basic,
  created,
  customRole,
  errorOf,
  prepareClients,
  type Role,
  read,
  request,
  requestRacing,
} from "./client-api";

beforeEach(prepareClients);

const load = async (): Promise<CrmSettings> =>
  crmSettingsResponseSchema.parse(
    await (await request("super-admin", "GET", "/crm/settings")).json(),
  ).data;
const stage = async (key: string) => {
  const found = (await load()).stages.find((item) => item.key === key);
  if (!found) throw new Error(key);
  return found;
};
const column = async (key: string) => {
  const found = (await load()).columns.find((item) => item.key === key);
  if (!found) throw new Error(key);
  return found;
};
const patchStage = async (
  key: string,
  changes: Record<string, unknown>,
  role: Role = "super-admin",
) => {
  const { version, label, columnKey } = await stage(key);
  return request(role, "PATCH", `/crm/stages/${key}`, { version, label, columnKey, ...changes });
};
const order = (columns: { key: string; version: number }[], role: Role = "super-admin") =>
  request(role, "PUT", "/crm/column-order", {
    columns: columns.map(({ key, version }) => ({ key, version })),
  });
/** Yang tidak pernah boleh berubah lewat pengaturan. */
const fixed = async () =>
  (
    await env.DB.prepare(
      "SELECT id, key, client_status, portal_step_key, sort_order FROM crm_stages ORDER BY sort_order",
    ).all()
  ).results;
const audits = async () =>
  (
    await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action LIKE 'crm-%'").first<{
      n: number;
    }>()
  )?.n;
async function changesNothing(attempt: () => Promise<Response>) {
  const before = [await load(), await audits()];
  const response = await attempt();
  expect([await load(), await audits()]).toEqual(before);
  return response;
}

it("nama tahap berganti di mana-mana, tanpa mengubah kunci, status, atau riwayat", async () => {
  const { id } = await created("operations", basic());
  const before = await fixed();
  const response = await patchStage("lead_in", { label: "Prospek Baru" });
  expect(response.status).toBe(200);
  expect((await read("qa", id)).groups.origin?.stage).toEqual({
    key: "lead_in",
    label: "Prospek Baru",
  });
  expect(await fixed()).toEqual(before);
  const moved = await request("operations", "POST", `/clients/${id}/stage`, {
    version: 1,
    to: "qualification",
  });
  expect(moved.status).toBe(200);
  expect((await patchStage("lead_in", { label: "Lead masuk" })).status).toBe(200);
});

it("letak tahap dan nama kolom bisa diganti, dan tercatat", async () => {
  const count = Number(await audits());
  expect((await patchStage("assessment", { columnKey: "presentation" })).status).toBe(200);
  const { version } = await column("closing");
  const renamed = await request("super-admin", "PATCH", "/crm/columns/closing", {
    version,
    label: "Akad",
  });
  expect(renamed.status).toBe(200);
  expect([(await stage("assessment")).columnKey, (await column("closing")).label]).toEqual([
    "presentation",
    "Akad",
  ]);
  expect(await audits()).toBe(count + 2);
  const log = await request(
    "super-admin",
    "GET",
    "/admin/audit-logs?action=crm-stage.updated&pageSize=10",
  );
  expect(auditLogPageSchema.parse(await log.json()).data[0]?.details).toEqual([
    { label: "Nama", value: "IBC / Pre-Assessment" },
    { label: "Diubah", value: "Kolom papan" },
  ]);
});

it("urutan kolom diganti sekaligus, dan versi lama ditolak seluruhnya", async () => {
  const { columns } = await load();
  const reversed = columns.toReversed();
  expect((await order(reversed)).status).toBe(200);
  expect((await load()).columns.map(({ key }) => key)).toEqual(reversed.map(({ key }) => key));
  expect((await changesNothing(() => order(columns))).status).toBe(409);
  // Satu versi usang saja sudah cukup.
  const latest = (await load()).columns;
  const mixed = latest
    .toReversed()
    .map((item, index) => (index === 3 ? { ...item, version: 1 } : item));
  expect((await changesNothing(() => order(mixed))).status).toBe(409);
  expect((await order(latest.toReversed())).status).toBe(200);
});

it("tanpa perubahan nyata tidak menulis apa pun", async () => {
  expect((await changesNothing(() => patchStage("agreement", {}))).status).toBe(200);
  expect((await changesNothing(async () => order((await load()).columns))).status).toBe(200);
});

describe("diubah orang lain tepat sebelum tersimpan", () => {
  const bump = (table: string, key: string) =>
    env.DB.prepare(`UPDATE ${table} SET version = version + 1 WHERE key = ?`).bind(key);
  /** Menunggu permintaan yang didahului, lalu memastikan hanya perubahan lawannya yang tersisa. */
  async function loses(rival: D1PreparedStatement, method: string, path: string, body: unknown) {
    const before = await audits();
    const labels = ({ columns, stages }: CrmSettings) =>
      [...columns, ...stages].map(({ key, label }) => [key, label]);
    const names = labels(await load());
    const response = await requestRacing(rival, method, path, body, { role: "super-admin" });
    expect(response.status).toBe(409);
    expect(await audits()).toBe(before);
    return { before: names, after: labels(await load()) };
  }

  it("nama tahap dan nama kolom", async () => {
    const { version, columnKey } = await stage("agreement");
    const one = await loses(bump("crm_stages", "agreement"), "PATCH", "/crm/stages/agreement", {
      version,
      label: "Kalah Cepat",
      columnKey,
    });
    expect(one.after).toEqual(one.before);
    const two = await loses(bump("crm_board_columns", "new"), "PATCH", "/crm/columns/new", {
      version: (await column("new")).version,
      label: "Kalah Cepat",
    });
    expect(two.after).toEqual(two.before);
  });

  it("nama yang sama dipakai tahap lain di saat bersamaan", async () => {
    const { version, columnKey } = await stage("agreement");
    const rival = env.DB.prepare(
      "UPDATE crm_stages SET label = 'Nama Rebutan' WHERE key = 'engagement'",
    );
    const { after } = await loses(rival, "PATCH", "/crm/stages/agreement", {
      version,
      label: "nama rebutan",
      columnKey,
    });
    expect(after.filter(([, label]) => /nama rebutan/i.test(String(label)))).toHaveLength(1);
    await env.DB.prepare(
      "UPDATE crm_stages SET label = 'Pendampingan' WHERE key = 'engagement'",
    ).run();
  });

  it("nama yang sama dipakai kolom lain di saat bersamaan", async () => {
    const rival = env.DB.prepare(
      "UPDATE crm_board_columns SET label = 'Kolom Rebutan' WHERE key = 'consultation'",
    );
    const { after } = await loses(rival, "PATCH", "/crm/columns/new", {
      version: (await column("new")).version,
      label: "kolom rebutan",
    });
    expect(after.filter(([, label]) => /kolom rebutan/i.test(String(label)))).toHaveLength(1);
    await env.DB.prepare(
      "UPDATE crm_board_columns SET label = 'Konsultasi' WHERE key = 'consultation'",
    ).run();
  });

  it("urutan kolom", async () => {
    const { columns } = await load();
    const wanted = columns.toReversed().map(({ key, version }) => ({ key, version }));
    const { before, after } = await loses(
      bump("crm_board_columns", "closing"),
      "PUT",
      "/crm/column-order",
      {
        columns: wanted,
      },
    );
    expect(after).toEqual(before);
  });
});

describe("yang ditolak", () => {
  it.each([
    ["nama tahap lain, beda huruf besar", { label: " AKAD PROYEK " }, "label"],
    ["nama tahap lain, spasi ganda", { label: "Akad  proyek" }, "label"],
    ["nama tahap lain, spasi khusus", { label: "Akad\u00a0proyek" }, "label"],
    ["nama tahap lain, huruf lebar", { label: "Ａkad proyek" }, "label"],
    ["huruf kosong", { label: "\u3164\u3164" }, "label"],
    ["nama terlalu pendek", { label: "a" }, "label"],
    ["karakter tak terlihat", { label: "Ko\u200bpi" }, "label"],
    ["tanpa kolom", { columnKey: null }, "columnKey"],
    ["kolom yang tidak ada", { columnKey: "tidak-ada" }, "columnKey"],
    ["status", { status: "lost" }, "status"],
    ["urutan tahap", { sortOrder: 1 }, "sortOrder"],
    ["kunci", { key: "lost" }, "key"],
  ])("%s", async (_, changes, field) => {
    const response = await changesNothing(() => patchStage("engagement", changes));
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
  });

  it("tahap akhir diberi kolom papan", async () => {
    for (const key of ["completed", "lost"])
      expect((await changesNothing(() => patchStage(key, { columnKey: "new" }))).status).toBe(400);
  });

  it("versi usang dan yang tidak ada", async () => {
    await patchStage("follow_up", { label: "Follow up awal" });
    expect(
      (await changesNothing(() => patchStage("follow_up", { label: "Lain", version: 1 }))).status,
    ).toBe(409);
    await patchStage("follow_up", { label: "Follow up" });
    const missing = { version: 1, label: "Baru", columnKey: "new" };
    expect((await request("super-admin", "PATCH", "/crm/stages/tidak-ada", missing)).status).toBe(
      404,
    );
    const body = { version: 1, label: "Baru" };
    expect((await request("super-admin", "PATCH", "/crm/columns/tidak-ada", body)).status).toBe(
      404,
    );
  });

  it("urutan yang kurang, ganda, atau memuat kolom lain", async () => {
    const { columns } = await load();
    const [first, second, ...rest] = columns;
    if (!first || !second) throw new Error("Kolom tidak ada");
    for (const wrong of [
      [first, ...rest],
      [first, first, ...rest],
      [{ key: "lain", version: 1 }, second, ...rest],
    ])
      expect((await changesNothing(() => order(wrong))).status).toBe(400);
  });

  it.each(["management", "operations", "qa", "marketing", "consultant"] as const)(
    "%s",
    async (role) => {
      const { columns } = await load();
      const attempts = [
        () => request(role, "GET", "/crm/settings"),
        () => patchStage("agreement", { label: "Diam-diam" }, role),
        () => request(role, "PATCH", "/crm/columns/new", { version: 1, label: "Diam-diam" }),
        () => order(columns.toReversed(), role),
      ];
      for (const attempt of attempts) expect((await changesNothing(attempt)).status).toBe(403);
    },
  );

  it("cakupan own, dan akun yang berganti", async () => {
    const role = await customRole({ "crm-stages.manage": "own" });
    expect((await request(role, "GET", "/crm/settings")).status).toBe(403);
    const { version } = await column("new");
    const response = await changesNothing(() =>
      request(
        "super-admin",
        "PATCH",
        "/crm/columns/new",
        { version, label: "Lain" },
        { [EXPECTED_ACTOR_HEADER]: "qa" },
      ),
    );
    expect(response.status).toBe(409);
  });
});
