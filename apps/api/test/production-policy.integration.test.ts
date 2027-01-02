import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import {
  containmentProblems,
  operationalProblems,
  PRIVATE_READS,
  PRIVATE_WRITES,
} from "../../../scripts/production-policy.mjs";
import { createApp } from "../src/app";
import { clearIdentity } from "./fixtures";

/**
 * Pemeriksaan sesudah rilis production dijalankan terhadap aplikasi yang sebenarnya, dengan WAF
 * tiruan. Bila perilaku aplikasi atau pemeriksaannya berubah sendiri-sendiri, test ini gagal.
 */
const BASE = "https://coreisecconsulting.my.id";
const VERSION = "a".repeat(40);
const PRODUCTION = {
  APP_ENV: "production",
  APP_VERSION: VERSION.slice(0, 7),
  PUBLIC_DIRECTORY: "closed",
  GOOGLE_CLIENT_ID: "klien-uji",
  GOOGLE_CLIENT_SECRET: "rahasia-uji",
  MEMBER_TURNSTILE_SITE_KEY: "0x4AAAAAAAcontohcontoh00",
  TURNSTILE_SECRET: "rahasia-turnstile-uji",
  MEMBER_REGISTRATION_APPROVED: "true",
};
const BLOCKED = "<!DOCTYPE html><title>Attention Required! | Cloudflare</title>";

type Waf = (path: string, method: string) => boolean;
/** Aturan operasional yang disetujui: hanya pengiriman pendaftaran Member. */
const operationalWaf: Waf = (path, method) =>
  method === "POST" && path.startsWith("/api/v1/public/members");
/** Aturan lama: semua API dan login kecuali health. */
const containedWaf: Waf = (path) => /^\/(api|auth)\//.test(path) && path !== "/api/v1/health";

type Setup = {
  waf?: Waf;
  bindings?: Record<string, unknown>;
  /** Mengubah jawaban aplikasi, untuk meniru kerusakan. */
  tamper?: (path: string, response: Response) => Response | Promise<Response>;
};
const calls: string[] = [];

const setup = ({ waf = operationalWaf, bindings = {}, tamper }: Setup = {}) => ({
  base: BASE,
  version: VERSION,
  request: async (url: URL, init: RequestInit) => {
    const method = init.method ?? "GET";
    calls.push(`${method} ${url.pathname}`);
    if (waf(url.pathname, method)) return new Response(BLOCKED, { status: 403 });
    const response = await createApp().request(url.href, init, {
      ...env,
      ...PRODUCTION,
      ...bindings,
    } as unknown as Env);
    return tamper ? tamper(url.pathname, response) : response;
  },
});
const check = (options?: Setup) => operationalProblems(setup(options));
const only = (path: string, change: (response: Response) => Response) => ({
  tamper: (at: string, response: Response) => (at === path ? change(response) : response),
});

const setRegistration = (isOpen: boolean, consentVersion: string) =>
  env.DB.prepare("UPDATE member_registration SET is_open = ?, consent_version = ? WHERE id = 1")
    .bind(isOpen ? 1 : 0, consentVersion)
    .run();

beforeEach(async () => {
  calls.length = 0;
  await clearIdentity();
  await setRegistration(true, "pilot-1");
});

describe("kebijakan production operasional", () => {
  it("lulus pada aplikasi yang sebenarnya, dengan WAF operasional", async () => {
    expect(await check()).toEqual([]);
  });

  it("tidak menulis apa pun ke database", async () => {
    const tables = ["users", "sessions", "audit_logs", "members", "consultants"];
    const count = async () =>
      Promise.all(tables.map((t) => env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first("n")));
    const before = await count();
    await check();
    // Juga bila aturan WAF-nya hilang dan pendaftaran sampai ke aplikasi.
    await check({ waf: () => false });
    expect(await count()).toEqual(before);
  });

  it("hanya memakai alamat yang memang ada, karena alamat yang salah juga menjawab 401", () => {
    const routes = new Set(
      createApp()
        .routes.filter(({ method }) => method !== "ALL")
        .map(({ method, path }) => `${method} ${path}`),
    );
    const used = [...PRIVATE_READS.map((path) => `GET ${path}`), ...PRIVATE_WRITES];
    expect(used.filter((route) => !routes.has(route))).toEqual([]);
  });

  it("mencakup setiap impor dan ekspor", () => {
    const bulk = createApp()
      .routes.filter(({ method, path }) => method === "POST" && /\/(import|export)$/.test(path))
      .map(({ method, path }) => `${method} ${path}`);
    expect(new Set(bulk).size).toBeGreaterThan(0);
    expect([...new Set(bulk)].filter((route) => !PRIVATE_WRITES.includes(route))).toEqual([]);
  });

  it("menolak WAF yang masih menutup login, dan menyebut siapa yang memblokir", async () => {
    const problems = await check({ waf: containedWaf });
    expect(problems.join("\n")).toContain(
      "/auth/options: seharusnya 200, aktual 403 dari Cloudflare",
    );
    expect(problems.join("\n")).toContain("/api/v1/me: tanpa login seharusnya 401");
  });

  it("menolak bila pendaftaran bisa melewati WAF, walau aplikasi tetap menolaknya", async () => {
    expect(await check({ waf: () => false })).toEqual([
      expect.stringMatching(/harus dihentikan WAF.*403 FORBIDDEN dari aplikasi/),
    ]);
  });

  it("menolak aturan WAF yang hanya memberi challenge", async () => {
    const { request, ...rest } = setup();
    const challenged = async (url: URL, init: RequestInit) =>
      url.pathname === "/api/v1/public/members"
        ? new Response(BLOCKED, { status: 403, headers: { "cf-mitigated": "challenge" } })
        : request(url, init);
    expect(await operationalProblems({ ...rest, request: challenged })).toEqual([
      expect.stringContaining("challenge, bukan Block"),
    ]);
  });

  /** Jawaban login asli, dengan cookie Cloudflare di depan dan cookie aplikasi yang bisa dirusak. */
  const withCloudflareCookie = (change: (cookie: string) => string) => ({
    tamper: (path: string, response: Response) => {
      if (path !== "/auth/google/start") return response;
      const headers = new Headers(response.headers);
      const [cookie = ""] = response.headers.getSetCookie();
      headers.delete("Set-Cookie");
      headers.append("Set-Cookie", "__cf_bm=x; Path=/; HttpOnly; Secure; SameSite=None");
      headers.append("Set-Cookie", change(cookie));
      return new Response(null, { status: 302, headers });
    },
  });

  it("tidak terkecoh cookie tambahan dari Cloudflare pada login yang sehat", async () => {
    expect(await check(withCloudflareCookie((cookie) => cookie))).toEqual([]);
  });

  it.each(["HttpOnly", "Secure"])(
    "menolak cookie login tanpa %s, walau cookie Cloudflare memilikinya",
    async (attribute) => {
      const strip = (cookie: string) => cookie.replace(new RegExp(`; ${attribute}`, "i"), "");
      const problems = await check(withCloudflareCookie(strip));
      expect(problems).toHaveLength(2);
      expect(problems[0]).toContain("cookie login tidak dilindungi");
    },
  );

  it("menolak direktori konsultan yang terbuka", async () => {
    const limiter = { limit: async () => ({ success: true }) };
    const open = {
      PUBLIC_DIRECTORY: "open",
      PUBLIC_DIRECTORY_LIMITER: limiter,
      PUBLIC_DIRECTORY_LIST_LIMITER: limiter,
    };
    const tamper = only("/api/v1/public/landing/consultants", () =>
      Response.json({ data: { profiles: [{ displayName: "Nama Rahasia" }], nextPage: null } }),
    );
    const problems = await check({ bindings: open, ...tamper });
    expect(problems).toEqual([expect.stringContaining("direktori konsultan: gerbangnya harus")]);
    expect(problems.join()).not.toContain("Nama Rahasia");
  });

  const NOT_OPEN = [expect.stringContaining("pendaftaran: harus tetap terbuka")];

  it.each([
    ["sakelarnya ditutup", false, "pilot-1"],
    ["teks persetujuannya bukan milik production", true, "uji-development-1"],
  ])("menolak pendaftaran bila %s", async (_, isOpen, consentVersion) => {
    await setRegistration(isOpen, consentVersion);
    expect(await check()).toEqual(NOT_OPEN);
  });

  it.each(["TURNSTILE_SECRET", "MEMBER_TURNSTILE_SITE_KEY", "MEMBER_REGISTRATION_APPROVED"])(
    "menolak pendaftaran tanpa %s, walau sakelarnya terbuka",
    async (name) => {
      expect(await check({ bindings: { [name]: undefined } })).toEqual(NOT_OPEN);
    },
  );

  it("menolak formulir pendaftaran yang terbaca tanpa masuk, tanpa menulis isinya", async () => {
    const tamper = only("/api/v1/public/registration", () =>
      Response.json({ data: { isOpen: true, form: { email: "rahasia@contoh.test" } } }),
    );
    const problems = await check(tamper);
    expect(problems).toEqual(NOT_OPEN);
    expect(problems.join()).not.toContain("rahasia");
  });

  it.each([
    ["Google belum disiapkan", { GOOGLE_CLIENT_ID: undefined, GOOGLE_CLIENT_SECRET: undefined }],
    ["salah lingkungan", { APP_ENV: "development" }],
    ["versi lain", { APP_VERSION: "bbbbbbb" }],
  ])("menolak %s", async (_, bindings) => {
    expect(await check({ bindings })).not.toEqual([]);
  });

  it("menolak akun contoh di halaman masuk, tanpa menulis namanya", async () => {
    const tamper = only("/auth/options", () =>
      Response.json({ data: { google: true, localUsers: [{ id: "x", name: "Alya" }] } }),
    );
    const problems = await check(tamper);
    expect(problems).toEqual([expect.stringContaining("tanpa akun contoh")]);
    expect(problems.join()).not.toContain("Alya");
  });

  it("menolak login yang diarahkan ke tempat lain", async () => {
    const tamper = only("/auth/google/start", (response) => {
      const headers = new Headers(response.headers);
      headers.set("Location", "https://jahat.contoh.test/?redirect_uri=x");
      return new Response(null, { status: 302, headers });
    });
    expect((await check(tamper)).filter((p) => p.includes("tidak menuju Google"))).toHaveLength(2);
  });

  it.each([...PRIVATE_READS.map((path) => `GET ${path}`), ...PRIVATE_WRITES])(
    "menolak %s yang menjawab tanpa login",
    async (route) => {
      const path = route.split(" ")[1] ?? "";
      const problems = await check(only(path, () => Response.json({ data: ["rahasia"] })));
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain(path);
      expect(problems[0]).not.toContain("rahasia");
    },
  );

  it("menolak penolakan yang boleh tersimpan", async () => {
    const tamper = only("/api/v1/clients/filter-options", (response) => {
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "public, max-age=60");
      return new Response(response.body, { status: response.status, headers });
    });
    expect(await check(tamper)).toEqual([
      "/api/v1/clients/filter-options: penolakannya boleh tersimpan",
    ]);
  });
});

describe("penahanan penuh", () => {
  it("lulus dengan aturan WAF lama, dan gagal dengan aturan operasional", async () => {
    expect(await containmentProblems(setup({ waf: containedWaf }))).toEqual([]);
    expect((await containmentProblems(setup())).length).toBeGreaterThan(0);
  });

  it("aturan operasional tidak pernah meminta lebih dari yang perlu", async () => {
    await check();
    // Aturan rate limiting WAF menghitung /auth/ dan /api/v1/public/ per alamat.
    expect(calls.filter((call) => /\/(auth|public)\//.test(call)).length).toBeLessThanOrEqual(6);
  });
});
