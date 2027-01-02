import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  memberImportResponseSchema,
  userImportResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import type { SessionActor } from "../src/kernel/actor";
import { createImportMembers } from "../src/modules/identity/application/import-accounts";
import {
  D1AccountImportStore,
  MEMBER_IMPORT,
} from "../src/modules/identity/infrastructure/d1-account-import-store";
import { addUser, clearIdentity } from "./fixtures";

const admin: SessionActor = {
  userId: "admin-impor",
  name: "Pengelola",
  realm: "internal",
  permissions: new Map([
    ["members.manage", "all"],
    ["users.manage", "all"],
  ]),
};
const PATHS = { member: "/api/v1/members/import", user: "/api/v1/admin/users/import" };
type Kind = keyof typeof PATHS;
const ROW = {
  member: (email: string) => ({ name: "Nama Contoh", email }),
  user: (email: string) => ({ name: "Nama Contoh", email, roles: ["operations", "qa"] }),
};

const post = (
  kind: Kind,
  rows: unknown[],
  { dryRun = false, actor = admin as SessionActor | null, bindings = {} as object } = {},
) =>
  createApp({ resolveActor: async () => actor }).request(
    PATHS[kind],
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "same-origin",
        [EXPECTED_ACTOR_HEADER]: actor?.userId ?? "",
      },
      body: JSON.stringify({ dryRun, rows }),
    },
    { ...env, ...bindings } as Env,
  );
const send = async (kind: Kind, rows: unknown[], dryRun = false) => {
  const schema = kind === "member" ? memberImportResponseSchema : userImportResponseSchema;
  const response = await post(kind, rows, { dryRun });
  expect(response.status, await response.clone().text()).toBe(200);
  return schema.parse(await response.json()).data.map(({ status }) => status);
};
const accounts = async () =>
  (
    await env.DB.prepare(
      `SELECT u.realm, u.email, u.status, u.disabled_reason AS reason, u.google_sub AS google,
         (SELECT group_concat(role_id) FROM (SELECT role_id FROM user_roles
           WHERE user_id = u.id ORDER BY role_id)) AS roles,
         (SELECT COUNT(*) FROM members WHERE user_id = u.id) AS profiles,
         (SELECT COUNT(*) FROM consent_records WHERE user_id = u.id) AS consents,
         (SELECT COUNT(*) FROM sessions WHERE user_id = u.id) AS sessions
       FROM users u WHERE u.id <> 'admin-impor' ORDER BY u.email`,
    ).all()
  ).results;
const audits = (action: string) =>
  env.DB.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action = ?").bind(action).first("n");

beforeEach(async () => {
  await env.DB.batch(
    ["service_case_history", "service_cases", "members", "consent_records"].map((table) =>
      env.DB.prepare(`DELETE FROM ${table}`),
    ),
  );
  await clearIdentity();
  await addUser({ id: admin.userId });
});

describe("impor akun", () => {
  it("Member masuk nonaktif menunggu persetujuannya sendiri, tanpa consent, Google, atau sesi", async () => {
    expect(await send("member", [ROW.member(" Ani@Contoh.test ")])).toEqual(["imported"]);
    expect(await accounts()).toEqual([
      {
        realm: "member",
        email: "ani@contoh.test",
        status: "disabled",
        reason: "persetujuan-member-belum-ada",
        google: null,
        roles: "role-member",
        profiles: 1,
        consents: 0,
        sessions: 0,
      },
    ]);
    expect(await audits("member.created")).toBe(1);
    expect(await audits("member.imported")).toBe(1);
  });

  it("User masuk nonaktif dengan peran yang disebut saja", async () => {
    expect(await send("user", [ROW.user("budi@contoh.test")])).toEqual(["imported"]);
    expect(await accounts()).toMatchObject([
      {
        realm: "internal",
        status: "disabled",
        reason: "belum-diaktifkan",
        google: null,
        roles: "role-operations,role-qa",
        profiles: 0,
        sessions: 0,
      },
    ]);
    expect(await audits("user.created")).toBe(1);
  });

  it.each(["super_admin", "super-admin", "role-super-admin", "consultant", "member"])(
    "peran %s tidak bisa diberikan lewat impor",
    async (role) => {
      const row = { ...ROW.user("budi@contoh.test"), roles: [role] };
      expect((await post("user", [row])).status).toBe(400);
      expect(await accounts()).toEqual([]);
    },
  );

  it.each(["member", "user"] as const)(
    "%s: kiriman ulang dilewati, dan email di jenis akun lain ditolak tanpa mengubahnya",
    async (kind) => {
      const other = kind === "member" ? "user" : "member";
      await send(kind, [ROW[kind]("ani@contoh.test")]);
      await send(other, [ROW[other]("lain@contoh.test")]);
      const before = await accounts();
      const rows = [
        { ...ROW[kind]("ANI@contoh.test"), name: "Nama Berbeda" },
        ROW[kind]("lain@contoh.test"),
        ROW[kind]("baru@contoh.test"),
      ];
      expect(await send(kind, rows)).toEqual(["exists", "failed", "ready"]);
      expect(await accounts()).toEqual(before);
      const text = await (await post(kind, rows)).text();
      expect(text).not.toMatch(/internal|Tim Pusat|realm/i);
    },
  );

  it.each(["member", "user"] as const)(
    "%s: pemeriksaan dan pengulangan tidak menyimpan",
    async (kind) => {
      expect(await send(kind, [ROW[kind]("ani@contoh.test")], true)).toEqual(["ready"]);
      expect(
        await send(kind, [ROW[kind]("ani@contoh.test"), ROW[kind]("Ani@contoh.test")]),
      ).toEqual(["ready", "failed"]);
      expect(await accounts()).toEqual([]);
      expect(await audits(`${kind}.import-checked`)).toBe(2);
    },
  );

  it("dua impor bersamaan menghasilkan satu akun", async () => {
    const store = new D1AccountImportStore(env.DB, MEMBER_IMPORT);
    const save = store.createMany.bind(store);
    vi.spyOn(store, "createMany").mockImplementationOnce(async (...input) => {
      await send("member", [ROW.member("ani@contoh.test")]);
      return save(...input);
    });
    const run = createImportMembers({ store, newId: () => crypto.randomUUID(), now: () => 1 });
    const rows = [ROW.member("ani@contoh.test")];
    expect((await run(admin, { dryRun: false, rows })).map(({ status }) => status)).toEqual([
      "exists",
    ]);
    expect(await accounts()).toHaveLength(1);
  });

  it.each(["member", "user"] as const)(
    "%s: audit gagal membatalkan seluruh potongan",
    async (kind) => {
      await env.DB.prepare(
        `CREATE TRIGGER audit_impor BEFORE INSERT ON audit_logs WHEN NEW.action = '${kind}.imported'
       BEGIN SELECT RAISE(ABORT, 'uji'); END`,
      ).run();
      try {
        expect((await post(kind, [ROW[kind]("ani@contoh.test")])).status).toBe(500);
      } finally {
        await env.DB.exec("DROP TRIGGER audit_impor");
      }
      expect(await accounts()).toEqual([]);
    },
  );

  it.each(["member", "user"] as const)(
    "%s: izin, isian ketat, dan tertutup di lingkungan yang tidak dikenal",
    async (kind) => {
      const rows = [ROW[kind]("ani@contoh.test")];
      const other = kind === "member" ? "users.manage" : "members.manage";
      expect((await post(kind, rows, { actor: null })).status).toBe(401);
      for (const permissions of [new Map([[other, "all"]] as const), new Map()])
        expect((await post(kind, rows, { actor: { ...admin, permissions } })).status).toBe(403);
      expect((await post(kind, rows, { actor: { ...admin, realm: "member" } })).status).toBe(403);
      for (const extra of [{ status: "active" }, { consent: true }, { googleSub: "x" }])
        expect((await post(kind, [{ ...rows[0], ...extra }])).status).toBe(400);
      const closed = await post(kind, rows, { bindings: { APP_ENV: "staging" } });
      expect(closed.status).toBe(403);
      expect(await closed.text()).toContain("Impor massal");
      expect(await accounts()).toEqual([]);
    },
  );
});
