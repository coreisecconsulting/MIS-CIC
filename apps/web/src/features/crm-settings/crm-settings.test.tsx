import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies, signedIn } from "../../../test/render-app";

const settings = {
  columns: [
    { key: "new", label: "Klien Baru", version: 1 },
    { key: "closing", label: "Closing / Akad", version: 2 },
  ],
  stages: [
    { key: "lead_in", label: "Lead masuk", columnKey: "new", version: 1 },
    { key: "agreement", label: "Akad proyek", columnKey: "closing", version: 5 },
    { key: "lost", label: "Tidak lanjut", columnKey: null, version: 1 },
  ],
};
const ok = (data: unknown = settings) => Response.json({ data });
const open = (
  extra: Replies = {},
  client = createQueryClient(),
  permission = "crm-stages.manage",
) =>
  openApp(
    "/app/tahap-klien",
    {
      ...signedIn(permission),
      "GET /api/v1/crm/settings": () => ok(),
      "PATCH /api/v1/crm/stages/agreement": () => ok(),
      "PATCH /api/v1/crm/stages/lost": () => ok(),
      "PATCH /api/v1/crm/columns/closing": () => ok(),
      "PUT /api/v1/crm/column-order": () => ok(),
      ...extra,
    },
    client,
  );
const writes = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => (init?.method ?? "GET") !== "GET")
    .map(([url, init]) => [`${init?.method} ${url}`, JSON.parse(String(init?.body))]);
async function edit(name: string) {
  await userEvent.click(await screen.findByRole("button", { name: `Ubah ${name}` }));
  return within(screen.getByRole("dialog"));
}
async function rename(dialog: ReturnType<typeof within>, text: string) {
  await userEvent.clear(dialog.getByLabelText("Nama"));
  await userEvent.click(dialog.getByLabelText("Nama"));
  await userEvent.paste(text);
}

it("mengganti nama tahap dan letaknya di papan", async () => {
  open();
  const dialog = await edit("Akad proyek");
  await rename(dialog, "Akad");
  await userEvent.selectOptions(dialog.getByLabelText("Kolom papan"), "new");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
  expect(writes()).toEqual([
    ["PATCH /api/v1/crm/stages/agreement", { version: 5, label: "Akad", columnKey: "new" }],
  ]);
});

it("tahap akhir tidak bisa diberi kolom", async () => {
  open();
  expect(await screen.findByText("Tahap akhir, tidak tampil di papan")).toBeTruthy();
  const dialog = await edit("Tidak lanjut");
  expect(dialog.queryByLabelText("Kolom papan")).toBeNull();
  await rename(dialog, "Batal");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  await waitFor(() =>
    expect(writes()[0]?.[1]).toEqual({ version: 1, label: "Batal", columnKey: null }),
  );
});

it("nama kosong ditandai, dan nama ganda dari server tampil di isiannya", async () => {
  open({
    "PATCH /api/v1/crm/columns/closing": () =>
      denied(400, "VALIDATION_FAILED", "Periksa isian.", { label: "Nama ini sudah dipakai." }),
  });
  const dialog = await edit("Closing / Akad");
  await rename(dialog, " ");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(await dialog.findByText(/minimal 2 huruf/)).toBeTruthy();
  expect(writes()).toEqual([]);
  await rename(dialog, "Klien Baru");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(await dialog.findByText("Nama ini sudah dipakai.")).toBeTruthy();
});

it("mengirim urutan kolom yang baru beserta versinya, dan menjelaskan bentrok", async () => {
  open({
    "PUT /api/v1/crm/column-order": () => denied(409, "STALE_VERSION", "Sudah diubah orang lain."),
  });
  const up = await screen.findByRole<HTMLButtonElement>("button", { name: "Naikkan Klien Baru" });
  expect(up.disabled).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Naikkan Closing / Akad" }));
  expect(await screen.findByText(/Sudah diubah orang lain/)).toBeTruthy();
  expect(writes()).toEqual([
    [
      "PUT /api/v1/crm/column-order",
      {
        columns: [
          { key: "closing", version: 2 },
          { key: "new", version: 1 },
        ],
      },
    ],
  ]);
});

function held() {
  let finish: (response: Response) => void = () => {};
  return {
    reply: () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
    answer: (response: Response) => act(async () => finish(response)),
  };
}

it("jawaban terlambat tidak menutup formulir lain yang sudah dibuka", async () => {
  const { reply, answer } = held();
  open({ "PATCH /api/v1/crm/stages/agreement": reply });
  const first = await edit("Akad proyek");
  await rename(first, "Akad");
  await userEvent.click(first.getByRole("button", { name: "Simpan" }));
  await userEvent.click(first.getByRole("button", { name: "Batal" }));
  const second = await edit("Tidak lanjut");
  await rename(second, "Batal lanjut");
  await answer(ok());
  expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
  expect(screen.getByDisplayValue("Batal lanjut")).toBeTruthy();
});

it("gagal sesudah formulirnya ditutup: pengguna tetap diberi tahu", async () => {
  const { reply, answer } = held();
  open({ "PATCH /api/v1/crm/stages/agreement": reply });
  const dialog = await edit("Akad proyek");
  await rename(dialog, "Akad");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  await userEvent.click(dialog.getByRole("button", { name: "Batal" }));
  await answer(denied(500, "INTERNAL", "Gangguan."));
  expect(await screen.findByText(/"Akad proyek" belum pasti tersimpan/)).toBeTruthy();
});

it("bentrok dijelaskan dan tidak bisa diulang dengan versi lama, walau daftarnya gagal dimuat", async () => {
  let fail = false;
  open({
    "GET /api/v1/crm/settings": () => (fail ? denied(500, "INTERNAL", "Gangguan.") : ok()),
    "PATCH /api/v1/crm/stages/agreement": () => {
      fail = true;
      return denied(409, "STALE_VERSION", "Sudah diubah.");
    },
  });
  const dialog = await edit("Akad proyek");
  await rename(dialog, "Akad");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  expect(await dialog.findByText(/Tutup, lalu buka lagi/)).toBeTruthy();
  expect(dialog.getByRole<HTMLButtonElement>("button", { name: "Simpan" }).disabled).toBe(true);
  expect(await screen.findByText(/Gangguan/)).toBeTruthy();
  expect(screen.getByDisplayValue("Akad")).toBeTruthy();
  expect(writes()).toHaveLength(1);
});

it("akun berganti: formulir dan hasil simpan akun lama tidak tampil", async () => {
  const { reply, answer } = held();
  const client = createQueryClient();
  let user = meData("u1", "Alya", ["crm-stages.manage"]);
  open({ "GET /api/v1/me": () => ok(user), "PATCH /api/v1/crm/stages/agreement": reply }, client);
  const dialog = await edit("Akad proyek");
  await rename(dialog, "Tulisan Alya");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  user = meData("u2", "Bima", ["crm-stages.manage"]);
  await act(async () => {
    await client.invalidateQueries({ queryKey: ["me"] });
  });
  await answer(ok());
  await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
  expect(screen.queryByDisplayValue("Tulisan Alya")).toBeNull();
  expect(screen.queryByText("Perubahan disimpan.")).toBeNull();
});

it("izin lain berubah selagi menyimpan: formulirnya tidak tertinggal tanpa kabar", async () => {
  const { reply, answer } = held();
  const client = createQueryClient();
  let user = meData("u1", "Alya", ["crm-stages.manage"]);
  open({ "GET /api/v1/me": () => ok(user), "PATCH /api/v1/crm/stages/agreement": reply }, client);
  const dialog = await edit("Akad proyek");
  await rename(dialog, "Akad");
  await userEvent.click(dialog.getByRole("button", { name: "Simpan" }));
  user = meData("u1", "Alya", ["crm-stages.manage", "clients.read"]);
  await act(async () => {
    await client.invalidateQueries({ queryKey: ["me"] });
  });
  await answer(ok());
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(await screen.findByRole("heading", { name: "Tahap Klien" })).toBeTruthy();
});

it("selain Super Admin tidak punya menu dan tidak meminta datanya", async () => {
  open({}, createQueryClient(), "clients.read");
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Tahap Klien" })).toBeNull();
  expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes("/crm/"))).toBe(false);
});
