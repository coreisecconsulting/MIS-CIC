import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const LIST = "/api/v1/programs";
const program = (id: string, name: string, changes = {}) => ({
  id,
  key: id,
  name,
  summary: null,
  icon: "store",
  isPublic: true,
  isRequestable: false,
  isActive: true,
  version: 4,
  ...changes,
});
const rows = [program("a", "Layanan A"), program("b", "Layanan B", { isActive: false })];
const open = (replies: Replies = {}, permissions = ["master-data.manage"]) =>
  openApp("/app/layanan", {
    ...signedIn(...permissions),
    [`GET ${LIST}`]: () =>
      Response.json({ data: rows, meta: { page: 1, pageSize: 100, total: rows.length } }),
    ...replies,
  });
const sent = (method: string) => {
  const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === method);
  return JSON.parse(String(call?.[1]?.body));
};
const saved = () => Response.json({ data: rows[0] });

describe("Master Layanan", () => {
  it("layanan baru bawaannya belum tampil di mana pun", async () => {
    open({ [`POST ${LIST}`]: () => Response.json({ data: rows[0] }, { status: 201 }) });
    await userEvent.click(await screen.findByRole("button", { name: "Tambah layanan" }));
    await userEvent.type(screen.getByLabelText("Nama"), "Layanan C");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Layanan ditambahkan.")).toBeTruthy();
    expect(sent("POST")).toEqual({
      name: "Layanan C",
      summary: "",
      icon: "briefcase",
      isPublic: false,
      isRequestable: false,
    });
  });

  it("mengubah memakai versi yang sedang dilihat", async () => {
    open({ [`PATCH ${LIST}/a`]: saved });
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Layanan A" }));
    await userEvent.click(screen.getByLabelText("Bisa diajukan member"));
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    expect(sent("PATCH")).toMatchObject({ isPublic: true, isRequestable: true, version: 4 });
  });

  it("perubahan yang basi disebutkan dan isiannya tidak hilang", async () => {
    open({ [`PATCH ${LIST}/a`]: () => denied(409, "STALE_VERSION", "Sudah diubah orang lain.") });
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Layanan A" }));
    await userEvent.type(screen.getByLabelText("Nama"), " baru");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Sudah diubah orang lain.");
    expect((screen.getByLabelText("Nama") as HTMLInputElement).value).toBe("Layanan A baru");
  });

  it("menonaktifkan meminta konfirmasi, mengaktifkan tidak", async () => {
    open({ [`PATCH ${LIST}/a`]: saved });
    expect(await screen.findByRole("button", { name: "Aktifkan Layanan B" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Nonaktifkan Layanan A" }));
    const dialog = screen.getByRole("dialog", { name: "Nonaktifkan Layanan A?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Nonaktifkan" }));
    await waitFor(() => expect(sent("PATCH")).toEqual({ isActive: false, version: 4 }));
  });

  it("memindahkan urutan, dan ujungnya tidak bisa dilewati", async () => {
    open({ [`POST ${LIST}/a/move`]: saved });
    const down = await screen.findByRole("button", { name: "Turunkan Layanan A" });
    expect(screen.getByRole("button", { name: "Naikkan Layanan A" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Turunkan Layanan B" })).toHaveProperty(
      "disabled",
      true,
    );
    await userEvent.click(down);
    await waitFor(() => expect(sent("POST")).toEqual({ direction: "down", version: 4 }));
  });

  it("tanpa izinnya, menu dan halamannya tertutup", async () => {
    open({}, ["clients.read"]);
    expect(await screen.findByRole("heading", { name: "Tidak punya akses" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Layanan" })).toBeNull();
  });
});
