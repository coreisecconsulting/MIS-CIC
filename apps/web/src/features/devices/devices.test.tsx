import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const current = {
  id: `1.${"a".repeat(43)}`,
  current: true,
  browser: "Firefox",
  os: "Windows",
  createdAt: 1700000000000,
  lastSeenAt: 1700001000000,
};
const other = { ...current, id: `2.${"b".repeat(43)}`, current: false, browser: null, os: null };
const list = "GET /api/v1/me/sessions";
const remove = `DELETE /api/v1/me/sessions/${other.id}`;
const page = (data: (typeof other | typeof current)[]) =>
  Response.json({ data, meta: { page: 1, pageSize: 10, total: data.length } });
const open = (replies: Replies) => openApp("/app/perangkat", { ...signedIn(), ...replies });
const button = () => screen.findByRole("button", { name: /Akhiri sesi Tidak diketahui/ });
const confirm = () =>
  within(screen.getByRole("dialog")).getByRole("button", { name: "Akhiri sesi" });

describe("Perangkat masuk", () => {
  it("menyediakan tautan akun lewat papan ketik tanpa peran khusus", async () => {
    const user = userEvent.setup();
    open({ [list]: () => page([current]) });
    const trigger = await screen.findByRole("button", { name: "Menu akun Alya" });
    trigger.focus();
    await user.keyboard("{Enter}");
    await user.tab({ shift: true });
    const link = screen.getByRole("link", { name: "Perangkat masuk" });
    expect(document.activeElement).toBe(link);
    expect(link.getAttribute("href")).toBe("/app/perangkat");
  });
  it("membedakan sesi ini dan meminta konfirmasi sebelum mengakhiri sesi lain sekali", async () => {
    const user = userEvent.setup();
    let removed = false;
    const revoke = vi.fn(() => {
      removed = true;
      return new Response(null, { status: 204 });
    });
    open({ [list]: () => page(removed ? [current] : [current, other]), [remove]: revoke });
    const action = await button();
    expect(screen.getByText("Sesi ini")).toBeTruthy();
    expect(screen.getByText("Firefox / Windows")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Akhiri sesi/ })).toHaveLength(1);
    action.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "Batal" }));
    expect(revoke).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(action);
    await user.click(action);
    await user.click(confirm());
    expect(await screen.findByText("Sesi perangkat telah diakhiri.")).toBeTruthy();
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Tidak diketahui")).toBeNull();
  });
  it("menyegarkan daftar ketika sesi sudah berakhir", async () => {
    const user = userEvent.setup();
    let gone = false;
    open({
      [list]: () => page(gone ? [current] : [other]),
      [remove]: () => {
        gone = true;
        return denied(404, "NOT_FOUND", "Tidak ada");
      },
    });
    await user.click(await button());
    await user.click(confirm());
    await screen.findByText("Sesi tidak ditemukan atau sudah berakhir.");
    expect(await screen.findByText("Sesi ini")).toBeTruthy();
  });
  it("menampilkan kegagalan dan daftar kosong sesudah mencoba lagi", async () => {
    const user = userEvent.setup();
    let failed = true;
    open({ [list]: () => (failed ? denied(500, "INTERNAL", "Gagal membaca sesi.") : page([])) });
    await screen.findByText("Gagal membaca sesi.");
    failed = false;
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    await screen.findByText("Tidak ada sesi aktif.");
  });
  it("mempertahankan baris saat pencabutan gagal", async () => {
    const user = userEvent.setup();
    open({
      [list]: () => page([other]),
      [remove]: () => denied(500, "INTERNAL", "Gagal mengakhiri sesi."),
    });
    await user.click(await button());
    await user.click(confirm());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Gagal mengakhiri sesi.")).toBeTruthy();
    expect(await button()).toBeTruthy();
  });
});
