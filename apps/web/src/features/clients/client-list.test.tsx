import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies } from "../../../test/render-app";

const OPERATIONS = ["clients.read", "clients.identity.read", "clients.manage"];
const QA = ["clients.read"];
const SECRET = "Pemilik Rahasia";

const row = (id: string, businessName: string, ownerName?: string) => ({
  id,
  code: `CIC-C-000${id.slice(1)}`,
  businessName,
  ...(ownerName && { ownerName }),
  sector: "Kuliner",
  city: "Kabupaten Bogor",
  pic: null,
  stage: { key: "lead_in", label: "Lead masuk" },
  status: "prospect",
  qualification: "needs_data",
  createdAt: "2026-12-25T01:00:00.000Z",
  archivedAt: null,
});
const page = (data: unknown[], total = data.length, meta = {}) =>
  Response.json({
    data,
    meta: { page: 1, pageSize: 25, total, ...meta },
    stageCounts: [
      { key: "lead_in", total },
      { key: "follow_up", total: 0 },
    ],
  });
const ok = (data: unknown) => Response.json({ data });

/** Isi setiap permintaan daftar, dari yang pertama. */
const searches = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => url === "/api/v1/clients/search")
    .map(([, init]) => ({
      body: JSON.parse(String(init?.body)),
      actor: new Headers(init?.headers).get("X-Expected-Actor"),
    }));
const lastSearch = () => searches().at(-1)?.body;
/** Semua alamat yang pernah diminta ke server. */
const urls = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url]) => String(url))
    .join("\n");

function open(path = "/app/klien", permissions = OPERATIONS, extra: Replies = {}) {
  const client = createQueryClient();
  let user = meData("u1", "Alya", permissions);
  const router = openApp(
    path,
    {
      "GET /api/v1/me": () => ok(user),
      "POST /api/v1/clients/search": () => page([row("k1", "Kopi Satu", SECRET)]),
      "GET /api/v1/clients/filter-options": () =>
        ok({
          stages: [
            { id: "lead_in", label: "Lead masuk" },
            { id: "follow_up", label: "Follow up" },
          ],
          sectors: [{ id: "s1", label: "Kuliner" }],
          sources: [{ id: "src1", label: "Event" }],
          pics: [{ id: "u9", label: "Eka" }],
        }),
      "GET /api/v1/regions/provinces": () => ok([{ code: "32", name: "Jawa Barat" }]),
      ...extra,
    },
    client,
  );
  const become = async (id: string, next: string[]) => {
    user = meData(id, "Alya", next);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["me"] });
    });
  };
  const cached = () =>
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map(({ queryKey, state }) => [queryKey, state.data]),
    );
  return { router, client, become, cached };
}
async function type(text: string) {
  await userEvent.click(screen.getByRole("searchbox"));
  await userEvent.paste(text);
  await waitFor(() => expect(lastSearch()?.q).toBe(text));
}

describe("daftar", () => {
  it("menampilkan klien dengan pemilik dan jumlah per tahap, dan membuka rinciannya", async () => {
    const { router } = open();
    const table = await screen.findByRole("table", { name: "Daftar klien" });
    expect(within(table).getByText(SECRET)).toBeTruthy();
    expect(await screen.findByRole("option", { name: "Lead masuk (1)" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Follow up (0)" })).toBeTruthy();
    await userEvent.click(within(table).getByText("Kuliner"));
    expect(router.state.location.pathname).toBe("/app/klien/k1");
  });

  it("QA tidak mendapat kolom pemilik, dan kolom carinya tidak menjanjikan kontak", async () => {
    open("/app/klien", QA, {
      "POST /api/v1/clients/search": () => page([row("k1", "Kopi Satu")]),
    });
    await screen.findByText("Kopi Satu");
    expect(screen.queryByRole("columnheader", { name: "Pemilik" })).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Cari nama usaha atau kode" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Klien" })).toBeNull();
  });

  it("membedakan belum ada klien dari tidak ada yang cocok", async () => {
    open("/app/klien", OPERATIONS, { "POST /api/v1/clients/search": () => page([]) });
    expect(await screen.findByText("Belum ada klien.")).toBeTruthy();
    await type("kopi");
    expect(await screen.findByText("Tidak ada klien yang cocok.")).toBeTruthy();
  });

  it("gagal memuat: pesannya tampil dan bisa dicoba lagi", async () => {
    let fail = true;
    open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () =>
        fail ? denied(500, "INTERNAL", "Terjadi gangguan.") : page([row("k1", "Kopi Satu")]),
    });
    await screen.findByText(/Terjadi gangguan/);
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    expect(await screen.findByText("Kopi Satu")).toBeTruthy();
  });
});

describe("alamat halaman", () => {
  it("memuat halaman, urutan, dan saringan, dan semuanya bertahan saat dibuka ulang", async () => {
    const { router } = open("/app/klien?stage=lead_in&sort=name%3Aasc&page=2&pageSize=10");
    await waitFor(() => expect(searches()).not.toHaveLength(0));
    expect(searches()[0]?.body).toMatchObject({
      stage: "lead_in",
      sort: "name:asc",
      page: "2",
      pageSize: "10",
      archive: "active",
      q: "",
    });
    await screen.findByRole("option", { name: "Eka" });
    await userEvent.selectOptions(screen.getByLabelText("PIC"), "u9");
    // Saringan baru selalu dimulai dari halaman pertama.
    await waitFor(() => expect(lastSearch()).toMatchObject({ pic: "u9", page: "1" }));
    expect(router.state.location.search).toContain("pic=u9");
    expect(router.state.location.search).not.toContain("page=2");
  });

  it("kata pencarian tidak pernah ada di alamat halaman maupun alamat API", async () => {
    const { router } = open("/app/klien?page=3");
    await screen.findByText("Kopi Satu");
    await type("+62 812-0000");
    await waitFor(() => expect(lastSearch()).toMatchObject({ q: "+62 812-0000", page: "1" }));
    await userEvent.selectOptions(screen.getByLabelText("Arsip"), "archived");
    await waitFor(() => expect(lastSearch()).toMatchObject({ archive: "archived" }));
    expect(lastSearch()?.q).toBe("+62 812-0000");
    await userEvent.click(await screen.findByRole("link", { name: "Kopi Satu" }));
    expect(router.state.location.pathname).toBe("/app/klien/k1");
    const everywhere = `${urls()}\n${JSON.stringify(router.state.location)}`;
    expect(decodeURIComponent(everywhere)).not.toContain("812");
    expect(everywhere).not.toContain("q=");
  });

  it("kata di alamat yang diketik orang diabaikan", async () => {
    open("/app/klien?q=rahasia");
    await screen.findByText("Kopi Satu");
    expect(searches().every(({ body }) => body.q === "")).toBe(true);
    expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  });
});

describe("akun atau izin berganti", () => {
  it("menyebut pengguna yang membuka layar di setiap permintaan", async () => {
    open();
    await screen.findByText("Kopi Satu");
    expect(searches().every(({ actor }) => actor === "u1")).toBe(true);
  });

  it("akun lain: pencarian dan hasilnya hilang, juga lewat tombol Kembali", async () => {
    const { router, become, cached } = open();
    await screen.findByText(SECRET);
    await type("rahasia sekali");
    await become("u2", QA);
    await waitFor(() => expect(screen.queryByText(SECRET)).toBeNull());
    await act(() => router.navigate("/app/klien"));
    const box = await screen.findByRole<HTMLInputElement>("searchbox");
    expect(box.value).toBe("");
    await act(() => router.navigate(-1));
    expect(screen.queryByDisplayValue("rahasia sekali")).toBeNull();
    expect(
      searches()
        .filter(({ actor }) => actor === "u2")
        .every(({ body }) => body.q === ""),
    ).toBe(true);
    expect(cached()).not.toContain("rahasia sekali");
  });

  it("jawaban lama yang terlambat tidak tampil di akun baru", async () => {
    let late: (response: Response) => void = () => {};
    let first = true;
    const { router, become, cached } = open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () => {
        if (!first) return page([row("k2", "Usaha Baru")]);
        first = false;
        return new Promise<Response>((resolve) => {
          late = resolve;
        });
      },
    });
    await waitFor(() => expect(searches()).toHaveLength(1));
    await become("u2", QA);
    await act(() => router.navigate("/app/klien"));
    await screen.findByText("Usaha Baru");
    await act(async () => late(page([row("k1", "Kopi Satu", SECRET)])));
    expect(screen.queryByText("Kopi Satu")).toBeNull();
    expect(cached()).not.toContain(SECRET);
  });

  it("izin dikurangi: nama pemilik hilang dari layar dan cache", async () => {
    let answer = () => page([row("k1", "Kopi Satu", SECRET)]);
    const { become, cached } = open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () => answer(),
    });
    await screen.findByText(SECRET);
    answer = () => page([row("k1", "Kopi Satu")]);
    await become("u1", QA);
    await waitFor(() => expect(screen.queryByText(SECRET)).toBeNull());
    expect(await screen.findByText("Kopi Satu")).toBeTruthy();
    await waitFor(() => expect(cached()).not.toContain(SECRET));
  });

  it("server melihat akun lain lebih dulu: data lama dibuang dan identitas dimuat ulang", async () => {
    let mismatch = false;
    const { cached } = open("/app/klien", OPERATIONS, {
      "GET /api/v1/me": () =>
        ok(mismatch ? meData("u2", "Bima", QA) : meData("u1", "Alya", OPERATIONS)),
      "POST /api/v1/clients/search": () =>
        mismatch && searches().at(-1)?.actor !== "u2"
          ? denied(409, "ACTOR_MISMATCH", "Akun berganti.")
          : page(mismatch ? [] : [row("k1", "Kopi Satu", SECRET)]),
    });
    await screen.findByText(SECRET);
    mismatch = true;
    await userEvent.selectOptions(screen.getByLabelText("Urutkan"), "name:asc");
    await waitFor(() => expect(screen.queryByText(SECRET)).toBeNull());
    expect((await screen.findAllByText(/Bima/)).length).toBeGreaterThan(0);
    expect(cached()).not.toContain(SECRET);
    const before = searches().length;
    await new Promise((resolve) => setTimeout(resolve, 200));
    // Tidak berputar terus.
    expect(searches().length - before).toBeLessThan(3);
  });

  it("server terus menolak: dipulihkan satu kali, lalu galatnya tampil dan bisa dicoba lagi", async () => {
    let refuse = true;
    open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () =>
        refuse
          ? denied(409, "ACTOR_MISMATCH", "Akun berganti.")
          : page([row("k1", "Kopi Satu", SECRET)]),
    });
    await screen.findByText(/Akun berganti/);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(searches()).toHaveLength(2);
    refuse = false;
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    expect(await screen.findByText("Kopi Satu")).toBeTruthy();
  });

  it("akun yang pernah ditolak lalu berhasil lagi tetap pulih pada pergantian berikutnya", async () => {
    const people = { u1: "Alya", u2: "Bima" };
    let cookie: keyof typeof people = "u1";
    let identity: Promise<void> = Promise.resolve();
    const { client, router } = open("/app/klien", OPERATIONS, {
      "GET /api/v1/me": () => identity.then(() => ok(meData(cookie, people[cookie], OPERATIONS))),
      "POST /api/v1/clients/search": () =>
        searches().at(-1)?.actor === cookie
          ? page([row("k1", `Milik ${cookie}`)])
          : denied(409, "ACTOR_MISMATCH", "Akun berganti."),
    });
    /** Akun berganti di tab lain, dan tab ini mengetahuinya lewat bacaan yang disebut. */
    const switchTo = async (next: keyof typeof people, noticedBy: string[]) => {
      cookie = next;
      await act(async () => {
        await client.invalidateQueries({ queryKey: noticedBy });
      });
      await waitFor(() =>
        expect(client.getQueryData(["me"])).toMatchObject({ data: { id: next } }),
      );
      await act(() => router.navigate("/app/klien"));
      await screen.findByText(`Milik ${next}`);
    };
    await screen.findByText("Milik u1");
    await switchTo("u2", ["clients", "list"]);
    // Kembali ke u1 tanpa penolakan, lalu u1 ditolak untuk kedua kalinya. Datanya langsung dibuang,
    // tanpa menunggu identitas barunya.
    await switchTo("u1", ["me"]);
    let release = () => {};
    identity = new Promise((resolve) => {
      release = resolve;
    });
    cookie = "u2";
    await act(async () => {
      void client.invalidateQueries({ queryKey: ["clients", "list"] });
    });
    await waitFor(() => expect(client.getQueryData(["me"])).toBeUndefined());
    expect(screen.queryByText("Milik u1")).toBeNull();
    release();
    expect((await screen.findAllByText(/Bima/)).length).toBeGreaterThan(0);
  });

  it("ditolak lagi sebelum sempat berhasil: Coba lagi memulihkan", async () => {
    const cookie = "u2";
    let me = "u1";
    open("/app/klien", OPERATIONS, {
      // /me tertinggal: masih menyebut u1 saat pemulihan pertama.
      "GET /api/v1/me": () => ok(meData(me, me === "u1" ? "Alya" : "Bima", OPERATIONS)),
      "POST /api/v1/clients/search": () =>
        searches().at(-1)?.actor === cookie
          ? page([row("k1", `Milik ${cookie}`)])
          : denied(409, "ACTOR_MISMATCH", "Akun berganti."),
    });
    await screen.findByText(/Akun berganti/);
    me = "u2";
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    expect((await screen.findAllByText(/Bima/)).length).toBeGreaterThan(0);
  });

  it("penolakan lama yang terlambat tidak mengganggu akun baru", async () => {
    let late: (response: Response) => void = () => {};
    let first = true;
    const { router, become } = open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () => {
        if (!first) return page([row("k2", "Usaha Baru")]);
        first = false;
        return new Promise<Response>((resolve) => {
          late = resolve;
        });
      },
    });
    await waitFor(() => expect(searches()).toHaveLength(1));
    await become("u2", QA);
    await act(() => router.navigate("/app/klien"));
    await screen.findByText("Usaha Baru");
    const identities = () =>
      urls()
        .split("\n")
        .filter((url) => url.endsWith("/me")).length;
    const before = identities();
    await act(async () => late(denied(409, "ACTOR_MISMATCH", "Akun berganti.")));
    expect(identities()).toBe(before);
    expect(screen.getByText("Usaha Baru")).toBeTruthy();
  });

  it("izin berganti: baris lama tidak dipakai selagi jawaban baru ditunggu", async () => {
    let answer = (): Response | Promise<Response> => page([row("k1", "Kopi Satu", SECRET)]);
    const { become } = open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () => answer(),
    });
    await screen.findByText("Kopi Satu");
    answer = () => new Promise<Response>(() => {});
    await become("u1", QA);
    await waitFor(() => expect(screen.queryByText("Kopi Satu")).toBeNull());
  });

  it("akses dicabut: daftar lama tidak tertinggal", async () => {
    let revoked = false;
    const { client, cached } = open("/app/klien", OPERATIONS, {
      "POST /api/v1/clients/search": () =>
        revoked ? denied(403, "FORBIDDEN", "Tidak boleh.") : page([row("k1", "Kopi Satu", SECRET)]),
    });
    await screen.findByText(SECRET);
    revoked = true;
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["clients", "list"] });
    });
    await waitFor(() => expect(screen.queryByText(SECRET)).toBeNull());
    expect(cached()).not.toContain(SECRET);
  });
});

it("konsultan tidak punya menu Klien dan halamannya tidak meminta data", async () => {
  open("/app/klien", ["consultants.read"]);
  expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Klien" })).toBeNull();
  expect(urls()).not.toContain("/clients");
});
