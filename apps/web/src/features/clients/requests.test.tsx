import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const SEARCH = "/api/v1/consultation-requests/search";
const PROGRAMS = "/api/v1/consultation-requests/programs";
const ALLOWED = ["clients.read", "consultation-requests.read"];
const sent = {
  id: "p1",
  programName: "Initial Business Check",
  status: "submitted",
  createdAt: "2026-12-31T18:30:00.000Z",
  client: {
    id: "k1",
    code: "CIC-C-0001",
    businessName: "Toko Contoh",
    stageLabel: "Tidak lanjut",
    status: "lost",
    isArchived: true,
  },
};
const page = (data: object[]) =>
  Response.json({ data, meta: { page: 1, pageSize: 25, total: data.length } });
const open = (reply: () => Response, permissions = ALLOWED, path = "/app/pengajuan") =>
  openApp(path, {
    ...signedIn(...permissions),
    [`POST ${SEARCH}`]: reply,
    [`GET ${PROGRAMS}`]: () =>
      Response.json({ data: [{ key: "ibc", name: "Nama dari Master Layanan" }] }),
  } satisfies Replies);
const searches = () => vi.mocked(fetch).mock.calls.filter(([url]) => url === SEARCH);
const last = () => JSON.parse(String(searches().at(-1)?.[1]?.body));

describe("daftar pengajuan", () => {
  it("menampilkan layanan, waktu WIB, status, dan tautan ke kliennya", async () => {
    open(() => page([sent]));
    const table = await screen.findByRole("table", { name: "Daftar pengajuan" });
    const link = await within(table).findByRole("link", { name: "Toko Contoh" });
    expect(link.getAttribute("href")).toBe("/app/klien/k1");
    const row = within(link.closest("tr") as HTMLElement);
    for (const text of ["Initial Business Check", "Terkirim", "Tidak Lanjut", "Terarsip"])
      expect(row.getByText(text)).toBeTruthy();
    // 18.30 UTC sudah berganti hari di WIB.
    expect(row.getByText(/1 Jan 2027.*01\.30 WIB/)).toBeTruthy();
  });

  it("saringan ditulis ke alamat, sedangkan kata pencarian tidak", async () => {
    const user = userEvent.setup();
    const router = open(() => page([]));
    await screen.findByText("Belum ada pengajuan.");
    await user.selectOptions(screen.getByRole("combobox", { name: "Status pengajuan" }), "closed");
    await screen.findByRole("option", { name: "Nama dari Master Layanan" });
    await user.selectOptions(screen.getByRole("combobox", { name: "Layanan" }), "ibc");
    await user.type(screen.getByRole("searchbox", { name: "Cari usaha atau kode klien" }), "toko");
    await waitFor(() =>
      expect(last()).toMatchObject({ status: "closed", program: "ibc", q: "toko" }),
    );
    expect(await screen.findByText("Tidak ada pengajuan yang cocok.")).toBeTruthy();
    expect(router.state.location.search).toBe("?status=closed&program=ibc");
  });

  it("jawaban yang membawa isi formulir ditolak, bukan ditampilkan", async () => {
    open(() => page([{ ...sent, answers: { debtRemaining: "RAHASIA" } }]));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/RAHASIA|Toko Contoh/);
  });

  it("kegagalan server ditampilkan", async () => {
    open(() => denied(500, "INTERNAL", "Terjadi gangguan."));
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  // Menu dan alamat langsung harus memberi jawaban yang sama untuk gabungan izin yang sama.
  it("dengan kedua izin, menunya tampil dan halamannya terbuka", async () => {
    open(() => page([sent]));
    expect(await screen.findByRole("link", { name: "Toko Contoh" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pengajuan" })).toBeTruthy();
  });

  it.each([
    ["izin klien yang dimiliki Marketing", ["clients.read", "clients.identity.read"]],
    ["izin klien saja", ["clients.read"]],
    ["izin daftar pengajuan tanpa izin klien", ["consultation-requests.read"]],
    ["cakupan assigned", ["clients.read", "consultation-requests.read:assigned"]],
    ["izin klien bercakupan assigned", ["clients.read:assigned", "consultation-requests.read"]],
  ])("dengan %s, menunya tidak ada dan alamat langsungnya tertutup", async (_name, permissions) => {
    open(() => page([sent]), permissions);
    expect(await screen.findByRole("heading", { name: "Tidak punya akses" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Pengajuan" })).toBeNull();
    expect(searches()).toHaveLength(0);
  });
});
