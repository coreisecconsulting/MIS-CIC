import type { QueryClient } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies } from "../../../test/render-app";

// Regresi temuan tinjauan keamanan T1 dan T2 (23 Desember 2026).

const MANAGER = ["consultants.read", "consultants.manage", "consultants.private.read"];
const SECRET = "Catatan rahasia";

const detail = {
  id: "c1",
  code: "CIC-K-0001",
  name: "Rahma Contoh",
  nickname: "Rahma",
  gender: "female",
  cityCode: "3201",
  cityName: "Kabupaten Bogor",
  provinceCode: "32",
  provinceName: "Jawa Barat",
  classOriginOptionId: "o1",
  classOriginLabel: "AKBS",
  cohortOptionId: "b1",
  cohortLabel: "AKBS Angkatan 3",
  expertiseIds: ["e1"],
  expertise: ["Pemasaran"],
  businessSectorIds: [],
  businessSectors: [],
  serviceProvinceCodes: ["32"],
  serviceProvinces: ["Jawa Barat"],
  currentActivity: null,
  joinedOn: "2026-01-15",
  isAvailable: true,
  archivedAt: null,
  version: 1,
};
const privateDetail = {
  ...detail,
  email: "rahma@contoh.test",
  phoneE164: "+6281200000001",
  personalMeetingUrl: null,
  internalNotes: SECRET,
  isHiddenOnLanding: false,
};

const json = (data: unknown) => Response.json({ data });
const me = (permissions: string[], id = "u1") => json(meData(id, "Alya", permissions));
const inForm = (label: string) => screen.getByLabelText(label, { selector: "dialog *" });
/** Daftar kosong di belakang panel dan formulir. */
const emptyList: Replies = {
  "GET /api/v1/consultants": () =>
    Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
  "GET /api/v1/consultants/filter-options": () => json([]),
  "GET /api/v1/regions/provinces": () => json([{ code: "32", name: "Jawa Barat" }]),
};
const cached = (client: QueryClient) =>
  JSON.stringify(
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data),
  );
const refresh = (client: QueryClient, key: string) =>
  act(async () => {
    await client.invalidateQueries({ queryKey: [key] });
  });

describe("akun yang ditautkan selalu akun yang terlihat", () => {
  const farhan = {
    id: "u9",
    name: "Farhan",
    email: "farhan@contoh.test",
    status: "active",
    version: 3,
  };
  const gita = { ...farhan, id: "u8", name: "Gita", email: "gita@contoh.test", version: 1 };

  async function openLinking(accounts = () => [farhan, gita]) {
    const client = createQueryClient();
    openApp(
      "/app/konsultan",
      {
        ...emptyList,
        "GET /api/v1/me": () => me(MANAGER),
        "GET /api/v1/consultants/form-options": () =>
          json([
            { id: "o1", set: "class_origin", label: "AKBS" },
            { id: "b1", set: "batch", label: "AKBS Angkatan 3" },
            { id: "e1", set: "expertise", label: "Pemasaran" },
          ]),
        "GET /api/v1/regions/cities": () =>
          json([{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }]),
        "GET /api/v1/consultants/linkable-users": () => {
          const url = String(vi.mocked(fetch).mock.calls.at(-1)?.[0]);
          const q = new URL(url, "http://x").searchParams.get("q")?.toLowerCase() ?? "";
          return json(accounts().filter((account) => account.name.toLowerCase().includes(q)));
        },
        "POST /api/v1/consultants/link": () => denied(500, "INTERNAL", "Tidak boleh terkirim"),
      },
      client,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Konsultan" }));
    await userEvent.selectOptions(await screen.findByLabelText("Akun masuk"), "link");
    return client;
  }
  async function fillProfile() {
    await userEvent.click(screen.getByLabelText("Nama panggilan"));
    await userEvent.paste("Farhan");
    await userEvent.selectOptions(screen.getByLabelText("Jenis kelamin"), "male");
    await userEvent.selectOptions(inForm("Provinsi"), "32");
    await screen.findByText("Kabupaten Bogor");
    await userEvent.selectOptions(screen.getByLabelText("Domisili"), "3201");
    await userEvent.selectOptions(inForm("Asal kelas"), "o1");
    await userEvent.selectOptions(screen.getByLabelText("Angkatan"), "b1");
    await userEvent.click(screen.getByLabelText("Pemasaran"));
  }
  const radio = (name: RegExp) => screen.findByRole("radio", { name }) as Promise<HTMLInputElement>;
  const search = () => screen.getByLabelText("Cari nama atau email akun");
  const posts = () =>
    vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST").length;
  const chosen = "Akan ditautkan ke";
  const none = "Belum ada akun yang dipilih untuk ditautkan.";

  it("tidak mengirim akun yang sudah tersembunyi oleh pencarian baru", async () => {
    await openLinking();
    await userEvent.click(await radio(/Farhan/));
    await fillProfile();
    await userEvent.click(search());
    await userEvent.paste("gita");
    await waitFor(() => expect(screen.queryByRole("radio", { name: /Farhan/ })).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Pilih akun yang akan ditautkan.")).toBeTruthy();
    expect(posts()).toBe(0);
    expect((await radio(/Gita/)).checked).toBe(false);
  });

  it("melepas pilihan pada huruf pertama, sebelum jeda pencarian, dan tidak memulihkannya", async () => {
    await openLinking();
    await userEvent.click(await radio(/Farhan/));
    expect(screen.getByText(chosen, { exact: false }).textContent).toContain("farhan@contoh.test");
    await userEvent.type(search(), "f");
    expect(screen.getByText(none)).toBeTruthy();
    await userEvent.clear(search());
    expect((await radio(/Farhan/)).checked).toBe(false);
  });

  it("melepas pilihan saat cara pembuatan akun diganti bolak-balik", async () => {
    await openLinking();
    await userEvent.click(await radio(/Farhan/));
    await userEvent.selectOptions(screen.getByLabelText("Akun masuk"), "new");
    await userEvent.selectOptions(screen.getByLabelText("Akun masuk"), "link");
    expect((await radio(/Farhan/)).checked).toBe(false);
    expect(screen.getByText(none)).toBeTruthy();
  });

  it.each([
    ["versinya berubah", [{ ...farhan, version: 4 }, gita]],
    ["tidak lagi tersedia", [gita]],
  ])("melepas pilihan bila akun itu %s di daftar terbaru", async (_, next) => {
    let accounts = [farhan, gita];
    const client = await openLinking(() => accounts);
    await userEvent.click(await radio(/Farhan/));
    expect(screen.getByText(chosen, { exact: false })).toBeTruthy();
    accounts = next;
    await refresh(client, "consultants");
    expect(await screen.findByText(none)).toBeTruthy();
  });
});

describe("rincian pribadi tidak tertinggal setelah hak akses berubah", () => {
  /** Jawaban bisa diganti di tengah test, seperti server yang izinnya berubah. */
  async function openDetail() {
    const server = {
      me: () => me(MANAGER),
      detail: (): Response | Promise<Response> => json(privateDetail),
    };
    const client = createQueryClient();
    const replies: Replies = {
      ...emptyList,
      "GET /api/v1/me": () => server.me(),
      "GET /api/v1/consultants/c1": () => server.detail(),
      "GET /auth/options": () => json({ google: false, localUsers: [] }),
      "POST /auth/logout": () => new Response(null, { status: 204 }),
    };
    const router = openApp("/app/konsultan/c1", replies, client);
    await screen.findByText(SECRET);
    return { client, router, server };
  }
  const expectGone = async (client: QueryClient) => {
    await waitFor(() => expect(screen.queryByText(SECRET)).toBeNull());
    expect(screen.queryByText("rahma@contoh.test")).toBeNull();
    expect(cached(client)).not.toContain(SECRET);
  };

  it("izin kolom dicabut: data lama hilang sebelum jawaban baru datang", async () => {
    const { client, server } = await openDetail();
    let answer: (response: Response) => void = () => {};
    server.me = () => me(["consultants.read"]);
    server.detail = () => new Promise<Response>((resolve) => (answer = resolve));
    await refresh(client, "me");
    await expectGone(client);
    await act(async () => answer(json(detail)));
    expect(await screen.findByText("Kabupaten Bogor, Jawa Barat")).toBeTruthy();
    await expectGone(client);
  });

  it("berganti akun dengan izin sama: data akun sebelumnya tidak dipakai", async () => {
    const { client, server } = await openDetail();
    server.me = () => me(MANAGER, "u2");
    const reads = vi.fn(() => denied(404, "NOT_FOUND", "Konsultan ini tidak ditemukan."));
    server.detail = reads;
    await refresh(client, "me");
    // Konsultan yang dipilih pengguna lama tidak dibuka lagi untuk pengguna baru.
    expect(await screen.findByText(/Isian yang belum disimpan dibuang/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(reads).not.toHaveBeenCalled();
    await expectGone(client);
  });

  it("jawaban lama yang terlambat tidak muncul lagi setelah izin berubah", async () => {
    const { client, server } = await openDetail();
    let late: (response: Response) => void = () => {};
    server.detail = () => new Promise<Response>((resolve) => (late = resolve));
    act(() => void client.invalidateQueries({ queryKey: ["consultants"] }));
    await waitFor(() => expect(client.isFetching({ queryKey: ["consultants"] })).toBe(1));
    server.me = () => me(["consultants.read"]);
    server.detail = () => json(detail);
    const answerOldRequest = late;
    await refresh(client, "me");
    await act(async () => answerOldRequest(json(privateDetail)));
    expect(await screen.findByText("Kabupaten Bogor, Jawa Barat")).toBeTruthy();
    await expectGone(client);
  });

  it.each([
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [500, "INTERNAL"],
  ])("pemeriksaan ulang dijawab %i: data lama tidak ditampilkan", async (status, code) => {
    const { client, server } = await openDetail();
    server.detail = () => denied(status, code, "Ditolak server.");
    await refresh(client, "consultants");
    expect(await screen.findByText("Ditolak server.")).toBeTruthy();
    expect(screen.queryByText(SECRET)).toBeNull();
    if (status !== 500) expect(cached(client)).not.toContain(SECRET);
  });

  it("sesi berakhir (401): pindah ke halaman masuk dan cache dibersihkan", async () => {
    const { client, router, server } = await openDetail();
    server.me = () => denied(401, "UNAUTHENTICATED", "Silakan masuk");
    server.detail = server.me;
    await refresh(client, "consultants");
    await waitFor(() => expect(router.state.location.pathname).toBe("/app/masuk"));
    await expectGone(client);
  });

  it("panel ditutup: data tidak tersimpan, dan dibuka lagi menunggu server", async () => {
    const { client, router, server } = await openDetail();
    await userEvent.click(screen.getByRole("button", { name: "Tutup" }));
    await waitFor(() => expect(cached(client)).not.toContain(SECRET));
    server.detail = () => new Promise<Response>(() => {});
    await act(() => router.navigate("/app/konsultan/c1"));
    expect(await screen.findByText("Memuat rincian konsultan…")).toBeTruthy();
    expect(screen.queryByText(SECRET)).toBeNull();
  });

  it("keluar: cache kosong, dan jawaban yang terlambat tidak mengisinya lagi", async () => {
    vi.stubGlobal("location", { ...window.location, assign: vi.fn() });
    const { client, server } = await openDetail();
    let late: (response: Response) => void = () => {};
    server.detail = () => new Promise<Response>((resolve) => (late = resolve));
    act(() => void client.invalidateQueries({ queryKey: ["consultants"] }));
    await waitFor(() => expect(client.isFetching({ queryKey: ["consultants"] })).toBe(1));
    const answerOldRequest = late;
    await userEvent.click(screen.getByRole("button", { name: "Menu akun Alya", hidden: true }));
    await userEvent.click(screen.getByRole("button", { name: "Keluar", hidden: true }));
    await waitFor(() => expect(window.location.assign).toHaveBeenCalledWith("/app/masuk"));
    await act(async () => answerOldRequest(json(privateDetail)));
    expect(cached(client)).not.toContain(SECRET);
  });
});
