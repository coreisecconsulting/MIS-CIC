import { env } from "cloudflare:workers";
import {
  EXPECTED_ACTOR_HEADER,
  memberProfileResponseSchema,
  meResponseSchema,
  publicRegistrationResponseSchema,
  REQUEST_MAX_BYTES,
} from "@cic/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { auditServices, authServices } from "../src/composition-root";
import { uuidV7 } from "../src/kernel/uuid-v7";
import { requireCompleteMemberProfile } from "../src/modules/identity/application/member-profile";
import { createMemberRegistration } from "../src/modules/identity/application/member-registration";
import type { GoogleProfile } from "../src/modules/identity/application/ports";
import { D1MemberRegistration } from "../src/modules/identity/infrastructure/d1-member-registration";
import {
  newMemberAccount,
  PENDING_MEMBER_CONSENT,
} from "../src/modules/identity/infrastructure/member-account-statements";
import { addUser, clearIdentity } from "./fixtures";

let approved: boolean;
let clock: number;
let profile: GoogleProfile;
let challenge: () => Promise<boolean>;
const app = createApp({
  authServices: (bindings, request) => ({
    ...authServices(bindings, request),
    google: {
      authorizationUrl: async ({ state }) => `https://google.test/?state=${state}`,
      fetchProfile: async () => profile,
    },
  }),
  registrationServices: (bindings) =>
    createMemberRegistration({
      store: new D1MemberRegistration(bindings.DB),
      consents: [{ version: "fixture-v1", body: "Teks persetujuan sintetis." }],
      approved,
      turnstile: {
        siteKey: "0xfixture",
        verify: () => challenge(),
      },
      now: () => clock,
      newId: uuidV7,
      userAgent: null,
    }),
});
const registration = "/api/v1/public/registration";
const contexts = new Map<string, string>();
const signup = "/api/v1/public/members";
const input = {
  name: "Member Contoh",
  consentVersion: "fixture-v1",
  consent: true,
  turnstileToken: "fixture",
};
function call(path: string, init: RequestInit = {}) {
  return app.request(
    `http://localhost${path}`,
    {
      ...init,
      headers: { "Sec-Fetch-Site": "same-origin", ...init.headers },
    },
    env,
  );
}
function fromCookie(response: Response, prefix: string) {
  return (
    response.headers
      .getSetCookie()
      .find((v) => v.startsWith(prefix))
      ?.split(";")[0] ?? ""
  );
}
async function oauth() {
  const start = await call("/auth/google/start?door=member");
  const state = new URL(start.headers.get("Location") ?? "").searchParams.get("state");
  return call(`/auth/google/callback?code=test&state=${state}`, {
    headers: { Cookie: fromCookie(start, "__Host-cic_oauth=") },
  });
}
async function proof() {
  const response = await oauth();
  expect(response.headers.get("Location")).toBe("/portal/masuk?lanjut=daftar");
  const cookie = fromCookie(response, "__Host-cic_member_onboarding=");
  expect(cookie).toBeTruthy();
  const page = await call(registration, { headers: { Cookie: cookie } });
  const context = page.headers.get("X-Registration-Context");
  expect(context).toBeTruthy();
  contexts.set(cookie, context ?? "");
  return cookie;
}
const send = (cookie: string, body: unknown = input, context = contexts.get(cookie) ?? "") =>
  call(signup, {
    method: "POST",
    headers: {
      Cookie: cookie,
      "Content-Type": "application/json",
      "X-Registration-Context": context,
    },
    body: JSON.stringify(body),
  });
const enable = async () => {
  approved = true;
  await env.DB.exec(
    "UPDATE member_registration SET is_open = 1, consent_version = 'fixture-v1' WHERE id = 1",
  );
};
const counts = () =>
  env.DB.prepare(`SELECT
  (SELECT count(*) FROM members) AS members,
  (SELECT count(*) FROM users WHERE realm='member') AS accounts,
  (SELECT count(*) FROM consent_records) AS consents,
  (SELECT count(*) FROM sessions) AS sessions,
  (SELECT count(*) FROM user_roles WHERE role_id='role-member') AS roles,
  (SELECT count(*) FROM audit_logs WHERE action='member.registered') AS audits`).first();
const empty = { members: 0, accounts: 0, consents: 0, sessions: 0, roles: 0, audits: 0 };

async function pendingMember(email = profile.email) {
  const id = uuidV7();
  const userId = uuidV7();
  await addUser({ id: "onboarding-admin" });
  await env.DB.batch(
    newMemberAccount(
      env.DB,
      { id, userId, email, name: "Nama dari Tim Pusat", at: clock },
      { grantedBy: "onboarding-admin" },
    ),
  );
  return { id, userId };
}

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM service_case_history"),
    env.DB.prepare("DELETE FROM service_cases"),
    env.DB.prepare("DELETE FROM members"),
    env.DB.prepare("DELETE FROM consent_records"),
    env.DB.prepare("DELETE FROM member_onboarding"),
    env.DB.prepare("DELETE FROM member_registration_attempts"),
    env.DB.prepare(
      "UPDATE member_registration SET is_open=0, consent_version=NULL, version=1 WHERE id=1",
    ),
    env.DB.prepare(
      "INSERT OR IGNORE INTO master_options (id, set_key, code, label, sort_order, is_active, created_at, updated_at) VALUES ('sector-reg','business_sector','reg-test','Sektor Contoh',1,1,0,0)",
    ),
  ]);
  await clearIdentity();
  contexts.clear();
  approved = false;
  clock = Date.now();
  profile = { sub: "google-fixture", email: "pendaftar@contoh.test", hostedDomain: "contoh.test" };
  challenge = async () => true;
});

describe("aktivasi Member yang dibuat Tim Pusat", () => {
  it("mengaktifkan akun yang sama hanya setelah Google dan persetujuan pemilik, tepat sekali", async () => {
    await enable();
    const { id, userId } = await pendingMember();
    const cookie = await proof();
    expect((await call("/api/v1/me", { headers: { Cookie: cookie } })).status).toBe(401);
    expect((await send(cookie, { ...input, consent: false })).status).toBe(400);
    expect(await counts()).toMatchObject({ accounts: 1, consents: 0, sessions: 0 });

    const responses = await Promise.all([send(cookie), send(cookie)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    const success = responses.find(({ status }) => status === 201);
    expect(await success?.json()).toEqual({ data: { id } });
    expect(await counts()).toMatchObject({
      accounts: 1,
      members: 1,
      roles: 1,
      consents: 1,
      sessions: 1,
    });
    expect(
      await env.DB.prepare(
        "SELECT status, google_sub, disabled_reason, full_name FROM users WHERE id = ?",
      )
        .bind(userId)
        .first(),
    ).toEqual({
      status: "active",
      google_sub: profile.sub,
      disabled_reason: null,
      full_name: "Nama dari Tim Pusat",
    });
    expect(
      await env.DB.prepare("SELECT purpose, policy_version FROM consent_records WHERE user_id = ?")
        .bind(userId)
        .first(),
    ).toEqual({ purpose: "service_processing", policy_version: input.consentVersion });
    const session = fromCookie(success as Response, "__Host-cic_session=");
    expect(session).toBeTruthy();
    expect((await call("/api/v1/me", { headers: { Cookie: session } })).status).toBe(200);
  });

  it("tidak membuat bukti bila gate tertutup atau Google tidak menjamin email", async () => {
    await pendingMember();
    expect((await oauth()).headers.get("Location")).toBe("/portal/masuk?gagal=akun-nonaktif");
    await enable();
    profile = { ...profile, hostedDomain: null };
    expect((await oauth()).headers.get("Location")).toBe(
      "/portal/masuk?gagal=email-tidak-didukung",
    );
    expect(await env.DB.prepare("SELECT count(*) AS n FROM member_onboarding").first("n")).toBe(0);
    expect(await counts()).toMatchObject({ accounts: 1, consents: 0, sessions: 0 });
  });

  it("menolak bukti yang diubah dan membatalkan aktivasi jika status pending hilang", async () => {
    await enable();
    const { userId } = await pendingMember();
    const cookie = await proof();
    const context = contexts.get(cookie);
    expect((await send(cookie.slice(0, cookie.lastIndexOf(".")), input, context)).status).toBe(401);
    await env.DB.prepare(
      "UPDATE users SET disabled_reason = 'ditahan-admin' WHERE id = ? AND disabled_reason = ?",
    )
      .bind(userId, PENDING_MEMBER_CONSENT)
      .run();
    expect((await send(cookie)).status).toBe(409);
    expect((await oauth()).headers.get("Location")).toBe("/portal/masuk?gagal=akun-nonaktif");
    expect(await counts()).toMatchObject({ accounts: 1, consents: 0, sessions: 0 });
    expect(await env.DB.prepare("SELECT used_at FROM member_onboarding").first()).toEqual({
      used_at: null,
    });
  });
});

describe("pendaftaran publik Member", () => {
  it("menolak email salah format walau domain Google tampak sah", async () => {
    await enable();
    profile = { sub: "google-fixture", email: "bad address@gmail.com", hostedDomain: null };
    const response = await oauth();
    expect(response.headers.get("Location")).toBe("/portal/masuk?gagal=email-tidak-didukung");
    expect(fromCookie(response, "__Host-cic_member_onboarding=")).toBe(
      "__Host-cic_member_onboarding=",
    );
    expect(await env.DB.prepare("SELECT count(*) AS n FROM member_onboarding").first("n")).toBe(0);
    expect(await counts()).toEqual(empty);
  });

  it("tertutup tanpa persetujuan peluncuran, walau flag D1 terbuka", async () => {
    await enable();
    approved = false;
    const response = await call(registration);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ data: { isOpen: false } });
    expect((await call(registration, { method: "HEAD" })).status).toBe(404);
    expect((await send("", null)).status).toBe(403);
    expect((await oauth()).headers.get("Location")).toBe("/portal/masuk?gagal=pendaftaran-ditutup");
    expect(await counts()).toEqual(empty);
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM member_onboarding").first())?.n).toBe(
      0,
    );
  });

  it("form lengkap hanya dengan bukti, tidak membuka API privat atau wilayah", async () => {
    await enable();
    expect(await (await call(registration)).json()).toEqual({ data: { isOpen: true } });
    const cookie = await proof();
    const res = await call(`${registration}?province=32`, { headers: { Cookie: cookie } });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(publicRegistrationResponseSchema.parse(await res.json()).data).toMatchObject({
      isOpen: true,
      form: {
        email: profile.email,
        googleName: null,
      },
    });
    for (const path of ["/api/v1/me", "/api/v1/regions/provinces", "/api/v1/admin/users"])
      expect((await call(path, { headers: { Cookie: cookie } })).status).toBe(401);
    expect(
      (
        await call(signup, {
          method: "POST",
          headers: { Cookie: cookie, "Sec-Fetch-Site": "cross-site" },
        })
      ).status,
    ).toBe(403);
  });

  it("menulis satu akun Member, profil, consent dan sesi untuk dua kiriman serentak", async () => {
    await enable();
    const cookie = await proof();
    const responses = await Promise.all([send(cookie), send(cookie)]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await counts()).toEqual({
      members: 1,
      accounts: 1,
      consents: 1,
      sessions: 1,
      roles: 1,
      audits: 1,
    });
    const success = responses.find(({ status }) => status === 201);
    if (!success) throw new Error("Sesi baru tidak ditemukan.");
    const session = fromCookie(success, "__Host-cic_session=");
    expect(session).toBeTruthy();
    const me = meResponseSchema.parse(
      await (await call("/api/v1/me", { headers: { Cookie: session } })).json(),
    );
    expect(me.data).toMatchObject({
      realm: "member",
      permissions: ["portal.profile", "portal.requests"],
    });
    expect(
      (
        await call("/api/v1/admin/users", {
          headers: { Cookie: session, [EXPECTED_ACTOR_HEADER]: me.data.id },
        })
      ).status,
    ).toBe(403);
    expect(await env.DB.prepare("SELECT google_sub, full_name FROM users").first()).toEqual({
      google_sub: profile.sub,
      full_name: input.name,
    });
    expect(await env.DB.prepare("SELECT google_sub,email FROM member_onboarding").first()).toEqual({
      google_sub: null,
      email: null,
    });
    expect((await oauth()).headers.get("Location")).toBe("/portal");
  });

  it("menggunakan nama Google terverifikasi dan membuat profil minimum", async () => {
    await enable();
    profile.name = "  Nama Google Contoh  ";
    const cookie = await proof();
    expect((await send(cookie)).status).toBe(400);
    const { name: _, ...minimal } = input;
    const response = await send(cookie, minimal);
    expect(response.status).toBe(201);
    const {
      data: { id },
    } = await response.json<{ data: { id: string } }>();
    const row = await env.DB.prepare(
      "SELECT m.id,m.list_key,m.city_code,m.district_name,m.business_name,u.full_name,u.phone_e164 FROM members m JOIN users u ON u.id=m.user_id",
    ).first();
    expect(row).toEqual({
      id,
      list_key: expect.stringMatching(/^[a-f0-9]{32}$/),
      city_code: null,
      district_name: null,
      business_name: null,
      full_name: "Nama Google Contoh",
      phone_e164: null,
    });
    expect(await env.DB.prepare("SELECT google_name FROM member_onboarding").first()).toEqual({
      google_name: null,
    });
  });

  it("mewajibkan nama fallback ketika nama Google tidak valid", async () => {
    await enable();
    profile.name = " ";
    const cookie = await proof();
    const { name: _, ...minimal } = input;
    expect((await send(cookie, minimal)).status).toBe(400);
    expect(await counts()).toEqual(empty);
    expect((await send(cookie)).status).toBe(201);
  });

  it("mengubah profil sendiri tanpa mengganti ID, list_key, atau email", async () => {
    await enable();
    const response = await send(await proof());
    const session = fromCookie(response, "__Host-cic_session=");
    const me = meResponseSchema.parse(
      await (await call("/api/v1/me", { headers: { Cookie: session } })).json(),
    );
    const path = "/api/v1/portal/profile";
    const headers = {
      Cookie: session,
      [EXPECTED_ACTOR_HEADER]: me.data.id,
      "Content-Type": "application/json",
    };
    const before = await env.DB.prepare("SELECT id,list_key FROM members").first();
    const original = await call(path, { headers });
    expect(original.headers.get("Cache-Control")).toBe("no-store");
    const initial = memberProfileResponseSchema.parse(await original.json()).data;
    expect(initial).toMatchObject({
      complete: false,
      phoneE164: null,
      cityCode: null,
      businessName: null,
      businessAddress: null,
      version: 1,
    });
    expect(() => requireCompleteMemberProfile(initial)).toThrow(/Lengkapi profil dasar/);
    const update = (data: object, actor = me.data.id) =>
      call(path, {
        method: "PATCH",
        headers: { ...headers, [EXPECTED_ACTOR_HEADER]: actor },
        body: JSON.stringify(data),
      });
    const patch = {
      name: "Nama Lengkap",
      phoneE164: "+6281200000001",
      provinceCode: "32",
      cityCode: "3201",
      districtName: null,
      version: 1,
    };
    const business = { businessName: "Usaha Contoh", businessAddress: "Jalan Usaha Contoh" };
    expect((await update({ ...patch, ...business }, "akun-lain")).status).toBe(409);
    expect((await update({ ...patch, businessName: "a".repeat(161) })).status).toBe(400);
    expect((await update({ ...patch, businessAddress: "a".repeat(501) })).status).toBe(400);
    expect((await update({ ...patch, email: "lain@example.test" })).status).toBe(400);
    expect((await update({ ...patch, provinceCode: "31" })).status).toBe(400);
    const entries = () =>
      env.DB.prepare(
        `SELECT occurred_at, actor_user_id, action, entity_type, entity_id, metadata_json
       FROM audit_logs WHERE action = 'member.profile-updated' ORDER BY id`,
      ).all();
    await env.DB.prepare(`CREATE TRIGGER fail_member_profile_audit BEFORE INSERT ON audit_logs
      WHEN NEW.action = 'member.profile-updated' BEGIN SELECT RAISE(ABORT, 'fixture'); END`).run();
    try {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        expect((await update(patch)).status).toBe(500);
        expect(JSON.stringify(errors.mock.calls)).not.toContain(patch.phoneE164);
        expect(JSON.stringify(errors.mock.calls)).not.toContain(patch.name);
      } finally {
        errors.mockRestore();
      }
      expect((await entries()).results).toEqual([]);
      expect(
        memberProfileResponseSchema.parse(await (await call(path, { headers })).json()).data,
      ).toEqual(initial);
    } finally {
      await env.DB.exec("DROP TRIGGER fail_member_profile_audit");
    }
    const logs = vi.spyOn(console, "info").mockImplementation(() => {});
    let saved: Response;
    try {
      saved = await update(patch);
      expect(JSON.stringify(logs.mock.calls)).not.toContain(patch.phoneE164);
      expect(JSON.stringify(logs.mock.calls)).not.toContain(patch.name);
    } finally {
      logs.mockRestore();
    }
    expect(saved.status).toBe(200);
    const updated = memberProfileResponseSchema.parse(await saved.json()).data;
    expect(updated).toMatchObject({
      complete: true,
      email: profile.email,
      districtName: null,
      version: 2,
    });
    expect(() => requireCompleteMemberProfile(updated)).not.toThrow();
    expect((await update(patch)).status).toBe(409);
    expect(await env.DB.prepare("SELECT id,list_key FROM members").first()).toEqual(before);
    expect((await update({ ...patch, version: 2 })).status).toBe(200);
    const rows = (await entries()).results;
    expect(rows).toEqual([
      {
        occurred_at: expect.any(Number),
        actor_user_id: me.data.id,
        action: "member.profile-updated",
        entity_type: "member",
        entity_id: initial.id,
        metadata_json: JSON.stringify({ fields: ["name", "phoneE164", "cityCode"] }),
      },
    ]);
    const history = await auditServices(env).listAuditLogs({
      pageSize: 25,
      action: "member.profile-updated",
    });
    expect(history.data).toEqual([
      expect.objectContaining({
        occurredAt: new Date(Number(rows[0]?.occurred_at)).toISOString(),
        actor: { id: me.data.id, name: "Member" },
        action: "member.profile-updated",
        target: { type: "member", name: null },
        details: [{ label: "Diubah", value: "Nama lengkap, WhatsApp, Domisili" }],
      }),
    ]);
    for (const value of [patch.phoneE164, patch.name, profile.email])
      expect(JSON.stringify(history)).not.toContain(value);

    const saveBusiness = await update({ ...patch, ...business, version: 3 });
    expect(saveBusiness.status).toBe(200);
    expect(memberProfileResponseSchema.parse(await saveBusiness.json()).data).toMatchObject({
      ...business,
      complete: true,
      version: 4,
    });
    const readProfile = async () =>
      memberProfileResponseSchema.parse(await (await call(path, { headers })).json()).data;
    expect(await readProfile()).toMatchObject(business);
    expect((await update({ ...patch, businessAddress: null, version: 3 })).status).toBe(409);
    expect((await update({ ...patch, version: 4 })).status).toBe(200);
    expect(await readProfile()).toMatchObject({ ...business, version: 5 });
    expect((await update({ ...patch, businessAddress: "  ", version: 5 })).status).toBe(200);
    expect(await readProfile()).toMatchObject({
      businessName: business.businessName,
      businessAddress: null,
    });
    expect((await update({ ...patch, businessName: null, version: 6 })).status).toBe(200);
    expect(await readProfile()).toMatchObject({
      businessName: null,
      businessAddress: null,
      complete: true,
    });
    const metadata = (await entries()).results.map((row) => row.metadata_json);
    expect(metadata.slice(1)).toEqual([
      JSON.stringify({ fields: ["businessName", "businessAddress"] }),
      JSON.stringify({ fields: ["businessAddress"] }),
      JSON.stringify({ fields: ["businessName"] }),
    ]);
  });

  it("mengembalikan semua baris ketika audit pendaftaran gagal", async () => {
    await enable();
    const cookie = await proof();
    await env.DB.prepare(
      `CREATE TRIGGER fail_member_audit BEFORE INSERT ON audit_logs
       WHEN NEW.action = 'member.registered' BEGIN SELECT RAISE(ABORT, 'fixture'); END`,
    ).run();
    try {
      expect((await send(cookie)).status).toBe(500);
      expect(await counts()).toEqual(empty);
      expect(await env.DB.prepare("SELECT used_at FROM member_onboarding").first()).toEqual({
        used_at: null,
      });
    } finally {
      await env.DB.exec("DROP TRIGGER fail_member_audit");
    }
    expect((await send(cookie)).status).toBe(201);
  });

  it("menghitung isian tidak sah dan tidak memulai ulang kuota saat bukti diganti", async () => {
    await enable();
    clock = Date.parse("2026-12-27T16:55:00Z");
    const first = await proof();
    for (let i = 0; i < 5; i++)
      expect((await send(first, { ...input, role: "admin" })).status).toBe(400);
    const replacement = await proof();
    expect((await send(first)).status).toBe(401);
    expect((await send(replacement)).status).toBe(429);
    clock += 6 * 60_000;
    expect((await send(replacement, { ...input, email: "other@contoh.test" })).status).toBe(400);
    expect(await counts()).toEqual(empty);
  });

  it("hanya menerima satu dari dua pengiriman serentak pada batas percobaan", async () => {
    await enable();
    const cookie = await proof();
    const invalid = { ...input, realm: "internal" };
    for (let i = 0; i < 4; i++) expect((await send(cookie, invalid)).status).toBe(400);
    const results = await Promise.all([send(cookie, invalid), send(cookie, invalid)]);
    expect(results.map(({ status }) => status).sort()).toEqual([400, 429]);
    expect(
      await env.DB.prepare("SELECT attempts FROM member_registration_attempts").first(),
    ).toEqual({ attempts: 5 });
    expect(await counts()).toEqual(empty);
  });

  it("menolak Turnstile gagal dan galat, tetap menghitung tanpa memakai bukti", async () => {
    await enable();
    const cookie = await proof();
    challenge = async () => false;
    expect((await send(cookie)).status).toBe(403);
    challenge = async () => {
      throw new Error("fixture");
    };
    expect((await send(cookie)).status).toBe(502);
    expect(await counts()).toEqual(empty);
    expect(
      await env.DB.prepare("SELECT attempts FROM member_registration_attempts").first(),
    ).toEqual({ attempts: 2 });
    expect(await env.DB.prepare("SELECT used_at FROM member_onboarding").first()).toEqual({
      used_at: null,
    });
  });

  it("membatasi JSON dengan bukti yang sah dan tetap menghitung percobaan", async () => {
    await enable();
    const cookie = await proof();
    const response = await call(signup, {
      method: "POST",
      headers: {
        Cookie: cookie,
        "Content-Type": "application/json",
        "X-Registration-Context": contexts.get(cookie) ?? "",
      },
      body: " ".repeat(REQUEST_MAX_BYTES + 1),
    });
    expect(response.status).toBe(413);
    expect(
      await env.DB.prepare("SELECT attempts FROM member_registration_attempts").first(),
    ).toEqual({ attempts: 1 });
    expect(await counts()).toEqual(empty);
  });

  it("formulir lama tidak ikut memakai bukti Google yang lebih baru di tab lain", async () => {
    await enable();
    const first = await proof();
    profile = { ...profile, sub: "google-second", email: "second@contoh.test" };
    const second = await proof();
    const stale = contexts.get(first) ?? "";
    const cities = await call(`${registration}?province=32`, {
      headers: { Cookie: second, "X-Registration-Context": stale },
    });
    expect(cities.status).toBe(409);
    expect((await send(second, input, stale)).status).toBe(409);
    expect((await send(second, input, "")).status).toBe(409);
    expect(
      await env.DB.prepare("SELECT attempts FROM member_registration_attempts").first(),
    ).toBeNull();
    expect(await counts()).toEqual(empty);
  });

  it("menolak bukti kedaluwarsa sebelum menghitung percobaan", async () => {
    await enable();
    const cookie = await proof();
    clock += 10 * 60_000;
    expect((await send(cookie)).status).toBe(401);
    expect(
      await env.DB.prepare("SELECT attempts FROM member_registration_attempts").first(),
    ).toBeNull();
    expect(await counts()).toEqual(empty);
  });

  it("membatalkan batch saat pendaftaran ditutup setelah Turnstile", async () => {
    await enable();
    const cookie = await proof();
    challenge = async () => {
      await env.DB.exec(
        "UPDATE member_registration SET is_open = 0, version = version + 1 WHERE id = 1",
      );
      return true;
    };
    expect((await send(cookie)).status).toBe(403);
    expect(await counts()).toEqual(empty);
    expect(await env.DB.prepare("SELECT used_at FROM member_onboarding").first()).toEqual({
      used_at: null,
    });
  });

  it("mengembalikan 409 saat versi persetujuan berganti dan tidak memakai bukti", async () => {
    await enable();
    const cookie = await proof();
    challenge = async () => {
      await env.DB.exec(
        "UPDATE member_registration SET consent_version = 'other', version = version + 1 WHERE id = 1",
      );
      return true;
    };
    expect((await send(cookie)).status).toBe(409);
    expect(await counts()).toEqual(empty);
    expect(await env.DB.prepare("SELECT used_at FROM member_onboarding").first()).toEqual({
      used_at: null,
    });
  });

  it("menyamakan jawaban email yang tidak dijamin di dua realm dan tanpa akun", async () => {
    await enable();
    await addUser({ id: "known-member", realm: "member" });
    await addUser({ id: "known-internal" });
    for (const id of ["known-member", "known-internal", "unknown"]) {
      profile = { sub: `fixture-${id}`, email: `${id}@contoh.test`, hostedDomain: null };
      const res = await oauth();
      expect(res.headers.get("Location")).toBe("/portal/masuk?gagal=email-tidak-didukung");
      expect(fromCookie(res, "__Host-cic_session=")).toBe("");
    }
    expect((await env.DB.prepare("SELECT COUNT(*) AS n FROM member_onboarding").first())?.n).toBe(
      0,
    );
  });

  it("bentrok lintas realm tepat sebelum batch tidak meninggalkan profil atau sesi", async () => {
    await enable();
    const cookie = await proof();
    challenge = async () => {
      await addUser({ id: "pendaftar" });
      return true;
    };
    const response = await send(cookie);
    expect(response.status).toBe(409);
    const error = await response.json<{
      error: { code: string; message: string; fields?: unknown };
    }>();
    expect(error.error).toMatchObject({
      code: "CONFLICT",
      message: "Pendaftaran tidak dapat diteruskan. Coba masuk melalui pintu Member.",
    });
    expect(error.error.fields).toBeUndefined();
    expect(await counts()).toEqual(empty);
    expect(await env.DB.prepare("SELECT used_at FROM member_onboarding").first()).toEqual({
      used_at: null,
    });
  });
});
