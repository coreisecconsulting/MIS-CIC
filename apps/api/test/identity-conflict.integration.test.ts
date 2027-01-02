import { env } from "cloudflare:workers";
import { meResponseSchema } from "@cic/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { auditServices, authServices } from "../src/composition-root";
import { uuidV7 } from "../src/kernel/uuid-v7";
import { createMemberRegistration } from "../src/modules/identity/application/member-registration";
import type { GoogleProfile } from "../src/modules/identity/application/ports";
import { createLoginWithGoogle } from "../src/modules/identity/application/sessions";
import { D1MemberRegistration } from "../src/modules/identity/infrastructure/d1-member-registration";
import { D1SessionRepository } from "../src/modules/identity/infrastructure/d1-session-repository";
import { addUser, clearIdentity } from "./fixtures";

type Realm = "internal" | "member";
let profile: GoogleProfile;
let approved: boolean;
/** Berapa kali pendaftaran benar-benar dimulai, terlepas dari penjaga database di dalamnya. */
let begun: number;
/** Bawaannya pendaftaran terbuka penuh, supaya terbukti tabrakan tidak pernah sampai ke sana. */
const app = createApp({
  authServices: (bindings, request) => ({
    ...authServices(bindings, request),
    google: {
      authorizationUrl: async ({ state }) => `https://google.test/?state=${state}`,
      fetchProfile: async () => profile,
    },
  }),
  registrationServices: (bindings) => {
    const services = createMemberRegistration({
      store: new D1MemberRegistration(bindings.DB),
      consents: [{ version: "uji", body: "Teks sintetis." }],
      approved,
      turnstile: {
        siteKey: "0xfixture",
        verify: async () => true,
      },
      now: () => Date.now(),
      newId: uuidV7,
      userAgent: null,
    });
    return {
      ...services,
      begin: (...args) => {
        begun += 1;
        return services.begin(...args);
      },
    };
  },
});
const call = (path: string, cookie = "") =>
  app.request(
    `http://localhost${path}`,
    { headers: { "Sec-Fetch-Site": "same-origin", Cookie: cookie } },
    env,
  );
const cookiesOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
async function loginAs(next: GoogleProfile, door: Realm) {
  profile = next;
  const start = await call(`/auth/google/start?door=${door}`);
  const state = new URL(start.headers.get("Location") ?? "").searchParams.get("state");
  return call(`/auth/google/callback?code=kode&state=${state}`, cookiesOf(start));
}
const google = (sub: string, id: string, hostedDomain: string | null = "contoh.test") => ({
  sub,
  email: `${id}@contoh.test`,
  hostedDomain,
});
const rowsOf = async (query: string) => (await env.DB.prepare(query).all()).results;
const count = async (table: string) => (await rowsOf(`SELECT 1 FROM ${table}`)).length;
/** Semua yang tidak boleh berubah saat login ditolak. */
const identities = async () => [
  await rowsOf("SELECT * FROM users ORDER BY id"),
  await rowsOf("SELECT * FROM user_roles ORDER BY user_id, role_id"),
];
const denials = () =>
  rowsOf(
    "SELECT actor_user_id, entity_type, entity_id, metadata_json FROM audit_logs WHERE action = 'session.denied' ORDER BY entity_id",
  );
const conflictOf = (...ids: string[]) =>
  ids.sort().map((entity_id) => ({
    actor_user_id: null,
    entity_type: "user",
    entity_id,
    metadata_json: '{"reason":"identitas-bertabrakan"}',
  }));
/** Alasan yang sama dengan akun tak dikenal yang tidak mendapat bukti pendaftaran. */
const unknownAt = {
  internal: "/app/masuk?gagal=belum-terdaftar",
  member: "/portal/masuk?gagal=pendaftaran-ditutup",
};
/** Seluruh yang terlihat browser, kecuali nomor permintaannya. */
const visible = async (response: Response) => ({
  status: response.status,
  headers: [...response.headers].filter(([name]) => name !== "x-request-id"),
  body: await response.text(),
});
const roles = { internal: ["role-qa"], member: ["role-member"] };

beforeEach(async () => {
  approved = true;
  begun = 0;
  await env.DB.batch(
    [
      "DELETE FROM service_case_history",
      "DELETE FROM service_cases",
      "DELETE FROM members",
      "DELETE FROM consent_records",
      "DELETE FROM member_onboarding",
      "UPDATE member_registration SET is_open = 1, consent_version = 'uji' WHERE id = 1",
    ].map((query) => env.DB.prepare(query)),
  );
  await clearIdentity();
});

describe("ID Google cocok dengan akun A, emailnya milik akun B", () => {
  const cases = (["internal", "member"] as const).flatMap((a) =>
    (["internal", "member"] as const).flatMap((b) =>
      (["internal", "member"] as const).map((door) => [a, b, door] as const),
    ),
  );
  it.each(cases)("A %s, B %s, pintu %s: ditolak tanpa sisa", async (a, b, door) => {
    await addUser({ id: "a", realm: a, googleSub: "g-a", roles: roles[a] });
    await addUser({ id: "b", realm: b, roles: roles[b] });
    const before = await identities();
    const response = await loginAs(google("g-a", "b"), door);
    expect(response.headers.get("Location")).toBe(unknownAt[door]);
    expect(cookiesOf(response)).not.toMatch(/(session|onboarding)=\S/);
    expect([await count("sessions"), await count("member_onboarding"), begun]).toEqual([0, 0, 0]);
    expect(await identities()).toEqual(before);
    expect(await denials()).toEqual(conflictOf("a", "b"));
  });

  it.each([
    ["B sudah tertaut", { googleSub: "g-b" }, "contoh.test"],
    ["B nonaktif", { status: "disabled" }, "contoh.test"],
    ["emailnya tidak dijamin Google", {}, null],
  ] as const)("tetap ditolak saat %s", async (_, other, hostedDomain) => {
    await addUser({ id: "a", googleSub: "g-a" });
    await addUser({ id: "b", ...other });
    const before = await identities();
    const response = await loginAs(google("g-a", "b", hostedDomain), "internal");
    expect(response.headers.get("Location")).toBe(unknownAt.internal);
    expect(await count("sessions")).toBe(0);
    expect(await identities()).toEqual(before);
  });

  it("A nonaktif: jawabannya sama, jadi keadaan akunnya tidak terbaca", async () => {
    await addUser({ id: "a", googleSub: "g-a", status: "disabled" });
    await addUser({ id: "b" });
    const response = await loginAs(google("g-a", "b"), "internal");
    expect(response.headers.get("Location")).toBe(unknownAt.internal);
  });

  const situations = (["internal", "member"] as const).flatMap((door) =>
    ([true, false] as const).flatMap((open) =>
      (["contoh.test", null] as const).map((hd) => [door, open, hd] as const),
    ),
  );
  it.each(situations)(
    "pintu %s, pendaftaran terbuka %s, domain %s: browser tidak bisa membedakannya",
    async (door, open, hostedDomain) => {
      await addUser({ id: "a", googleSub: "g-a" });
      await addUser({ id: "b", realm: "member" });
      approved = open;
      const conflict = await loginAs(google("g-a", "b", hostedDomain), door);
      expect([await count("sessions"), await count("member_onboarding"), begun]).toEqual([0, 0, 0]);
      expect(await denials()).toEqual(conflictOf("a", "b"));
      // Orang tak dikenal yang emailnya dijamin memang ditawari pendaftaran saat terbuka, jadi
      // pembandingnya kegagalan mendapat bukti: jawabannya sama dengan saat pendaftaran tertutup.
      if (door === "member" && open && hostedDomain) approved = false;
      const unknown = await loginAs(google("g-asing", "asing", hostedDomain), door);
      expect(await visible(conflict)).toEqual(await visible(unknown));
      expect(conflict.headers.get("Location")).not.toMatch(/periksa|tabrak|konflik|lanjut/);
    },
  );

  it("sesi yang sudah ada milik kedua akun tidak tersentuh", async () => {
    await addUser({ id: "a", googleSub: "g-a" });
    await addUser({ id: "b", googleSub: "g-b" });
    const sessions = [
      cookiesOf(await loginAs(google("g-a", "a"), "internal")),
      cookiesOf(await loginAs(google("g-b", "b"), "internal")),
    ];
    await loginAs(google("g-a", "b"), "internal");
    for (const [index, id] of ["a", "b"].entries()) {
      const response = await call("/api/v1/me", sessions[index]);
      expect(meResponseSchema.parse(await response.json()).data.id).toBe(id);
    }
  });

  it("audit dan catatan server tidak memuat email, ID Google, atau token", async () => {
    await addUser({ id: "a", googleSub: "g-a" });
    await addUser({ id: "b" });
    const lines: string[] = [];
    for (const level of ["info", "warn", "error"] as const)
      vi.spyOn(console, level).mockImplementation((line) => void lines.push(String(line)));
    await loginAs(google("g-a", "b"), "internal");
    vi.restoreAllMocks();
    const stored = JSON.stringify(await rowsOf("SELECT * FROM audit_logs"));
    expect(lines.join("\n")).toContain("/auth/google/callback");
    for (const text of [stored, lines.join("\n")])
      expect(text).not.toMatch(/contoh\.test|g-a|kode|state=/);
    const history = await auditServices(env).listAuditLogs({
      pageSize: 25,
      action: "session.denied",
    });
    expect(history.data.map(({ target, details }) => [target.name, details])).toEqual(
      ["b", "a"].map((id) => [
        `Nama ${id}`,
        [{ label: "Alasan", value: "Akun Google dan emailnya cocok dengan dua akun berbeda" }],
      ]),
    );
  });
});

describe("tanpa tabrakan, perilakunya tetap", () => {
  it.each(["internal", "member"] as const)(
    "%s: penautan pertama, login berikutnya, dan email yang berganti",
    async (realm) => {
      await addUser({ id: "a", realm, roles: roles[realm] });
      await addUser({ id: "b", realm, googleSub: "g-b" });
      const home = realm === "member" ? "/portal" : "/app";
      for (const id of ["a", "a", "belum-dipakai"])
        expect((await loginAs(google("g-a", id), realm)).headers.get("Location")).toBe(home);
      expect(await rowsOf("SELECT google_sub, email FROM users WHERE id = 'a'")).toEqual([
        { google_sub: "g-a", email: "a@contoh.test" },
      ]);
      expect(await denials()).toEqual([]);
    },
  );

  it("akun yang belum dikenal tetap ditawari pendaftaran saat terbuka", async () => {
    await addUser({ id: "a", googleSub: "g-a" });
    const response = await loginAs(google("g-baru", "baru"), "member");
    expect(response.headers.get("Location")).toBe("/portal/masuk?lanjut=daftar");
    expect([await count("member_onboarding"), begun]).toEqual([1, 1]);
  });
});

describe("berubah di antara pembacaan akun dan pembuatan sesi", () => {
  /** `rival` berjalan sesudah akunnya dibaca, tepat sebelum sesinya dibuat. */
  const loginAfter = (next: GoogleProfile, rival: () => Promise<unknown>, realm: Realm) => {
    const sessions = new D1SessionRepository(env.DB);
    const read = sessions.findAccounts.bind(sessions);
    let done = false;
    sessions.findAccounts = async (identity) => {
      const found = await read(identity);
      if (!done) {
        done = true;
        await rival();
      }
      return found;
    };
    return createLoginWithGoogle({ sessions, now: () => Date.now() })(next, realm);
  };
  const conflict = { ok: false, reason: "belum-terdaftar", mayRegister: false };

  it.each(["internal", "member"] as const)(
    "akun lain dibuat dengan email itu (%s)",
    async (other) => {
      await addUser({ id: "a", googleSub: "g-a" });
      const result = await loginAfter(
        google("g-a", "b"),
        () => addUser({ id: "b", realm: other }),
        "internal",
      );
      expect(result).toEqual(conflict);
      expect(await count("sessions")).toBe(0);
      expect(await denials()).toEqual(conflictOf("a", "b"));
    },
  );

  it("ID Google itu ditautkan ke akun lain saat penautan pertama", async () => {
    await addUser({ id: "a" });
    const result = await loginAfter(
      google("g-x", "a"),
      () => addUser({ id: "b", googleSub: "g-x" }),
      "internal",
    );
    expect(result).toEqual(conflict);
    expect(await count("sessions")).toBe(0);
    expect(await rowsOf("SELECT google_sub FROM users WHERE id = 'a'")).toEqual([
      { google_sub: null },
    ]);
  });

  it("akun yang belum tertaut tidak ditautkan bila emailnya sudah bukan email itu", async () => {
    await addUser({ id: "a" });
    const result = await loginAfter(
      google("g-x", "a"),
      () => env.DB.exec("UPDATE users SET email_normalized = 'lain@contoh.test' WHERE id = 'a'"),
      "internal",
    );
    expect(result).toEqual({ ok: false, reason: "belum-terdaftar", mayRegister: false });
    expect(await count("sessions")).toBe(0);
    expect(await rowsOf("SELECT google_sub FROM users WHERE id = 'a'")).toEqual([
      { google_sub: null },
    ]);
  });

  it("di pintu Member, tabrakan yang muncul di tengah login tidak boleh mendaftar", async () => {
    await addUser({ id: "a", realm: "member", googleSub: "g-a" });
    const result = await loginAfter(google("g-a", "b"), () => addUser({ id: "b" }), "member");
    expect(result).toEqual({ ok: false, reason: "pendaftaran-ditutup", mayRegister: false });
    expect(await denials()).toEqual(conflictOf("a", "b"));
  });

  it("login biasa yang bersamaan dengan yang bertabrakan: hanya yang sah mendapat sesi", async () => {
    await addUser({ id: "a", googleSub: "g-a" });
    await addUser({ id: "b", googleSub: "g-b" });
    const login = createLoginWithGoogle({
      sessions: new D1SessionRepository(env.DB),
      now: () => Date.now(),
    });
    const results = await Promise.all([
      login(google("g-a", "a")),
      login(google("g-a", "b")),
      login(google("g-b", "b")),
    ]);
    expect(results.map(({ ok }) => ok)).toEqual([true, false, true]);
    expect(await rowsOf("SELECT user_id FROM sessions ORDER BY user_id")).toEqual([
      { user_id: "a" },
      { user_id: "b" },
    ]);
  });
});
