import { env } from "cloudflare:workers";
import { EXPECTED_ACTOR_HEADER, memberConsentTexts } from "@cic/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { authServices } from "../src/composition-root";
import type { SessionActor } from "../src/kernel/actor";
import { consentTextsFor } from "../src/modules/identity/application/consent-texts";
import type { GoogleProfile } from "../src/modules/identity/application/ports";
import { addUser, clearIdentity } from "./fixtures";

/**
 * Dari sakelar Super Admin sampai Member masuk ke portal, dengan rangkaian aslinya. Yang palsu hanya
 * Google dan jawaban Turnstile.
 */
const HOST = "dev.coreisecconsulting.my.id";
const VERSION = "uji-development-1";
const PILOT = "pilot-1";
const PRODUCTION = "coreisecconsulting.my.id";
const POLICY = "/api/v1/members/registration-policy";
const admin: SessionActor = {
  userId: "registration-admin",
  name: "Super Admin",
  realm: "internal",
  permissions: new Map([
    ["members.manage", "all"],
    ["registration.manage", "all"],
  ]),
};
const SITE_KEY = "0x4AAAAAAAcontohcontoh00";
const READY = {
  MEMBER_TURNSTILE_SITE_KEY: SITE_KEY,
  TURNSTILE_SECRET: "rahasia-uji",
  MEMBER_REGISTRATION_APPROVED: "true",
};
/** Secret milik widget lain: dikenal Cloudflare, tetapi bukan pasangan site key ini. */
const OTHER_WIDGET = "secret-widget-lain";
/** Pengaturan yang belum lengkap atau tertukar. Semuanya harus menutup gerbang. */
const INCOMPLETE: [string, Partial<typeof READY>][] = [
  ["tanpa site key", { MEMBER_TURNSTILE_SITE_KEY: "" }],
  ["dengan secret di tempat site key", { TURNSTILE_SECRET: SITE_KEY }],
  ["tanpa secret Turnstile", { TURNSTILE_SECRET: "" }],
  ["tanpa persetujuan peluncuran", { MEMBER_REGISTRATION_APPROVED: "" }],
];

let profile: GoogleProfile;
let turnstile: object;
const asAdmin = createApp({ resolveActor: async () => admin });
const asVisitor = createApp({
  authServices: (bindings, request) => ({
    ...authServices(bindings, request),
    google: {
      authorizationUrl: async ({ state }) => `https://google.test/?state=${state}`,
      fetchProfile: async () => profile,
    },
  }),
});

type Settings = { APP_ENV?: string; host?: string } & Partial<typeof READY>;
const request = (
  app: typeof asAdmin,
  [method, path]: [string, string],
  { APP_ENV = "development", host = HOST, ...secrets }: Settings = READY,
  headers: Record<string, string> = {},
  body?: unknown,
) =>
  app.request(
    `https://${host}${path}`,
    {
      method,
      headers: {
        "Sec-Fetch-Site": "same-origin",
        "Content-Type": "application/json",
        [EXPECTED_ACTOR_HEADER]: admin.userId,
        ...headers,
      },
      body: body === undefined ? null : JSON.stringify(body),
    },
    { ...env, APP_ENV, ...secrets } as unknown as Env,
  );
const cookieOf = (response: Response, name: string) =>
  response.headers
    .getSetCookie()
    .find((value) => value.startsWith(name))
    ?.split(";")[0] ?? "";

const policy = async (settings?: Settings) =>
  (
    await (
      await request(asAdmin, ["GET", POLICY], settings)
    ).json<{ data: { version: number; isOpen: boolean; allowedConsentVersions: string[] } }>()
  ).data;
/** `pass` adalah token widget tiruan: tujuan dan alamat tempat challenge-nya diselesaikan. */
const openGate = async (
  settings?: Settings,
  consentVersion = VERSION,
  pass: string | null = `registration-gate-open@${settings?.host ?? HOST}`,
) =>
  request(
    asAdmin,
    ["PUT", POLICY],
    settings,
    {},
    {
      isOpen: true,
      version: (await policy(settings)).version,
      consentVersion,
      ...(pass !== null && { turnstileToken: pass }),
    },
  );
async function google(settings?: Settings) {
  const start = await request(asVisitor, ["GET", "/auth/google/start?door=member"], settings);
  const state = new URL(start.headers.get("Location") ?? "").searchParams.get("state");
  return request(asVisitor, ["GET", `/auth/google/callback?code=x&state=${state}`], settings, {
    Cookie: cookieOf(start, "__Host-cic_oauth="),
  });
}
async function submit(change: object = {}, settings: Settings = READY, version = VERSION) {
  const callback = await google(settings);
  expect(callback.headers.get("Location")).toBe("/portal/masuk?lanjut=daftar");
  const Cookie = cookieOf(callback, "__Host-cic_member_onboarding=");
  const page = await request(asVisitor, ["GET", "/api/v1/public/registration"], settings, {
    Cookie,
  });
  const { data } = await page.json<{
    data: { form: { consent: { version: string; body: string }; turnstileSiteKey: string } };
  }>();
  expect(data.form.turnstileSiteKey).toBe(SITE_KEY);
  expect(data.form.consent.version).toBe(version);
  expect(data.form.consent.body.includes("BUKAN PERSETUJUAN RESMI")).toBe(version === VERSION);
  return request(
    asVisitor,
    ["POST", "/api/v1/public/members"],
    settings,
    { Cookie, "X-Registration-Context": page.headers.get("X-Registration-Context") ?? "" },
    { consent: true, consentVersion: version, turnstileToken: "token", ...change },
  );
}
const accounts = () =>
  env.DB.prepare(
    `SELECT u.status, u.google_sub AS sub, c.policy_version AS consent FROM users u
     LEFT JOIN consent_records c ON c.user_id = u.id WHERE u.realm = 'member'`,
  )
    .all()
    .then(({ results }) => results);
async function expectPortal(saved: Response, settings: Settings = READY) {
  const headers = { Cookie: cookieOf(saved, "__Host-cic_session=") };
  const me = await request(asVisitor, ["GET", "/api/v1/me"], settings, headers);
  expect(me.status).toBe(200);
  expect(await me.json()).toMatchObject({ data: { realm: "member" } });
  const portal = await request(asVisitor, ["GET", "/api/v1/portal/profile"], settings, {
    ...headers,
    [EXPECTED_ACTOR_HEADER]:
      (await env.DB.prepare("SELECT id FROM users WHERE realm = 'member'").first<string>("id")) ??
      "",
  });
  expect(portal.status, await portal.clone().text()).toBe(200);
}

beforeEach(async () => {
  await env.DB.batch(
    [
      "DELETE FROM service_case_history",
      "DELETE FROM service_cases",
      "DELETE FROM members",
      "DELETE FROM consent_records",
      "DELETE FROM member_onboarding",
      "DELETE FROM member_registration_attempts",
      "UPDATE member_registration SET is_open=0, consent_version=NULL, version=1, updated_by=NULL WHERE id=1",
    ].map((sql) => env.DB.prepare(sql)),
  );
  await clearIdentity();
  await addUser({ id: admin.userId });
  profile = {
    sub: "google-uji",
    email: "member.uji@gmail.com",
    name: "Member Uji",
    hostedDomain: null,
  };
  turnstile = { success: true, hostname: HOST, action: "member-registration" };
  // Seperti Siteverify: secret yang tidak dikenal dijawab 400, dan token milik widget lain salah.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, { body }: { body: URLSearchParams }) => {
      const error = (code: string, status = 200) =>
        Response.json({ success: false, "error-codes": [code] }, { status });
      const secret = body.get("secret") ?? "";
      if (![READY.TURNSTILE_SECRET, OTHER_WIDGET].includes(secret))
        return error("invalid-input-secret", 400);
      const token = body.get("response") ?? "";
      const [action, hostname] = token.split("@");
      if (secret === OTHER_WIDGET || token === "rusak") return error("invalid-input-response");
      return Response.json(token === "token" ? turnstile : { success: true, action, hostname });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("development", () => {
  it("Super Admin membuka pendaftaran, lalu pengunjung mendaftar, masuk portal, dan masuk lagi", async () => {
    expect((await policy()).allowedConsentVersions).toEqual([PILOT, VERSION]);
    expect((await openGate()).status).toBe(200);

    const saved = await submit();
    expect(saved.status, await saved.clone().text()).toBe(201);
    expect(await accounts()).toEqual([{ status: "active", sub: "google-uji", consent: VERSION }]);
    await expectPortal(saved);

    const again = await google();
    expect(again.headers.get("Location")).toBe("/portal");
    await expectPortal(again);
  });

  it("Member yang ditambahkan admin aktif hanya sesudah pemiliknya setuju, tanpa akun kedua", async () => {
    const created = await request(
      asAdmin,
      ["POST", "/api/v1/members"],
      READY,
      {},
      {
        name: "Member Manual",
        email: profile.email,
      },
    );
    expect(created.status).toBe(201);
    // Sebelum gerbangnya dibuka, pemiliknya belum bisa mengaktifkan.
    expect((await google()).headers.get("Location")).toContain("gagal=akun-nonaktif");
    expect((await openGate()).status).toBe(200);
    expect((await submit({ consent: false })).status).toBe(400);
    expect(await accounts()).toEqual([{ status: "disabled", sub: null, consent: null }]);

    const saved = await submit();
    expect(saved.status, await saved.clone().text()).toBe(201);
    expect(await accounts()).toEqual([{ status: "active", sub: "google-uji", consent: VERSION }]);
    await expectPortal(saved);
  });

  it.each([
    ["gagal", { success: false }],
    [
      "dari alamat lain",
      { success: true, hostname: "coreisecconsulting.my.id", action: "member-registration" },
    ],
    ["untuk tujuan lain", { success: true, hostname: HOST, action: "login" }],
  ])("Turnstile %s ditolak tanpa membuat akun", async (_, answer) => {
    await openGate();
    turnstile = answer;
    expect((await submit()).status).toBe(403);
    expect(await accounts()).toEqual([]);
  });

  it("Member yang menarik persetujuannya tidak bisa diaktifkan tanpa persetujuan baru", async () => {
    await openGate();
    const saved = await submit();
    const oldSession = { Cookie: cookieOf(saved, "__Host-cic_session=") };
    const id = (await saved.json<{ data: { id: string } }>()).data.id;
    const change = async (action: "disable" | "enable") => {
      const version = await env.DB.prepare(
        "SELECT version FROM users WHERE realm = 'member'",
      ).first("version");
      return (
        await request(asAdmin, ["POST", `/api/v1/members/${id}/${action}`], READY, {}, { version })
      ).status;
    };
    const me = async (headers: Record<string, string>) =>
      (await request(asVisitor, ["GET", "/api/v1/me"], READY, headers)).status;

    // Dinonaktifkan tanpa penarikan: pengelola masih boleh mengaktifkan lagi, sesinya tidak kembali.
    expect(await change("disable")).toBe(200);
    expect(await change("enable")).toBe(200);
    expect(await me(oldSession)).toBe(401);

    expect(await change("disable")).toBe(200);
    // Prosedur manual W1.
    await env.DB.prepare("UPDATE consent_records SET withdrawn_at = granted_at").run();
    expect(await change("enable")).toBe(422);
    expect((await google()).headers.get("Location")).toContain("gagal=akun-nonaktif");
    // Prosedur manual W2: hanya pemilik akunnya yang bisa kembali, lewat persetujuan baru.
    await env.DB.prepare(
      "UPDATE users SET google_sub = NULL, disabled_reason = 'persetujuan-member-belum-ada' WHERE realm = 'member'",
    ).run();
    expect(await change("enable")).toBe(422);

    const again = await submit();
    expect(again.status, await again.clone().text()).toBe(201);
    await expectPortal(again);
    expect(await me(oldSession)).toBe(401);
    expect(
      await env.DB.prepare(
        "SELECT COUNT(*) AS total, SUM(withdrawn_at IS NULL) AS berlaku FROM consent_records",
      ).first(),
    ).toEqual({ total: 2, berlaku: 1 });
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first("n")).toBe(1);
  });

  it("sesi yang tertinggal hidup dicabut oleh persetujuan ulang itu sendiri", async () => {
    await openGate();
    const saved = await submit();
    // Sesi ini tidak pernah dicabut: hanya status akunnya yang diubah.
    const left = { Cookie: cookieOf(saved, "__Host-cic_session=") };
    const revoked = () =>
      env.DB.prepare(
        "SELECT SUM(revoked_at IS NOT NULL) AS dicabut, COUNT(*) AS total FROM sessions",
      ).first();
    await env.DB.batch([
      env.DB.prepare("UPDATE consent_records SET withdrawn_at = granted_at"),
      env.DB.prepare(
        "UPDATE users SET status = 'disabled', google_sub = NULL, disabled_reason = 'persetujuan-member-belum-ada' WHERE realm = 'member'",
      ),
    ]);
    expect(await revoked()).toEqual({ dicabut: 0, total: 1 });

    expect((await submit()).status).toBe(201);
    expect(await revoked()).toEqual({ dicabut: 1, total: 2 });
    expect((await request(asVisitor, ["GET", "/api/v1/me"], READY, left)).status).toBe(401);
  });

  it.each([
    ["tanpa challenge", READY, null, 400],
    ["token rusak", READY, "rusak", 403],
    ["token pendaftaran Member", READY, `member-registration@${HOST}`, 403],
    ["token dari alamat production", READY, `registration-gate-open@${PRODUCTION}`, 403],
    ["secret pasangan widget lain", { ...READY, TURNSTILE_SECRET: OTHER_WIDGET }, undefined, 403],
    ["secret tidak dikenal", { ...READY, TURNSTILE_SECRET: "kedaluwarsa" }, undefined, 502],
    ["secret berisi spasi", { ...READY, TURNSTILE_SECRET: " " }, undefined, 502],
    [
      "site key dan secret tertukar",
      { ...READY, MEMBER_TURNSTILE_SITE_KEY: READY.TURNSTILE_SECRET, TURNSTILE_SECRET: SITE_KEY },
      undefined,
      502,
    ],
  ])("membuka dengan %s ditolak, dan tidak ada yang berubah", async (_, settings, pass, status) => {
    const before = await policy(settings);
    expect((await openGate(settings, VERSION, pass)).status).toBe(status);
    expect(await policy(settings)).toEqual(before);
    expect(before.isOpen).toBe(false);
    expect(
      await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'member.registration_changed'",
      ).first("n"),
    ).toBe(0);
  });

  it("hasil kunci uji Cloudflare tidak membuka pendaftaran", async () => {
    vi.mocked(fetch).mockResolvedValue(
      Response.json({
        success: true,
        hostname: HOST,
        action: "registration-gate-open",
        metadata: { result_with_testing_key: true },
      }),
    );
    expect((await openGate()).status).toBe(403);
    expect((await policy()).isOpen).toBe(false);
  });

  it("Cloudflare tidak menjawab: membuka gagal, menutup tetap berhasil", async () => {
    await openGate();
    vi.mocked(fetch).mockRejectedValue(new Error("putus"));
    const close = async (settings: Settings) =>
      request(
        asAdmin,
        ["PUT", POLICY],
        settings,
        {},
        {
          isOpen: false,
          version: (await policy(settings)).version,
        },
      );
    // Juga saat kedua kunci sudah dihapus dari Worker.
    expect((await close({ MEMBER_REGISTRATION_APPROVED: "true" })).status).toBe(200);
    expect((await openGate()).status).toBe(502);
    expect((await policy()).isOpen).toBe(false);
  });

  it("token pembukaan gerbang tidak bisa dipakai mendaftar", async () => {
    await openGate();
    const saved = await submit({ turnstileToken: `registration-gate-open@${HOST}` });
    expect(saved.status).toBe(403);
    expect(await accounts()).toEqual([]);
  });

  it("secret yang rusak sesudah dibuka: kiriman ditolak tanpa akun, dengan pesan layanan", async () => {
    await openGate();
    const callback = await submit({}, { ...READY, TURNSTILE_SECRET: "kedaluwarsa" });
    expect(callback.status).toBe(502);
    expect(await callback.text()).toContain("Pemeriksaan keamanan tidak tersedia");
    expect(await accounts()).toEqual([]);
  });

  it.each(INCOMPLETE)("%s, Super Admin tidak bisa membuka pendaftaran", async (_, change) => {
    const settings = { ...READY, ...change };
    expect((await policy(settings)).allowedConsentVersions).toEqual([]);
    expect((await openGate(settings)).status).toBe(403);
    expect((await policy(settings)).isOpen).toBe(false);
  });
});

describe("teks uji tidak berlaku di luar development", () => {
  it("hanya development yang mengenalnya", () => {
    expect(consentTextsFor("development").map(({ version }) => version)).toContain(VERSION);
    for (const environment of ["production", "local", "PRODUCTION", ""])
      expect(consentTextsFor(environment)).toEqual(memberConsentTexts);
    expect(memberConsentTexts.filter(({ version }) => version.startsWith("uji-"))).toEqual([]);
  });

  it("production tetap tertutup walau secret, izin, dan sakelar databasenya sudah menyala", async () => {
    const production = { ...READY, APP_ENV: "production", host: PRODUCTION };
    // Bukti Google dan sakelar dari development, seolah databasenya tersalin.
    await openGate();
    const Cookie = cookieOf(await google(), "__Host-cic_member_onboarding=");
    expect(Cookie).toBeTruthy();
    const page = await request(asVisitor, ["GET", "/api/v1/public/registration"], READY, {
      Cookie,
    });

    expect((await policy(production)).allowedConsentVersions).toEqual([PILOT]);
    expect((await openGate(production)).status).toBe(403);
    const closed = await request(asVisitor, ["GET", "/api/v1/public/registration"], production, {
      Cookie,
    });
    expect(await closed.json()).toEqual({ data: { isOpen: false } });
    expect((await google(production)).headers.get("Location")).toContain(
      "gagal=pendaftaran-ditutup",
    );
    const saved = await request(
      asVisitor,
      ["POST", "/api/v1/public/members"],
      production,
      { Cookie, "X-Registration-Context": page.headers.get("X-Registration-Context") ?? "" },
      { consent: true, consentVersion: VERSION, turnstileToken: "token" },
    );
    expect(saved.status).toBe(403);
    expect(await accounts()).toEqual([]);
    // Hanya challenge saat development dibuka; production tidak pernah bertanya.
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("pilot production", () => {
  const production = { ...READY, APP_ENV: "production", host: PRODUCTION };
  const fromWidget = (hostname: string) => {
    turnstile = { success: true, hostname, action: "member-registration" };
  };

  it("terbuka hanya dengan teks pilot, lalu pendaftar masuk portal dan pendaftaran bisa ditutup lagi", async () => {
    fromWidget(PRODUCTION);
    expect((await google(production)).headers.get("Location")).toContain(
      "gagal=pendaftaran-ditutup",
    );
    expect((await openGate(production, PILOT)).status).toBe(200);
    const saved = await submit({}, production, PILOT);
    expect(saved.status, await saved.clone().text()).toBe(201);
    expect(await accounts()).toEqual([{ status: "active", sub: "google-uji", consent: PILOT }]);
    await expectPortal(saved, production);

    const { version } = await policy(production);
    const closing = await request(
      asAdmin,
      ["PUT", POLICY],
      production,
      {},
      { isOpen: false, version },
    );
    expect(closing.status).toBe(200);
    profile = { sub: "google-lain", email: "orang.lain@gmail.com", hostedDomain: null };
    expect((await google(production)).headers.get("Location")).toContain(
      "gagal=pendaftaran-ditutup",
    );
    // Member yang sudah terdaftar tetap bisa masuk.
    profile = { sub: "google-uji", email: "member.uji@gmail.com", hostedDomain: null };
    expect((await google(production)).headers.get("Location")).toBe("/portal");
  });

  it("menolak token dari widget development dan versi persetujuan uji", async () => {
    await openGate(production, PILOT);
    fromWidget(HOST);
    expect((await submit({}, production, PILOT)).status).toBe(403);
    fromWidget(PRODUCTION);
    expect((await submit({ consentVersion: VERSION }, production, PILOT)).status).toBe(409);
    expect(await accounts()).toEqual([]);
  });

  it.each(INCOMPLETE)("%s, gerbang yang sudah terbuka pun tertutup", async (_, change) => {
    const settings = { ...production, ...change };
    expect((await openGate(settings, PILOT)).status).toBe(403);
    // Terbuka saat lengkap, lalu pengaturannya hilang pada pemasangan berikutnya.
    expect((await openGate(production, PILOT)).status).toBe(200);
    const page = await request(asVisitor, ["GET", "/api/v1/public/registration"], settings);
    expect(await page.json()).toEqual({ data: { isOpen: false } });
    expect((await google(settings)).headers.get("Location")).toContain("gagal=pendaftaran-ditutup");
    expect(await accounts()).toEqual([]);
  });
});
