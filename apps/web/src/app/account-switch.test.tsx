import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies } from "../../test/render-app";

/**
 * Temuan F1, F2, F5, dan F6 dari tinjauan PR #67: apa pun yang dibuka, diisi, atau diumumkan untuk
 * pengguna A tidak tersisa di layar B, juga di header, dan juga bila jawabannya datang terlambat.
 * Alamat dimulai ulang bersama layarnya.
 */
const ALL = ["users.manage", "master-data.manage", "audit-logs.read"];
const SECRET = "RahasiaA";
const device = {
  id: `2.${"b".repeat(43)}`,
  current: false,
  browser: SECRET,
  os: "Windows",
  createdAt: 1700000000000,
  lastSeenAt: 1700001000000,
};
const option = (id: string, label: string) => ({
  id,
  set: "expertise",
  code: id,
  label,
  isActive: true,
  version: 1,
});
const user = {
  id: "u9",
  name: SECRET,
  email: "rahasia-a@contoh.test",
  status: "active",
  roles: [{ id: "role-qa", name: "QA" }],
  lastLoginAt: null,
  version: 4,
};
const later = () => {
  let answer: (response: Response) => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return { promise, answer: (response: Response) => act(async () => answer(response)) };
};
const paged = (data: unknown[]) =>
  Response.json({ data, meta: { page: 1, pageSize: 25, total: data.length } });
const text = () => document.body.textContent ?? "";
const writes = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method !== undefined && init.method !== "GET");

/** Semua daftar berisi data A untuk A, dan kosong untuk B. */
function open(path: string, replies: Replies = {}, permissions = ALL) {
  const session = { id: "a", permissions };
  const client = createQueryClient();
  const mine = (...data: unknown[]) => paged(session.id === "a" ? data : []);
  const router = openApp(
    path,
    {
      "GET /api/v1/me": () =>
        Response.json({ data: meData(session.id, `Orang ${session.id}`, session.permissions) }),
      "GET /api/v1/me/sessions": () => mine(device),
      "GET /api/v1/admin/options": () => mine(option("o1", SECRET), option("o2", "Lain")),
      "GET /api/v1/admin/users": () => mine(user),
      "GET /api/v1/admin/roles": () => Response.json({ data: user.roles }),
      ...replies,
    },
    client,
  );
  return {
    client,
    router,
    /** Akun berganti di tab lain, dan tab ini mengetahuinya lewat `/me`. */
    async switchTo(id: string, next = permissions) {
      Object.assign(session, { id, permissions: next });
      await act(() => client.invalidateQueries({ queryKey: ["me"] }));
      await screen.findByRole("button", { name: `Menu akun Orang ${id}` });
    },
    session,
  };
}
const click = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name }));
const inDialog = (name: string) => within(screen.getByRole("dialog")).getByRole("button", { name });
const nothingLeft = async () => {
  await waitFor(() => expect(text()).not.toContain(SECRET));
  expect(screen.queryByRole("dialog")).toBeNull();
};
const RESTARTED = /Isian yang belum disimpan dibuang/;

const OPENED: [name: string, path: string, open: () => Promise<unknown>][] = [
  ["konfirmasi akhiri sesi", "/app/perangkat", () => click(/^Akhiri sesi RahasiaA/)],
  ["konfirmasi nonaktifkan pilihan", "/app/kategori", () => click("Nonaktifkan RahasiaA")],
  ["formulir ubah pilihan", "/app/kategori", () => click("Ubah RahasiaA")],
  ["formulir ubah pengguna", "/app/pengguna", () => click("Ubah RahasiaA")],
  [
    "draf pilihan baru",
    "/app/kategori",
    async () => {
      await click("Tambah pilihan");
      await userEvent.type(screen.getByLabelText("Nama"), SECRET);
    },
  ],
];

describe.each([
  ["izin sama", ALL],
  ["izin lain", ["master-data.manage"]],
])("yang sedang dibuka A hilang saat berganti ke akun dengan %s", (_, permissions) => {
  it.each(OPENED)("%s", async (_name, path, openIt) => {
    const app = open(path);
    await openIt();
    expect(screen.getByRole("dialog")).toBeTruthy();
    await app.switchTo("b", permissions);
    await nothingLeft();
    expect(screen.getByText(RESTARTED)).toBeTruthy();
    expect(writes()).toEqual([]);
    expect(
      JSON.stringify(
        app.client
          .getQueryCache()
          .getAll()
          .map(({ state }) => state.data),
      ),
    ).not.toContain(user.email);
  });
});

it("menu akun yang terbuka di header ikut tertutup", async () => {
  const app = open("/app/perangkat");
  await click("Menu akun Orang a");
  expect(screen.getByRole("button", { name: "Keluar" })).toBeTruthy();
  await app.switchTo("b");
  expect(screen.queryByRole("button", { name: "Keluar" })).toBeNull();
});

it.each([
  ["pencarian", "/app/pengguna?q=RahasiaA&page=2", "/app/pengguna"],
  ["filter", "/app/kategori?status=active", "/app/kategori"],
])("%s milik A tidak terbawa di alamat", async (_, path, expected) => {
  const app = open(path);
  await screen.findByRole("button", { name: "Menu akun Orang a" });
  await app.switchTo("b");
  await waitFor(() =>
    expect(app.router.state.location.pathname + app.router.state.location.search).toBe(expected),
  );
  await nothingLeft();
  expect(screen.queryByDisplayValue(SECRET)).toBeNull();
  // Permintaan milik B tidak pernah membawa pencarian A.
  const calls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
  expect(calls.slice(calls.lastIndexOf("/api/v1/me")).join()).not.toContain(SECRET);
});

const SAVES: [
  name: string,
  path: string,
  route: string,
  save: () => Promise<unknown>,
  done: string,
][] = [
  [
    "mengakhiri sesi",
    "/app/perangkat",
    `DELETE /api/v1/me/sessions/${device.id}`,
    async () => {
      await click(/^Akhiri sesi RahasiaA/);
      await userEvent.click(inDialog("Akhiri sesi"));
    },
    "Sesi perangkat telah diakhiri.",
  ],
  [
    "menonaktifkan pilihan",
    "/app/kategori",
    "PATCH /api/v1/admin/options/o1",
    async () => {
      await click("Nonaktifkan RahasiaA");
      await userEvent.click(inDialog("Nonaktifkan"));
    },
    "Pilihan dinonaktifkan.",
  ],
  [
    "mengurutkan pilihan",
    "/app/kategori",
    "POST /api/v1/admin/options/o1/move",
    () => click("Turunkan RahasiaA"),
    "Urutan pilihan disimpan.",
  ],
  [
    "mengubah pilihan",
    "/app/kategori",
    "PATCH /api/v1/admin/options/o1",
    async () => {
      await click("Ubah RahasiaA");
      await userEvent.type(screen.getByLabelText("Nama"), "x");
      await userEvent.click(inDialog("Simpan"));
    },
    "Perubahan disimpan.",
  ],
  [
    "mengubah pengguna",
    "/app/pengguna",
    "PATCH /api/v1/admin/users/u9",
    async () => {
      await click("Ubah RahasiaA");
      await screen.findByLabelText("QA");
      await userEvent.click(inDialog("Simpan"));
    },
    "Perubahan disimpan.",
  ],
];
const success = (route: string) =>
  route.startsWith("DELETE")
    ? new Response(null, { status: 204 })
    : Response.json({ data: route.includes("users") ? user : option("o1", SECRET) });

describe.each(SAVES)("%s", (_, path, route, save, done) => {
  it("menyebut pengguna yang memulainya, dan hasilnya diumumkan", async () => {
    open(path, { [route]: () => success(route) });
    await save();
    expect(await screen.findByText(done)).toBeTruthy();
    expect(new Headers(writes()[0]?.[1]?.headers).get(EXPECTED_ACTOR_HEADER)).toBe("a");
  });

  it("pesan berhasil A hilang begitu akunnya berganti", async () => {
    const app = open(path, { [route]: () => success(route) });
    await save();
    await screen.findByText(done);
    await app.switchTo("b");
    expect(screen.queryByText(done)).toBeNull();
  });

  it.each([
    ["berhasil", () => success(route)],
    ["gagal", () => denied(500, "INTERNAL", `Gagal ${SECRET}`)],
    ["bentrok", () => denied(409, "CONFLICT", `Bentrok ${SECRET}`)],
  ])("jawaban %s yang terlambat tidak tampil di akun baru", async (_name, reply) => {
    const slow = later();
    const app = open(path, { [route]: () => slow.promise });
    await save();
    await waitFor(() => expect(writes()).toHaveLength(1));
    await app.switchTo("b");
    await slow.answer(reply());
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(screen.queryByText(done)).toBeNull();
    await nothingLeft();
    expect(writes()).toHaveLength(1);
  });

  it("server menolak karena akunnya sudah berganti: ditutup, dijelaskan, tidak diulang", async () => {
    // `/me` ditahan, supaya penjelasan milik layarnya terlihat sebelum digantikan milik batas akun.
    const reading = later();
    let asked = 0;
    const app = open(path, {
      "GET /api/v1/me": () =>
        asked++ === 0 ? Response.json({ data: meData("a", "Orang a", ALL) }) : reading.promise,
      [route]: () => denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti."),
    });
    await save();
    expect(await screen.findByText(/jadi tidak ada yang disimpan/)).toBeTruthy();
    await nothingLeft();
    app.session.id = "b";
    await reading.answer(Response.json({ data: meData("b", "Orang b", ALL) }));
    await screen.findByRole("button", { name: "Menu akun Orang b" });
    expect(screen.getByText(RESTARTED)).toBeTruthy();
    await nothingLeft();
    expect(writes()).toHaveLength(1);
  });
});

it("izin yang berubah pada akun yang sama tidak membuang pekerjaannya", async () => {
  const app = open("/app/kategori?status=active");
  await click("Tambah pilihan");
  await userEvent.type(screen.getByLabelText("Nama"), "Draf");
  await app.switchTo("a", ["master-data.manage"]);
  expect((screen.getByLabelText("Nama") as HTMLInputElement).value).toBe("Draf");
  expect(app.router.state.location.search).toBe("?status=active");
  expect(screen.queryByText(RESTARTED)).toBeNull();
});

it("izin berubah selagi menyimpan pengguna: jawaban lamanya tidak diumumkan (PR #67, F5)", async () => {
  const slow = later();
  const app = open("/app/pengguna", { "PATCH /api/v1/admin/users/u9": () => slow.promise });
  await click("Ubah RahasiaA");
  await screen.findByLabelText("QA");
  await userEvent.click(inDialog("Simpan"));
  await app.switchTo("a", ["users.manage"]);
  await slow.answer(Response.json({ data: user }));
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(screen.queryByText("Perubahan disimpan.")).toBeNull();
});

it("izin berubah selagi menyimpan pilihan: formulirnya ditutup dan hasilnya diumumkan", async () => {
  const slow = later();
  const app = open("/app/kategori", { "PATCH /api/v1/admin/options/o1": () => slow.promise });
  await click("Ubah RahasiaA");
  await userEvent.type(screen.getByLabelText("Nama"), "x");
  await userEvent.click(inDialog("Simpan"));
  await app.switchTo("a", ["master-data.manage"]);
  await slow.answer(Response.json({ data: option("o1", SECRET) }));
  expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("riwayat aktivitas milik sesi A tidak tertinggal di memori", async () => {
  const app = open("/app/perangkat");
  app.client.setQueryDefaults(["audit-logs"], { gcTime: 60_000 });
  await act(async () => {
    await app.router.navigate("/app/riwayat-aktivitas");
  });
  await waitFor(() =>
    expect(app.client.getQueryCache().findAll({ queryKey: ["audit-logs"] })).toHaveLength(1),
  );
  expect(app.client.getQueryCache().findAll({ queryKey: ["audit-logs"] })[0]?.meta).toEqual({
    sensitive: true,
  });
});
