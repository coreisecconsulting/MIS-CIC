import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { board, calls, card, held, ok, open as openBoard, START } from "../../../test/crm-board";
import { denied, type Replies } from "../../../test/render-app";

const READ = ["clients.read", "clients.notes.read"];
const MANAGE = [...READ, "clients.notes.manage", "clients.crm.manage"];
const GET = "GET /api/v1/clients/k1/followups";
const CREATE = "POST /api/v1/clients/k1/followups";
const FINISH = "POST /api/v1/clients/k1/followups/f1/complete";
const form = {
  pics: [
    { id: "u1", label: "Alya" },
    { id: "u9", label: "Eka" },
  ],
  defaultPicId: "u9",
};
const item = (id: string, changes: Record<string, unknown> = {}) => ({
  id,
  state: "active",
  dueOn: "2027-01-05",
  pic: { id: "u9", label: "Eka" },
  channel: null,
  summary: null,
  nextAction: null,
  noNextReason: null,
  createdBy: "Alya",
  createdAt: "2026-12-26T01:00:00.000Z",
  closedAt: null,
  ...changes,
});
const EMPTY = {
  marker: { status: "never", dueOn: null },
  today: "2026-12-26",
  active: null,
  history: [],
  form,
};
const ACTIVE = {
  ...EMPTY,
  marker: { status: "scheduled", dueOn: "2027-01-05" },
  active: item("f1"),
};
const DONE = item("f0", {
  state: "done",
  channel: "phone",
  summary: "Minta proposal",
  noNextReason: "Menunggu klien",
  closedAt: "2026-12-25T18:00:00.000Z",
});
const STOPPED = item("f2", { state: "stopped", closedAt: "2026-12-20T01:00:00.000Z" });

function open(reply: () => unknown, extra: Replies = {}, permissions = MANAGE) {
  return openBoard(
    {
      "GET /api/v1/clients/k1": () =>
        ok({
          id: "k1",
          version: 3,
          groups: { summary: { businessName: "Kopi Satu", sector: null } },
        }),
      "GET /api/v1/clients/k1/stages": () => ok({ version: 3, history: [], moves: [] }),
      [GET]: () => ok(reply()),
      ...extra,
    },
    permissions,
    "/app/crm/k1",
  );
}
const section = () => screen.findByRole("region", { name: "Follow up" });
const press = async (name: string) =>
  userEvent.click(within(await section()).getByRole("button", { name }));
const fill = async (label: string, value: string) => {
  const field = within(await section()).getByLabelText(label);
  if (field instanceof HTMLSelectElement) return userEvent.selectOptions(field, value);
  await userEvent.clear(field);
  await userEvent.type(field, value);
};
const sent = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => /followups/.test(String(url)) && init?.method === "POST")
    .map(([url, init]) => ({
      url,
      body: JSON.parse(String(init?.body)),
      actor: new Headers(init?.headers).get("X-Expected-Actor"),
    }));

afterEach(() => onlineManager.setOnline(true));

describe("penanda", () => {
  it.each([
    [{ status: "never", dueOn: null }, "Belum di-follow up"],
    [{ status: "scheduled", dueOn: "2027-01-05" }, "Berikutnya 5 Jan 2027"],
    [{ status: "today", dueOn: "2026-12-26" }, "Jatuh tempo hari ini"],
    [{ status: "overdue", dueOn: "2026-12-25" }, "Terlambat 25 Des 2026"],
    [{ status: "unscheduled", dueOn: null }, "Tanpa jadwal"],
  ])("%o tampil di kartu", async (followUp, text) => {
    openBoard({
      "GET /api/v1/crm/board": () =>
        ok(board({ "Klien Baru": { cards: [card("k1", "Kopi Satu", { followUp })] } })),
    });
    const link = await screen.findByRole("link", { name: "Kopi Satu" });
    expect(within(link.closest("li") as HTMLElement).getByText(text)).toBeTruthy();
  });

  it("dua angka utama tampil hanya bila server mengirimnya", async () => {
    const figures = { followUps: { never: 4, overdue: 2 } };
    const { client } = openBoard({
      "GET /api/v1/crm/board": () => ok(board({ "Klien Baru": { cards: [] } }, figures)),
    });
    expect((await screen.findByText("Belum di-follow up")).closest("div")?.textContent).toContain(
      "4",
    );
    expect(screen.getByText("Follow up terlambat").closest("div")?.textContent).toContain("2");
    client.clear();
  });

  it("tanpa izin catatan: tidak ada bagian, penanda, atau permintaannya", async () => {
    open(() => ACTIVE, {}, ["clients.read"]);
    await screen.findByText("Tahap klien");
    expect(screen.queryByRole("region", { name: "Follow up" })).toBeNull();
    expect(screen.queryByText(/di-follow up|terlambat/i)).toBeNull();
    expect(calls("/followups")).toHaveLength(0);
  });
});

describe("menjadwalkan", () => {
  it("mengusulkan PIC, mengirim atas nama pengguna, lalu menampilkan hasilnya", async () => {
    let current: unknown = EMPTY;
    open(() => current, {
      [CREATE]: () => {
        current = ACTIVE;
        return ok({ id: "f1" });
      },
    });
    await press("Jadwalkan follow up");
    expect(within(await section()).getByLabelText<HTMLSelectElement>("PIC").value).toBe("u9");
    await press("Simpan");
    expect(within(await section()).getByText("Pilih tanggalnya.")).toBeTruthy();
    expect(sent()).toHaveLength(0);
    await fill("Tanggal jatuh tempo", "2027-01-05");
    await press("Simpan");
    expect(await screen.findByText("Follow up dijadwalkan.")).toBeTruthy();
    expect(sent()).toEqual([
      {
        url: "/api/v1/clients/k1/followups",
        body: { dueOn: "2027-01-05", picUserId: "u9" },
        actor: "u1",
      },
    ]);
    expect(within(await section()).getByText("Berikutnya 5 Jan 2027")).toBeTruthy();
    await waitFor(() => expect(calls("/crm/board").length).toBeGreaterThan(1));
  });

  it("jadwal yang dihentikan hanya diusulkan: tidak ada yang terkirim sampai disimpan", async () => {
    const reopened = {
      ...EMPTY,
      marker: { status: "unscheduled", dueOn: null },
      history: [STOPPED],
    };
    open(() => reopened, { [CREATE]: () => ok({ id: "f3" }) });
    expect(within(await section()).getByText(/dihentikan saat klien ini berhenti/)).toBeTruthy();
    expect(within(await section()).getByText("Dihentikan")).toBeTruthy();
    await press("Jadwalkan follow up");
    expect(
      within(await section()).getByLabelText<HTMLInputElement>("Tanggal jatuh tempo").value,
    ).toBe("2027-01-05");
    expect(sent()).toHaveLength(0);
    await press("Simpan");
    await waitFor(() => expect(sent()).toHaveLength(1));
  });

  it("jadwal lama yang tanggalnya sudah lewat tidak diusulkan tanggalnya", async () => {
    const past = { ...STOPPED, dueOn: "2026-12-01" };
    open(() => ({ ...EMPTY, history: [past] }));
    await press("Jadwalkan follow up");
    expect(
      within(await section()).getByLabelText<HTMLInputElement>("Tanggal jatuh tempo").value,
    ).toBe("");
  });

  it.each([
    ["yang hanya boleh melihat", { ...ACTIVE, form: undefined }],
    ["klien yang tidak berjalan", { ...EMPTY, marker: null, history: [DONE] }],
  ])("%s: tanpa tombol", async (_, reply) => {
    open(() => reply);
    await within(await section()).findAllByText(/Jatuh tempo|tidak sedang berjalan/);
    expect(within(await section()).queryByRole("button")).toBeNull();
  });
});

describe("menyelesaikan", () => {
  it("dengan jadwal berikutnya, atau dengan alasan; keduanya tidak pernah bersamaan", async () => {
    open(() => ACTIVE, { [FINISH]: () => ok({ id: "f1" }) });
    await press("Selesaikan follow up");
    await press("Simpan");
    expect(within(await section()).getByText("Pilih kanalnya.")).toBeTruthy();
    expect(
      within(await section()).getByText("Pilih jadwal berikutnya, atau tanpa jadwal."),
    ).toBeTruthy();
    await fill("Kanal", "whatsapp");
    await fill("Hasil", "Tertarik");
    await fill("Sesudah ini", "none");
    await press("Simpan");
    expect(within(await section()).getByText("Tulis alasannya.")).toBeTruthy();
    await fill("Alasan tanpa jadwal", "Menunggu");
    await fill("Sesudah ini", "next");
    await fill("Tanggal jatuh tempo", "2027-01-12");
    await press("Simpan");
    await screen.findByText("Follow up diselesaikan.");
    expect(sent().map(({ body }) => body)).toEqual([
      {
        channel: "whatsapp",
        summary: "Tertarik",
        next: { dueOn: "2027-01-12", picUserId: "u9", action: null },
      },
    ]);
  });

  it("sudah diselesaikan orang lain: isiannya tidak tersimpan ke jadwal berikutnya", async () => {
    let current: unknown = ACTIVE;
    open(() => current, {
      [FINISH]: () => {
        current = { ...ACTIVE, active: item("f9", { dueOn: "2027-02-01" }), history: [DONE] };
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await press("Selesaikan follow up");
    await fill("Kanal", "phone");
    await fill("Sesudah ini", "none");
    await fill("Alasan tanpa jadwal", "Cukup");
    await press("Simpan");
    expect(await screen.findByText(/sudah diubah orang lain/)).toBeTruthy();
    await waitFor(async () =>
      expect(within(await section()).queryByRole("button", { name: "Simpan" })).toBeNull(),
    );
    expect(sent()).toHaveLength(1);
  });

  it("kesalahan dari server tampil di isiannya, dan isian lain tidak hilang", async () => {
    open(() => ACTIVE, {
      [FINISH]: () =>
        denied(400, "VALIDATION_FAILED", "Periksa.", {
          "next.picUserId": "PIC harus akun Tim Pusat yang aktif.",
        }),
    });
    await press("Selesaikan follow up");
    await fill("Kanal", "phone");
    await fill("Hasil", "Catatan panjang");
    await fill("Sesudah ini", "next");
    await fill("Tanggal jatuh tempo", "2027-01-12");
    await press("Simpan");
    expect(await screen.findByText("PIC harus akun Tim Pusat yang aktif.")).toBeTruthy();
    expect(within(await section()).getByLabelText<HTMLTextAreaElement>("Hasil").value).toBe(
      "Catatan panjang",
    );
  });

  it("riwayat menyebut yang selesai dengan kanal, hasil, dan alasannya", async () => {
    open(() => ({ ...EMPTY, marker: { status: "unscheduled", dueOn: null }, history: [DONE] }));
    const history = within(await screen.findByRole("list", { name: "Riwayat follow up" }));
    expect(history.getByText("Selesai")).toBeTruthy();
    expect(history.getByText(/Telepon/)).toBeTruthy();
    // 18.00 UTC sudah hari berikutnya di WIB.
    expect(history.getByText(/26 Des 2026/)).toBeTruthy();
    expect(history.getByText("Minta proposal")).toBeTruthy();
    expect(history.getByText("Menunggu klien")).toBeTruthy();
  });
});

describe("hasil yang belum pasti dan akun", () => {
  const plan = async () => {
    await press("Jadwalkan follow up");
    await fill("Tanggal jatuh tempo", "2027-01-05");
  };

  it("offline: tidak dikirim, juga sesudah tersambung", async () => {
    open(() => EMPTY, { [CREATE]: () => ok({ id: "f1" }) });
    await plan();
    act(() => onlineManager.setOnline(false));
    await press("Simpan");
    expect(await screen.findByText(/Follow up belum disimpan/)).toBeTruthy();
    act(() => onlineManager.setOnline(true));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(sent()).toHaveLength(0);
  });

  it("koneksi putus sesudah dikirim: belum pasti, dibaca ulang, dan tidak dikirim lagi", async () => {
    let current: unknown = EMPTY;
    open(() => current, {
      [CREATE]: () => {
        current = ACTIVE;
        return Promise.reject(new TypeError("putus"));
      },
    });
    await plan();
    await press("Simpan");
    expect(await screen.findByText(/^Belum pasti tersimpan/)).toBeTruthy();
    expect(await within(await section()).findByText("Berikutnya 5 Jan 2027")).toBeTruthy();
    expect(within(await section()).queryByRole("button", { name: "Simpan" })).toBeNull();
    expect(sent()).toHaveLength(1);
  });

  it("akun berganti selagi menyimpan: hasil dan isiannya tidak tertinggal", async () => {
    const { reply, answer } = held();
    const { become, cached } = open(() => EMPTY, { [CREATE]: reply });
    await plan();
    await press("Simpan");
    await waitFor(() => expect(sent()).toHaveLength(1));
    await become("u2", ["clients.read"]);
    await answer(ok({ id: "f1" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByText(/dijadwalkan/)).toBeNull();
    expect(screen.queryByRole("region", { name: "Follow up" })).toBeNull();
    expect(cached()).not.toContain("defaultPicId");
  });
});

it("papan tanpa penanda tetap tampil", async () => {
  openBoard({ "GET /api/v1/crm/board": () => ok(START) });
  await screen.findByRole("link", { name: "Kopi Satu" });
  expect(screen.queryByText(/di-follow up|terlambat|tanpa jadwal/i)).toBeNull();
});
