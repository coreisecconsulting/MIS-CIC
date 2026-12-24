import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../test/render-app";

// Regresi tinjauan ulang keamanan PR #34 (NO-GO pada b0fe479, 23 Desember 2026).

const MANAGER = ["consultants.read", "consultants.manage", "consultants.private.read"];
const EMAIL = "farhan@contoh.test";
const farhan = { id: "u9", name: "Farhan", email: EMAIL, status: "active", version: 3 };

type Answer = Response | Promise<Response>;
const json = (data: unknown) => Response.json({ data });
const me = (id: string, permissions = MANAGER) => json(meData(id, `Pengguna ${id}`, permissions));
const page = () => Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } });
const created = () => Response.json({ data: { id: "c1", code: "CIC-K-0001" } }, { status: 201 });
const later = () => {
  let answer: (response: Response) => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return { promise, answer: (response: Response) => act(async () => answer(response)) };
};

/** Pengguna yang disebut penulisan terakhir, seperti yang diperiksa server. */
const expectedActor = () =>
  new Headers(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.headers).get(EXPECTED_ACTOR_HEADER);
const otherUser = () => denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti.");

/** `server` bisa diganti di tengah test, seperti sesi atau izin yang berubah di tempat lain. */
async function openLinking() {
  const server = {
    me: (): Answer => me("a"),
    accounts: (): Answer => json([farhan]),
    link: (): Answer => created(),
  };
  const client = createQueryClient();
  const router = openApp(
    "/app/konsultan",
    {
      "GET /api/v1/me": () => server.me(),
      "GET /api/v1/consultants": page,
      "GET /api/v1/consultants/filter-options": () => json([]),
      "GET /api/v1/consultants/form-options": () =>
        json([
          { id: "o1", set: "class_origin", label: "AKBS" },
          { id: "b1", set: "batch", label: "AKBS Angkatan 3" },
          { id: "e1", set: "expertise", label: "Pemasaran" },
        ]),
      "GET /api/v1/regions/provinces": () => json([{ code: "32", name: "Jawa Barat" }]),
      "GET /api/v1/regions/cities": () =>
        json([{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }]),
      "GET /api/v1/consultants/linkable-users": () => server.accounts(),
      "GET /api/v1/consultants/c1": () => denied(404, "NOT_FOUND", "Rincian contoh."),
      "POST /api/v1/consultants/link": () => server.link(),
      "POST /auth/logout": () => new Response(null, { status: 204 }),
      "GET /auth/options": () => json({ google: false, localUsers: [] }),
    },
    client,
  );
  await userEvent.click(await screen.findByRole("button", { name: "Konsultan" }));
  await toLinkMode();
  return { client, router, server };
}
const toLinkMode = async () =>
  userEvent.selectOptions(await screen.findByLabelText("Akun masuk"), "link");
const radio = () => screen.findByRole("radio", { name: /Farhan/ }) as Promise<HTMLInputElement>;
const pick = async () => userEvent.click(await radio());
const save = () => userEvent.click(screen.getByRole("button", { name: "Simpan" }));
const inForm = (label: string) => screen.getByLabelText(label, { selector: "dialog *" });
async function fillProfile() {
  await userEvent.click(screen.getByLabelText("Nama panggilan"));
  await userEvent.paste("Farhan P");
  await userEvent.selectOptions(screen.getByLabelText("Jenis kelamin"), "male");
  await userEvent.selectOptions(inForm("Provinsi"), "32");
  await screen.findByText("Kabupaten Bogor");
  await userEvent.selectOptions(screen.getByLabelText("Domisili"), "3201");
  await userEvent.selectOptions(inForm("Asal kelas"), "o1");
  await userEvent.selectOptions(screen.getByLabelText("Angkatan"), "b1");
  await userEvent.click(screen.getByLabelText("Pemasaran"));
}
const refresh = (client: QueryClient, ...queryKey: string[]) =>
  act(() => client.invalidateQueries({ queryKey }));
const links = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => init?.method === "POST" && String(url).endsWith("/link"));
const cached = (client: QueryClient) =>
  JSON.stringify(
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data),
  );
const NONE = "Belum ada akun yang dipilih untuk ditautkan.";
const CHOSEN = /Akan ditautkan ke/;
/** Seluruh layar milik pengguna lama dibuang, dan alasannya disampaikan. */
const expectRestarted = async () => {
  expect(await screen.findByText(/Isian yang belum disimpan dibuang/)).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
};
const reopen = async () => {
  await userEvent.click(await screen.findByRole("button", { name: "Konsultan" }));
  await toLinkMode();
};
const expectNoAccount = (client: QueryClient) => {
  expect(screen.queryByText(CHOSEN)).toBeNull();
  expect(document.body.textContent).not.toContain(EMAIL);
  expect(cached(client)).not.toContain(EMAIL);
};

describe("HIGH: pilihan akun tidak bertahan saat pengguna berganti", () => {
  it("pengguna lain dengan izin sama: formulir kosong dan akun harus dipilih lagi", async () => {
    const { client, server } = await openLinking();
    await pick();
    await userEvent.click(screen.getByLabelText("Nama panggilan"));
    await userEvent.paste("Farhan P");
    server.me = () => me("b");
    await refresh(client, "me");

    await waitFor(() => expectNoAccount(client));
    await expectRestarted();
    await reopen();
    expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe("");
    expect((await radio()).checked).toBe(false);
    expect(screen.getByText(NONE)).toBeTruthy();
    expect(links()).toHaveLength(0);
  });

  it("sesudah berganti, menyimpan tanpa memilih akun lagi ditolak", async () => {
    const { client, server } = await openLinking();
    await pick();
    server.me = () => me("b");
    await refresh(client, "me");
    await expectRestarted();
    await reopen();
    await radio();
    await fillProfile();
    await save();
    expect(await screen.findByText("Pilih akun yang akan ditautkan.")).toBeTruthy();
    expect(links()).toHaveLength(0);
  });

  it.each([
    ["izin berbeda tetapi masih boleh menautkan", [...MANAGER, "consultants.export"]],
    ["tanpa izin kelola", ["consultants.read"]],
  ])("pengguna lain, %s", async (_, permissions) => {
    const { client, server } = await openLinking();
    await pick();
    server.me = () => me("b", permissions);
    await refresh(client, "me");
    await waitFor(() => expect(screen.queryByText(CHOSEN)).toBeNull());
    expectNoAccount(client);
    await expectRestarted();
  });

  it("izin akun yang sama berubah: isian dan akun terpilih dibuang, dan dijelaskan (PR #71, R2)", async () => {
    const { client, server } = await openLinking();
    await pick();
    await userEvent.click(screen.getByLabelText("Nama panggilan"));
    await userEvent.paste("Farhan P");
    server.me = () => me("a", [...MANAGER, "consultants.export"]);
    await refresh(client, "me");
    expect(await screen.findByText(/formulir dikosongkan/)).toBeTruthy();
    expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe("");
    expectNoAccount(client);
  });

  it("pengguna berganti di tab lain: server menolak dan formulir ditutup", async () => {
    const { client, router, server } = await openLinking();
    await pick();
    await fillProfile();
    // Tab ini belum tahu: tidak ada yang memuat ulang /me sebelum tombol Simpan ditekan.
    server.me = () => me("b");
    let actor: string | null = null;
    server.link = () => {
      actor = expectedActor();
      return actor === "b" ? created() : otherUser();
    };
    await save();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await screen.findByRole("button", { name: "Konsultan" });
    // Penulisan menyebut pengguna yang mengisi formulir, bukan yang sekarang masuk.
    expect(actor).toBe("a");
    expect(router.state.location.pathname).toBe("/app/konsultan");
    expectNoAccount(client);
  });

  it("membuang draf sebelum /me dan tidak membukanya saat pengguna semula kembali", async () => {
    const { client, server } = await openLinking();
    await pick();
    await fillProfile();
    const stale = later();
    server.accounts = () => stale.promise;
    const pendingAccounts = client.invalidateQueries({
      queryKey: ["consultants", "linkable-users"],
    });
    await waitFor(() =>
      expect(client.isFetching({ queryKey: ["consultants", "linkable-users"] })).toBe(1),
    );
    const reading = later();
    server.me = () => reading.promise;
    server.link = otherUser;

    await save();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: "Konsultan" })).toBeNull();
    expect(client.getQueryData(["me"])).toBeUndefined();
    expectNoAccount(client);
    await stale.answer(json([farhan]));
    await pendingAccounts;
    expectNoAccount(client);

    await reading.answer(me("a"));
    const open = await screen.findByRole("button", { name: "Konsultan" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(links()).toHaveLength(1);
    server.accounts = () => json([farhan]);
    await userEvent.click(open);
    await toLinkMode();
    expect((await radio()).checked).toBe(false);
    expect(screen.queryByDisplayValue("Farhan P")).toBeNull();
    expect(links()).toHaveLength(1);
  });

  it("tidak membuka kembali formulir tambah bila /me langsung menjawab pengguna semula", async () => {
    const { server } = await openLinking();
    await pick();
    await fillProfile();
    const readAgain = vi.fn(() => me("a"));
    server.me = readAgain;
    server.link = otherUser;

    await save();
    await waitFor(() => expect(readAgain).toHaveBeenCalledOnce());
    await screen.findByRole("button", { name: "Konsultan" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(links()).toHaveLength(1);
  });

  it("jawaban simpan yang terlambat tidak mengubah layar pengguna baru", async () => {
    const { client, router, server } = await openLinking();
    const late = later();
    server.link = () => late.promise;
    await pick();
    await fillProfile();
    await save();
    await waitFor(() => expect(links()).toHaveLength(1));
    server.me = () => me("b");
    await refresh(client, "me");
    await late.answer(created());
    expect(router.state.location.pathname).toBe("/app/konsultan");
    await expectRestarted();
    expect(screen.queryByText(/Profil konsultan dibuat/)).toBeNull();
    expectNoAccount(client);
    await reopen();
    expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe("");
  });

  it("pesan berhasil milik pengguna lama hilang bersama rinciannya (PR #67, F1)", async () => {
    const { client, router, server } = await openLinking();
    await fillProfile();
    await pick();
    await save();
    expect(await screen.findByText(/Profil konsultan dibuat dan ditautkan/)).toBeTruthy();
    expect(router.state.location.pathname).toBe("/app/konsultan/c1");
    server.me = () => me("b");
    await refresh(client, "me");
    await expectRestarted();
    expect(screen.queryByText(/Profil konsultan dibuat/)).toBeNull();
    expect(router.state.location.pathname).toBe("/app/konsultan");
  });

  it("daftar akun yang terlambat dari pengguna lama tidak masuk ke pengguna baru", async () => {
    const { client, server } = await openLinking();
    await pick();
    const late = later();
    server.accounts = () => late.promise;
    act(() => void client.invalidateQueries({ queryKey: ["consultants", "linkable-users"] }));
    await waitFor(() => expect(client.isFetching({ queryKey: ["consultants"] })).toBe(1));
    server.me = () => me("b");
    server.accounts = () => json([]);
    await refresh(client, "me");
    await late.answer(json([farhan]));
    await waitFor(() => expect(screen.queryByText(CHOSEN)).toBeNull());
    await reopen();
    expect(await screen.findByText(/Tidak ada akun internal/)).toBeTruthy();
    expectNoAccount(client);
  });

  it("keluar: formulir langsung hilang, dan jawaban yang terlambat dibuang", async () => {
    vi.stubGlobal("location", { ...window.location, assign: vi.fn() });
    const { client, server } = await openLinking();
    await pick();
    const late = later();
    server.accounts = () => late.promise;
    act(() => void client.invalidateQueries({ queryKey: ["consultants", "linkable-users"] }));
    await waitFor(() => expect(client.isFetching({ queryKey: ["consultants"] })).toBe(1));
    server.me = () => denied(401, "UNAUTHENTICATED", "Silakan masuk");
    await userEvent.click(screen.getByRole("button", { name: /^Menu akun/, hidden: true }));
    await userEvent.click(screen.getByRole("button", { name: "Keluar", hidden: true }));
    await waitFor(() => expect(window.location.assign).toHaveBeenCalled());
    await late.answer(json([farhan]));
    expect(screen.queryByRole("dialog")).toBeNull();
    expectNoAccount(client);
  });
});

describe("MEDIUM: daftar akun tidak bertahan setelah akses ditolak", () => {
  it.each([
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [500, "INTERNAL"],
  ])("pemuatan ulang dijawab %i: daftar dan pilihan hilang", async (status, code) => {
    const { client, server } = await openLinking();
    await pick();
    server.accounts = () => denied(status, code, "Ditolak server.");
    await refresh(client, "consultants", "linkable-users");
    expect(await screen.findByText("Ditolak server.", {}, { timeout: 10_000 })).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText(NONE)).toBeTruthy();
    if (status !== 500) expectNoAccount(client);
    await fillProfile();
    await save();
    expect(await screen.findByText("Pilih akun yang akan ditautkan.")).toBeTruthy();
    expect(links()).toHaveLength(0);
  });

  it("sesi berakhir (401): formulir ditutup dan cache bersih", async () => {
    const { client, router, server } = await openLinking();
    await pick();
    server.me = () => denied(401, "UNAUTHENTICATED", "Silakan masuk");
    server.accounts = server.me;
    await refresh(client, "consultants", "linkable-users");
    await waitFor(() => expect(router.state.location.pathname).toBe("/app/masuk"));
    expectNoAccount(client);
  });

  it("pencarian sesudah penolakan tidak menampilkan hasil lama selagi memuat", async () => {
    const { client, server } = await openLinking();
    await radio();
    server.accounts = () => denied(403, "FORBIDDEN", "Ditolak server.");
    const search = screen.getByLabelText("Cari nama atau email akun");
    await userEvent.type(search, "x");
    expect(await screen.findByText("Ditolak server.")).toBeTruthy();
    const late = later();
    server.accounts = () => late.promise;
    await userEvent.type(search, "y");
    expect(await screen.findByText("Memuat akun…")).toBeTruthy();
    expectNoAccount(client);
  });

  it("akses pulih: hanya jawaban baru yang tampil, dan akun dipilih ulang", async () => {
    const { client, server } = await openLinking();
    await pick();
    await fillProfile();
    server.accounts = () => denied(403, "FORBIDDEN", "Ditolak server.");
    await refresh(client, "consultants", "linkable-users");
    await screen.findByText("Ditolak server.");

    const fresh = later();
    server.accounts = () => fresh.promise;
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(screen.queryByRole("radio")).toBeNull();
    await fresh.answer(json([{ ...farhan, version: 7 }]));
    expect((await radio()).checked).toBe(false);
    expect(screen.getByText(NONE)).toBeTruthy();
    await pick();
    await save();
    await waitFor(() => expect(links()).toHaveLength(1));
    expect(JSON.parse(String(links()[0]?.[1]?.body))).toMatchObject({
      userId: "u9",
      userVersion: 7,
    });
  });

  it("penyimpanan ditolak 403: daftar lama tidak tampil lagi sebelum ada jawaban baru", async () => {
    const { client, server } = await openLinking();
    await pick();
    await fillProfile();
    server.link = () => denied(403, "FORBIDDEN", "Tidak boleh menautkan.");
    server.accounts = () => later().promise;
    await save();
    expect(await screen.findByText("Tidak boleh menautkan.")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
    expectNoAccount(client);
  });
});

it("alur penautan yang berhak tetap berjalan, dan menyebut pengguna yang mengisinya", async () => {
  const { router } = await openLinking();
  await pick();
  expect(screen.getByText(CHOSEN).textContent).toContain(EMAIL);
  await fillProfile();
  await save();
  await waitFor(() => expect(router.state.location.pathname).toBe("/app/konsultan/c1"));
  expect(links()).toHaveLength(1);
  expect(JSON.parse(String(links()[0]?.[1]?.body))).toMatchObject({ userId: "u9", userVersion: 3 });
  expect(new Headers(links()[0]?.[1]?.headers).get(EXPECTED_ACTOR_HEADER)).toBe("a");
});
