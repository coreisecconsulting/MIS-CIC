import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { beforeEach, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { SessionActor } from "../src/kernel/actor";
import { uuidV7 } from "../src/kernel/uuid-v7";
import { createMemberRegistration } from "../src/modules/identity/application/member-registration";
import { D1MemberRegistration } from "../src/modules/identity/infrastructure/d1-member-registration";
import { addUser, clearIdentity } from "./fixtures";

const admin: SessionActor = {
  userId: "registration-admin",
  name: "Pengelola",
  realm: "internal",
  permissions: new Map([
    ["members.manage", "all"],
    ["registration.manage", "all"],
  ]),
};
const policyPath = "/api/v1/members/registration-policy";
const signup = "/api/v1/members";
const publicPolicy = "/api/v1/public/registration";
const input = { name: "Nama Contoh", email: "  MEMBER@GMAIL.COM " };
const open = {
  isOpen: true,
  version: 1,
  consentVersion: "fixture-v1",
  turnstileToken: "fixture",
};

function appWith({
  actor = admin,
  approved = true,
  verify = true,
  consents = [{ version: "fixture-v1", body: "Persetujuan sintetis." }],
}: {
  actor?: SessionActor;
  approved?: boolean;
  verify?: boolean;
  consents?: { version: string; body: string }[];
} = {}) {
  const app = createApp({
    resolveActor: async () => actor,
    registrationServices: ({ DB }) =>
      createMemberRegistration({
        store: new D1MemberRegistration(DB),
        approved,
        consents,
        turnstile: verify ? { siteKey: "0xfixture", verify: async () => true } : null,
        now: Date.now,
        newId: uuidV7,
        userAgent: null,
      }),
  });
  return (path: string, method = "GET", body?: unknown, sender = actor.userId) =>
    app.request(
      `http://localhost${path}`,
      {
        method,
        headers: {
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "application/json",
          [EXPECTED_ACTOR_HEADER]: sender,
        },
        body: body === undefined ? null : JSON.stringify(body),
      },
      env,
    );
}

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM service_case_history"),
    env.DB.prepare("DELETE FROM service_cases"),
    env.DB.prepare("DELETE FROM members"),
    env.DB.prepare("DELETE FROM consent_records"),
    env.DB.prepare(
      "UPDATE member_registration SET is_open=0, consent_version=NULL, version=1, updated_by=NULL WHERE id=1",
    ),
  ]);
  await clearIdentity();
  await addUser({ id: admin.userId });
});

it("membuat tepat satu akun Member nonaktif tanpa consent, Google ID, atau sesi", async () => {
  const request = appWith();
  const results = await Promise.all([
    request(signup, "POST", input),
    request(signup, "POST", input),
  ]);
  expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  const created = results.find(({ status }) => status === 201);
  const {
    data: { id },
  } = (await created?.json<{ data: { id: string } }>()) ?? { data: { id: "" } };
  expect(id).toBeTruthy();
  expect(
    await env.DB.prepare(`SELECT u.realm, u.status, u.email, u.google_sub, u.last_login_at,
    (SELECT group_concat(role_id) FROM user_roles WHERE user_id=u.id) AS roles,
    (SELECT count(*) FROM consent_records WHERE user_id=u.id) AS consents,
    (SELECT count(*) FROM sessions WHERE user_id=u.id) AS sessions
    FROM members m JOIN users u ON u.id=m.user_id WHERE m.id=?`)
      .bind(id)
      .first(),
  ).toEqual({
    realm: "member",
    status: "disabled",
    email: "member@gmail.com",
    google_sub: null,
    last_login_at: null,
    roles: "role-member",
    consents: 0,
    sessions: 0,
  });
  expect(
    await env.DB.prepare(
      "SELECT actor_user_id, entity_id, metadata_json FROM audit_logs WHERE action='member.created'",
    ).first(),
  ).toEqual({ actor_user_id: admin.userId, entity_id: id, metadata_json: null });
  expect((await request(`${signup}/${id}/enable`, "POST", { version: 1 })).status).toBe(422);
});

it("mencegah penambahan lintas realm, pemberian role, dan perubahan atas nama sesi lain", async () => {
  const request = appWith();
  expect((await request(signup, "POST", { ...input, email: "invalid" })).status).toBe(400);
  expect(
    (await request(signup, "POST", { ...input, roleIds: ["role-super-admin"], consent: true }))
      .status,
  ).toBe(400);
  expect((await request(signup, "POST", input, "different-session")).status).toBe(409);
  expect(
    (await appWith({ actor: { ...admin, realm: "member" } })(signup, "POST", input)).status,
  ).toBe(403);
  expect(
    (
      await appWith({ actor: { ...admin, permissions: new Map([["members.manage", "own"]]) } })(
        signup,
        "POST",
        input,
      )
    ).status,
  ).toBe(403);
  expect(
    (await request(signup, "POST", { ...input, email: "REGISTRATION-ADMIN@CONTOH.TEST" })).status,
  ).toBe(409);
  expect(await env.DB.prepare("SELECT count(*) AS n FROM members").first("n")).toBe(0);
});

it("membuka dan menutup gate dengan versi, audit, dan pengamanan lintas izin", async () => {
  const request = appWith();
  const operations = appWith({
    actor: { ...admin, permissions: new Map([["members.manage", "all"]]) },
  });
  expect((await operations(policyPath)).status).toBe(403);
  expect((await operations(policyPath, "PUT", open)).status).toBe(403);
  expect((await request(policyPath, "PUT", open, "different-session")).status).toBe(409);
  const before = await request(policyPath);
  expect(before.headers.get("Cache-Control")).toBe("no-store");
  expect(await before.json()).toEqual({
    data: {
      isOpen: false,
      version: 1,
      consentVersion: null,
      allowedConsentVersions: ["fixture-v1"],
      turnstileSiteKey: "0xfixture",
    },
  });
  const parallel = await Promise.all([
    request(policyPath, "PUT", open),
    request(policyPath, "PUT", open),
  ]);
  expect(parallel.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(await (await request(publicPolicy)).json()).toEqual({ data: { isOpen: true } });
  expect(
    (await appWith({ approved: false })(policyPath, "PUT", { isOpen: false, version: 2 })).status,
  ).toBe(200);
  expect(await (await request(publicPolicy)).json()).toEqual({ data: { isOpen: false } });
  const audit = await env.DB.prepare(
    "SELECT actor_user_id, metadata_json FROM audit_logs WHERE action='member.registration_changed' ORDER BY id",
  ).all();
  expect(audit.results).toEqual(
    [true, false].map((isOpen) => ({
      actor_user_id: admin.userId,
      metadata_json: JSON.stringify({ isOpen, consentVersion: "fixture-v1" }),
    })),
  );
});

it("gate gagal tertutup tanpa persetujuan rilis, Turnstile, dan teks versi yang sah", async () => {
  for (const request of [
    appWith({ approved: false }),
    appWith({ verify: false }),
    appWith({ consents: [] }),
  ]) {
    expect((await request(policyPath, "PUT", open)).status).toBe(403);
    expect(await (await request(publicPolicy)).json()).toEqual({ data: { isOpen: false } });
  }
  expect((await appWith()(policyPath, "PUT", { ...open, consentVersion: "unknown" })).status).toBe(
    403,
  );
  expect(
    await env.DB.prepare("SELECT version FROM member_registration WHERE id=1").first("version"),
  ).toBe(1);
  expect(
    await env.DB.prepare(
      "SELECT count(*) AS n FROM audit_logs WHERE action='member.registration_changed'",
    ).first("n"),
  ).toBe(0);
});

it("gagal menulis audit membatalkan pembuatan Member dan perubahan gate", async () => {
  await env.DB.prepare(`CREATE TRIGGER member_audit_fixture BEFORE INSERT ON audit_logs
      WHEN NEW.action IN ('member.created', 'member.registration_changed')
      BEGIN SELECT RAISE(ABORT, 'fixture'); END`).run();
  try {
    const request = appWith();
    expect((await request(signup, "POST", input)).status).toBe(500);
    expect((await request(policyPath, "PUT", open)).status).toBe(500);
    expect(
      await env.DB.prepare("SELECT count(*) AS n FROM users WHERE realm='member'").first("n"),
    ).toBe(0);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM members").first("n")).toBe(0);
    expect(
      await env.DB.prepare(
        "SELECT count(*) AS n FROM user_roles WHERE role_id='role-member'",
      ).first("n"),
    ).toBe(0);
    expect(await (await request(publicPolicy)).json()).toEqual({ data: { isOpen: false } });
  } finally {
    await env.DB.exec("DROP TRIGGER member_audit_fixture");
  }
});
