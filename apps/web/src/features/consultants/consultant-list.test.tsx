import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies, signedIn } from "../../../test/render-app";

const READER = ["consultants.read"];
const MANAGER = [...READER, "consultants.manage", "consultants.private.read"];

const row = (n: number, change = {}) => ({
  id: `c${n}`,
  code: `CIC-K-000${n}`,
  name: `Orang ${n}`,
  nickname: "Orang",
  cityCode: "3201",
  cityName: "Kabupaten Bogor",
  provinceCode: "32",
  provinceName: "Jawa Barat",
  cohortLabel: "AKBS Angkatan 3",
  expertise: ["Pemasaran"],
  isAvailable: true,
  archivedAt: null,
  version: 1,
  ...change,
});
const calls = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url]) => String(url))
    .filter((url) => url.startsWith("/api/v1/consultants?"));
const lastQuery = () => Object.fromEntries(new URLSearchParams(calls().at(-1)?.split("?")[1]));

function open(path = "/app/konsultan", permissions = MANAGER, extra: Replies = {}) {
  const client = createQueryClient();
  const router = openApp(
    path,
    {
      ...signedIn(...permissions),
      "GET /api/v1/consultants": () => {
        const { page, pageSize } = lastQuery();
        const meta = { page: Number(page), pageSize: Number(pageSize), total: 60 };
        return Response.json({ data: [row(1), row(2, { isAvailable: false })], meta });
      },
      "GET /api/v1/consultants/filter-options": () =>
        Response.json({
          data: [
            { id: "o1", set: "class_origin", label: "AKBS" },
            { id: "e1", set: "expertise", label: "Pemasaran" },
          ],
        }),
      "GET /api/v1/regions/provinces": () =>
        Response.json({ data: [{ code: "32", name: "Jawa Barat" }] }),
      "GET /api/v1/consultants/c1": () => denied(404, "NOT_FOUND", "Rincian contoh."),
      ...extra,
    },
    client,
  );
  return { client, router };
}

describe("daftar konsultan", () => {
  it("menampilkan menu, isi baris, dan memakai filter bawaan dengan satu permintaan", async () => {
    open();
    const table = await screen.findByRole("table", { name: "Daftar konsultan" });
    expect(within(table).getByText("CIC-K-0001")).toBeTruthy();
    expect(within(table).getByText("Tidak bersedia")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Konsultan" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(calls()).toHaveLength(1);
    // Filter kosong tidak dikirim, karena API menolaknya.
    expect(lastQuery()).toEqual({
      page: "1",
      pageSize: "25",
      availability: "available",
      status: "active",
      sort: "name:asc",
    });
  });

  it("filter dan urutan masuk ke alamat, dan kembali ke halaman pertama", async () => {
    const { router } = open("/app/konsultan?page=2");
    await screen.findByRole("option", { name: "Jawa Barat" });
    await userEvent.selectOptions(screen.getByLabelText("Provinsi"), "32");
    await userEvent.selectOptions(await screen.findByLabelText("Expertise"), "e1");
    await userEvent.selectOptions(screen.getByLabelText("Urutkan"), "createdAt:desc");
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({
      province: "32",
      expertise: "e1",
      sort: "createdAt:desc",
    });
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ page: "1", province: "32", expertise: "e1" }),
    );
  });

  it("membuka arsip menampilkan semua ketersediaan, lalu kembali ke bawaan", async () => {
    const { router } = open();
    await screen.findByRole("table");
    await userEvent.selectOptions(screen.getByLabelText("Arsip"), "archived");
    await waitFor(() =>
      expect(lastQuery()).toMatchObject({ status: "archived", availability: "all" }),
    );
    await userEvent.selectOptions(screen.getByLabelText("Arsip"), "active");
    expect(router.state.location.search).toBe("");
  });

  it("alamat yang dibagikan memulihkan filter, halaman, dan ukuran", async () => {
    open("/app/konsultan?q=bud&classOrigin=o1&page=3&pageSize=10");
    expect(await screen.findByText("60 data, halaman 3 dari 6")).toBeTruthy();
    expect(lastQuery()).toMatchObject({ q: "bud", classOrigin: "o1", page: "3", pageSize: "10" });
    await userEvent.selectOptions(screen.getByLabelText("Baris per halaman"), "50");
    await waitFor(() => expect(lastQuery()).toMatchObject({ page: "1", pageSize: "50" }));
  });

  it("nama adalah link dan baris bisa diklik; filter tetap ada setelah panel ditutup", async () => {
    const { router } = open("/app/konsultan?q=orang");
    const link = await screen.findByRole("link", { name: "Orang 1" });
    expect(link.getAttribute("href")).toBe("/app/konsultan/c1?q=orang");
    await userEvent.click(screen.getByText("CIC-K-0001"));
    expect(router.state.location.pathname).toBe("/app/konsultan/c1");
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    expect(router.state.location.pathname + router.state.location.search).toBe(
      "/app/konsultan?q=orang",
    );
    link.focus();
    await userEvent.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/app/konsultan/c1");
  });

  it("menyesuaikan pencarian dan tombol dengan izin", async () => {
    open("/app/konsultan", READER);
    expect(await screen.findByLabelText("Cari nama atau kode")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Konsultan" })).toBeNull();
  });

  it("menu tidak tampil tanpa izin", async () => {
    open("/app", ["users.manage"]);
    await screen.findByRole("link", { name: "Pengguna" });
    expect(screen.queryByRole("link", { name: "Konsultan" })).toBeNull();
  });

  it("keadaan kosong dan gagal", async () => {
    let fails = true;
    open("/app/konsultan", MANAGER, {
      "GET /api/v1/consultants": () =>
        fails
          ? denied(403, "FORBIDDEN", "Ditolak server.")
          : Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
    });
    expect(await screen.findByText("Ditolak server.")).toBeTruthy();
    fails = false;
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await screen.findByText("Tidak ada konsultan yang cocok.")).toBeTruthy();
  });
});

describe("daftar tidak tertinggal setelah hak akses berubah", () => {
  it.each([
    ["izin berubah", { id: "u1", permissions: READER }],
    ["akun berganti", { id: "u2", permissions: MANAGER }],
  ])("%s: baris lama hilang selagi daftar baru dimuat", async (_, next) => {
    let me = { id: "u1", permissions: MANAGER };
    let hold = false;
    const { client } = open("/app/konsultan?q=rahasia.test", MANAGER, {
      "GET /api/v1/me": () => Response.json({ data: meData(me.id, "Alya", me.permissions) }),
      "GET /api/v1/consultants": () =>
        hold
          ? new Promise<Response>(() => {})
          : Response.json({ data: [row(1)], meta: { page: 1, pageSize: 25, total: 1 } }),
    });
    await screen.findByText("Orang 1");
    me = next;
    hold = true;
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await waitFor(() => expect(screen.queryByText("Orang 1")).toBeNull());
    const cached = client
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data);
    expect(JSON.stringify(cached)).not.toContain("Orang 1");
  });

  it("penolakan server menghapus baris lama dari cache", async () => {
    let refused = false;
    const { client } = open("/app/konsultan", MANAGER, {
      "GET /api/v1/consultants": () =>
        refused
          ? denied(403, "FORBIDDEN", "Ditolak server.")
          : Response.json({ data: [row(1)], meta: { page: 1, pageSize: 25, total: 1 } }),
    });
    await screen.findByText("Orang 1");
    refused = true;
    await act(() => client.invalidateQueries({ queryKey: ["consultants", "list"] }));
    expect(await screen.findByText("Ditolak server.")).toBeTruthy();
    const cached = client
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data);
    expect(JSON.stringify(cached)).not.toContain("Orang 1");
  });
});
