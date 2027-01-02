import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const API = "/api/v1/scheduling";
const SHIFT = {
  id: "shift-1",
  name: "Shift 1",
  startMinute: 420,
  endMinute: 540,
  weekdays: [1, 2, 3, 4, 5, 6, 7],
  isActive: true,
  version: 3,
};
const SETUP = { settings: { offerHoldHours: 48, version: 2 }, shifts: [SHIFT] };
const open = (replies: Replies = {}) =>
  openApp("/app/setelan-penjadwalan", {
    ...signedIn("master-data.manage"),
    [`GET ${API}/settings`]: () => Response.json({ data: SETUP }),
    ...replies,
  });
const sent = (method: string) => {
  const call = vi.mocked(fetch).mock.calls.findLast(([, init]) => init?.method === method);
  return JSON.parse(String(call?.[1]?.body));
};
const inDialog = () => within(screen.getByRole("dialog"));

describe("Setelan Penjadwalan", () => {
  it("menutup halaman bagi yang tidak berhak", async () => {
    openApp("/app/setelan-penjadwalan", signedIn("clients.read"));
    expect(await screen.findByText("Tidak punya akses")).toBeTruthy();
  });

  it("menyimpan lama tawaran dengan versinya, dan menolak angka di luar batas", async () => {
    const user = userEvent.setup();
    const patch = vi.fn(() => Response.json({ data: { offerHoldHours: 24, version: 3 } }));
    open({ [`PATCH ${API}/settings`]: patch });
    const field = await screen.findByLabelText("Batas jawaban (jam)");
    await user.clear(field);
    await user.type(field, "500");
    await user.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Isi angka bulat dari 1 sampai 168.")).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, "24");
    await user.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Lama tawaran disimpan.")).toBeTruthy();
    expect(sent("PATCH")).toEqual({ offerHoldHours: 24, version: 2 });
  });

  it("mengubah hari berlaku tanpa mengirim jamnya", async () => {
    const user = userEvent.setup();
    open({ [`PATCH ${API}/shifts/shift-1`]: () => Response.json({ data: SHIFT }) });
    await user.click(await screen.findByRole("button", { name: "Ubah Shift 1" }));
    expect(inDialog().queryByLabelText("Mulai (WIB)")).toBeNull();
    await user.click(inDialog().getByRole("checkbox", { name: "Jumat" }));
    await user.click(inDialog().getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    expect(sent("PATCH")).toEqual({ version: 3, name: "Shift 1", weekdays: [1, 2, 3, 4, 6, 7] });
  });

  it("menambah shift, dan menolak jam terbalik sebelum dikirim", async () => {
    const user = userEvent.setup();
    const post = vi.fn(() => Response.json({ data: SHIFT }, { status: 201 }));
    open({ [`POST ${API}/shifts`]: post });
    await user.click(await screen.findByRole("button", { name: "Tambah shift" }));
    await user.type(inDialog().getByLabelText("Nama"), "Malam");
    await user.selectOptions(inDialog().getByLabelText("Mulai (WIB)"), "19.00");
    await user.click(inDialog().getByRole("button", { name: "Simpan" }));
    expect(await inDialog().findByText("Jam selesai harus sesudah jam mulai.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    await user.selectOptions(inDialog().getByLabelText("Selesai (WIB)"), "21.00");
    await user.click(inDialog().getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Shift ditambahkan.")).toBeTruthy();
    expect(sent("POST")).toEqual({
      name: "Malam",
      startMinute: 1140,
      endMinute: 1260,
      weekdays: [1, 2, 3, 4, 5, 6, 7],
    });
  });

  it("menonaktifkan sesudah konfirmasi, dan menampilkan bentrokan versi", async () => {
    const user = userEvent.setup();
    open({
      [`PATCH ${API}/shifts/shift-1`]: () =>
        denied(409, "STALE_VERSION", "Sudah diubah orang lain."),
    });
    await user.click(await screen.findByRole("button", { name: "Nonaktifkan Shift 1" }));
    await user.click(inDialog().getByRole("button", { name: "Nonaktifkan" }));
    expect(await screen.findByText("Sudah diubah orang lain.")).toBeTruthy();
    expect(sent("PATCH")).toEqual({ version: 3, isActive: false });
  });
});

describe("Tanggal Tutup", () => {
  const DATE = { closedOn: "2099-08-17", label: "Libur contoh" };
  const openDates = (permissions: string[], replies: Replies = {}) =>
    openApp("/app/tanggal-tutup", {
      ...signedIn(...permissions),
      [`GET ${API}/closed-dates`]: () => Response.json({ data: [DATE] }),
      ...replies,
    });

  it("yang hanya boleh membaca tidak melihat tombol ubah", async () => {
    openDates(["scheduling.read"]);
    expect(await screen.findByText("Libur contoh")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tambah tanggal" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Hapus/ })).toBeNull();
  });

  it("menambah dan menghapus tanggal", async () => {
    const user = userEvent.setup();
    openDates(["scheduling.read", "scheduling.needs.manage"], {
      [`POST ${API}/closed-dates`]: () => Response.json({ data: DATE }, { status: 201 }),
      [`DELETE ${API}/closed-dates/2099-08-17`]: () => new Response(null, { status: 204 }),
    });
    await user.click(await screen.findByRole("button", { name: "Tambah tanggal" }));
    await user.type(inDialog().getByLabelText("Tanggal"), "2099-08-17");
    await user.type(inDialog().getByLabelText("Keterangan"), "Libur contoh");
    await user.click(inDialog().getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Tanggal tutup ditambahkan.")).toBeTruthy();
    expect(sent("POST")).toEqual(DATE);
    await user.click(screen.getByRole("button", { name: /Hapus tanggal tutup/ }));
    await user.click(inDialog().getByRole("button", { name: "Hapus" }));
    expect(await screen.findByText("Tanggal tutup dihapus.")).toBeTruthy();
  });
});
