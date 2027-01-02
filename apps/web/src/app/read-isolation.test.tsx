import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { board, card } from "../../test/crm-board";
import { denied, meData, openApp, type Replies } from "../../test/render-app";

/**
 * TD-26: tujuh layar yang terbukti mencampur dua akun, ditambah pengaturan. Cookie sudah milik orang
 * lain selagi `/me` di tab ini belum tahu. Server tiruan memeriksa penandanya seperti `sameActor`.
 * Beranda diuji di features/home/home-account.test.tsx.
 */
const ALL = [
  "clients.read",
  "clients.notes.read",
  "consultants.read",
  "users.manage",
  "audit-logs.read",
  "master-data.manage",
  "crm-stages.manage",
];
type Person = ReturnType<typeof meData>;
const A = meData("a", "Dimas", ALL);
const B = meData("b", "Eka", ALL);
const secret = ({ name }: Pick<Person, "name">) => `Rahasia ${name}`;

const ok = (data: unknown) => Response.json({ data });
const paged = (data: unknown[], extra = {}) =>
  Response.json({ data, meta: { page: 1, pageSize: 25, total: data.length }, ...extra });
const followUp = (pic: string) => ({
  id: "f1",
  state: "active",
  dueOn: "2027-01-05",
  pic: { id: "u9", label: pic },
  channel: null,
  summary: null,
  nextAction: null,
  noNextReason: null,
  createdBy: "Alya",
  createdAt: "2026-12-26T01:00:00.000Z",
  closedAt: null,
});
const NO_FOLLOW_UP = {
  marker: { status: "never", dueOn: null },
  today: "2026-12-26",
  active: null,
  history: [],
};

/** Jawaban server untuk pengguna yang masuk. Isi rahasianya hanya di layar yang sedang diuji. */
const SERVER: Record<string, (text: string) => Response> = {
  "/crm/board": (text) => ok(board({ "Klien Baru": { cards: [card("k1", text)] } })),
  "/clients/k1": (text) =>
    ok({ id: "k1", version: 3, groups: { summary: { businessName: text, sector: null } } }),
  "/clients/k1/stages": () => ok({ version: 3, history: [], moves: [] }),
  "/clients/k1/followups": (text) =>
    ok({
      ...NO_FOLLOW_UP,
      marker: { status: "scheduled", dueOn: "2027-01-05" },
      active: followUp(text),
    }),
  "/clients/filter-options": () => ok({ stages: [], sectors: [], sources: [], pics: [] }),
  "/clients/search": () => paged([], { stageCounts: [] }),
  "/consultants": (text) =>
    paged([
      {
        id: "c1",
        code: "CIC-K-0001",
        name: text,
        nickname: "Orang",
        cityCode: "3201",
        cityName: "Kabupaten Bogor",
        provinceCode: "32",
        provinceName: "Jawa Barat",
        cohortLabel: "Angkatan 3",
        expertise: [],
        isAvailable: true,
        archivedAt: null,
        version: 1,
      },
    ]),
  "/consultants/filter-options": () => ok([]),
  "/admin/users": (text) =>
    paged([
      {
        id: "u9",
        name: text,
        email: "u9@contoh.test",
        status: "active",
        roles: [{ id: "role-qa", name: "QA" }],
        lastLoginAt: null,
        version: 1,
      },
    ]),
  "/admin/roles": () => ok([]),
  "/admin/audit-logs": (text) =>
    Response.json({
      data: [
        {
          id: "1766458800000-2",
          occurredAt: "2026-12-23T03:00:00.000Z",
          actor: { id: "u9", name: text },
          action: "user.updated",
          target: { type: "user", name: "Citra" },
          details: [],
        },
      ],
      meta: { pageSize: 25, newer: null, older: null },
    }),
  "/me/sessions": (text) =>
    paged([
      {
        id: `2.${"b".repeat(43)}`,
        current: false,
        browser: text,
        os: "Windows",
        createdAt: 1700000000000,
        lastSeenAt: 1700001000000,
      },
    ]),
  "/admin/options": (text) =>
    paged([{ id: "o1", set: "expertise", code: "o1", label: text, isActive: true, version: 1 }]),
  "/crm/settings": (text) =>
    ok({
      columns: [{ key: "new", label: text, version: 1 }],
      stages: [{ key: "lead_in", label: "Lead masuk", columnKey: "new", version: 1 }],
    }),
};

/** `reopens`: layarnya tetap terbuka untuk akun baru. Rincian klien ditutup oleh batas akun. */
const SCREENS: [name: string, path: string, endpoint: string, reopens: boolean][] = [
  ["papan CRM", "/app/crm", "/crm/board", true],
  ["rincian klien", "/app/klien/k1", "/clients/k1", false],
  ["follow up klien", "/app/klien/k1", "/clients/k1/followups", false],
  ["daftar konsultan", "/app/konsultan", "/consultants", true],
  ["daftar pengguna", "/app/pengguna", "/admin/users", true],
  ["riwayat aktivitas", "/app/riwayat-aktivitas", "/admin/audit-logs", true],
  ["perangkat", "/app/perangkat", "/me/sessions", true],
  ["kategori", "/app/kategori", "/admin/options", true],
  ["tahap klien", "/app/tahap-klien", "/crm/settings", true],
];

type Sent = { path: string; sender: string | null };
const sent = (): Sent[] =>
  vi.mocked(fetch).mock.calls.map(([url, init]) => ({
    path: (String(url).split("?")[0] ?? "").replace("/api/v1", ""),
    sender: new Headers(init?.headers).get(EXPECTED_ACTOR_HEADER),
  }));
const sendersTo = (endpoint: string) =>
  sent()
    .filter(({ path }) => path === endpoint)
    .map(({ sender }) => sender);
const UNBOUND = /^\/(me|health|regions\/\w+)$/;
const unnamed = () => sent().filter(({ path, sender }) => sender === null && !UNBOUND.test(path));

let stopWatching = () => {};
afterEach(() => stopWatching());

function setup(path: string, endpoint: string, shown: Person, session: Person) {
  const client = createQueryClient();
  // Follow up baru diminta sesudah rinciannya terbuka, jadi di sana akunnya berganti tepat saat itu.
  const isNested = endpoint.endsWith("/followups");
  const server = {
    session: isNested ? shown : session,
    next: isNested ? session : null,
    /** Jawaban `/me` yang sudah usang saat tiba; sesudah itu menurut cookie. */
    stale: shown as Person | null,
    hold: null as Promise<Response> | null,
  };
  /** Setiap saat rahasia satu orang tampil di layar orang lain. */
  const mixed: string[] = [];
  const watcher = new MutationObserver(() => {
    const account = document.querySelector('[aria-label^="Menu akun"]')?.getAttribute("aria-label");
    const text = document.body.textContent ?? "";
    for (const [reader, other] of [
      [A, B],
      [B, A],
    ] as const)
      if (account?.endsWith(reader.name) && text.includes(secret(other)))
        mixed.push(`${secret(other)} di layar ${reader.name}`);
  });
  watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
  stopWatching = () => watcher.disconnect();

  const replies: Replies = {
    "GET /api/v1/me": () => {
      const answer = ok(server.stale ?? server.session);
      server.stale = null;
      return answer;
    },
    "GET /api/v1/health": () =>
      ok({ status: "ok", environment: "production", version: "uji", checks: { database: "ok" } }),
    "GET /api/v1/regions/provinces": () => ok([]),
  };
  for (const [route, reply] of Object.entries(SERVER)) {
    const method = route === "/clients/search" ? "POST" : "GET";
    replies[`${method} /api/v1${route}`] = () => {
      if (route === endpoint && server.next) [server.session, server.next] = [server.next, null];
      if (sent().at(-1)?.sender !== server.session.id)
        return denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti.");
      if (route === endpoint && server.hold) return server.hold;
      return reply(route === endpoint ? secret(server.session) : "Contoh");
    };
  }
  openApp(path, replies, client);
  const cached = () =>
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map(({ state }) => state.data),
    );
  const become = async (next: Person) => {
    Object.assign(server, { session: next, next: null, stale: null, hold: null });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
  };
  return { server, mixed, cached, become };
}
const menuOf = ({ name }: Person) => screen.findByRole("button", { name: `Menu akun ${name}` });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe.each(SCREENS)("%s", (_, path, endpoint, reopens) => {
  it.each([
    ["A lalu B", A, B],
    ["B lalu A", B, A],
  ])("%s, sedangkan /me belum tahu: tidak pernah tercampur", async (_name, opener, current) => {
    const { mixed, cached } = setup(path, endpoint, opener, current);
    await menuOf(current);
    if (reopens)
      expect((await screen.findAllByText(new RegExp(secret(current)))).length).toBeGreaterThan(0);
    await settle();
    expect(mixed).toEqual([]);
    // Permintaan pembuka lama tidak diulang atas nama akun baru; layar barunya meminta sendiri.
    expect(sendersTo(endpoint)).toEqual(reopens ? [opener.id, current.id] : [opener.id]);
    expect(unnamed()).toEqual([]);
    expect(cached()).not.toContain(secret(opener));
  });

  it("jawaban A yang terlambat dibuang sesudah layarnya milik B", async () => {
    let answer: (response: Response) => void = () => {};
    const { server, mixed, cached, become } = setup(path, endpoint, A, A);
    server.hold = new Promise((resolve) => {
      answer = resolve;
    });
    await waitFor(() => expect(sendersTo(endpoint)).toHaveLength(1));
    await become(B);
    await menuOf(B);
    await act(async () => answer(SERVER[endpoint]?.(secret(A)) ?? Response.error()));
    await settle();
    expect(mixed).toEqual([]);
    expect(document.body.textContent).not.toContain(secret(A));
    expect(cached()).not.toContain(secret(A));
  });

  it("yang sudah tampil hilang begitu akunnya berganti", async () => {
    const { mixed, cached, become } = setup(path, endpoint, A, A);
    await screen.findAllByText(new RegExp(secret(A)));
    await become(B);
    await menuOf(B);
    await settle();
    expect(document.body.textContent).not.toContain(secret(A));
    expect(cached()).not.toContain(secret(A));
    expect(mixed).toEqual([]);
  });

  it("izin dicabut selagi menunggu: jawaban dengan izin lama tidak dipakai", async () => {
    let answer: (response: Response) => void = () => {};
    const { server, cached, become } = setup(path, endpoint, A, A);
    server.hold = new Promise((resolve) => {
      answer = resolve;
    });
    await waitFor(() => expect(sendersTo(endpoint)).toHaveLength(1));
    await become(meData(A.id, A.name, []));
    await act(async () => answer(SERVER[endpoint]?.("Izin lama") ?? Response.error()));
    await settle();
    expect(document.body.textContent).not.toContain("Izin lama");
    expect(cached()).not.toContain("Izin lama");
  });
});

it("beberapa pembacaan ditolak bersamaan: satu pemulihan, tanpa putaran", async () => {
  const { mixed } = setup("/app/klien/k1", "/clients/k1", A, B);
  await menuOf(B);
  await settle();
  // Sekali untuk A, dan sekali sesudah ditolak.
  expect(sent().filter(({ path }) => path === "/me")).toHaveLength(2);
  expect(mixed).toEqual([]);
});

it.each(["ACTOR_MISMATCH", "CONFLICT"])(
  "satu alamat terus ditolak (%s) dan yang lain diterima: galatnya tampil, tanpa putaran",
  async (code) => {
    let asked = 0;
    // Berhenti menjawab sesudah batas, supaya putaran terlihat sebagai angka, bukan test yang macet.
    const limited = (reply: () => Response) => () => {
      asked += 1;
      return asked > 40 ? new Promise<Response>(() => {}) : reply();
    };
    openApp("/app/klien", {
      "GET /api/v1/me": limited(() => ok(A)),
      "POST /api/v1/clients/search": limited(() => paged([], { stageCounts: [] })),
      "GET /api/v1/clients/filter-options": limited(() => denied(409, code, "Muat ulang halaman.")),
      "GET /api/v1/regions/provinces": () => ok([]),
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(screen.getAllByText("Muat ulang halaman.").length).toBeGreaterThan(0);
    expect(asked).toBeLessThan(10);
  },
);
