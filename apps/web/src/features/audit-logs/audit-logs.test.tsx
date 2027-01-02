import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const LOGS = "GET /api/v1/admin/audit-logs";
const entry = {
  id: "1766458800000-2",
  occurredAt: "2026-12-23T03:00:00.000Z",
  actor: { id: "u-2", name: "Budi Contoh" },
  action: "user.updated",
  target: { type: "user", name: "Citra Contoh" },
  details: [{ label: "Status", value: "Nonaktif" }],
};
const guest = {
  ...entry,
  id: "1766458700000-1",
  actor: null,
  action: "session.denied",
  target: { type: "user", name: null },
  details: [{ label: "Alasan", value: "Email belum terdaftar" }],
};
const page = (data: unknown[], meta: { newer?: string | null; older?: string | null } = {}) =>
  Response.json({ data, meta: { pageSize: 25, newer: null, older: null, ...meta } });
const open = (replies: Replies, path = "/app/riwayat-aktivitas") =>
  openApp(path, { ...signedIn("audit-logs.read"), ...replies });
const requested = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([input]) => String(input))
    .filter((url) => url.includes("/admin/audit-logs"));

describe("Riwayat Aktivitas", () => {
  it("menampilkan kejadian dalam WIB, pelaku tamu, dan rincian", async () => {
    open({ [LOGS]: () => page([entry, guest]) });
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Pengguna diubah")).toBeTruthy();
    expect(within(table).getByText("Login ditolak")).toBeTruthy();
    expect(within(table).getByText("Tamu atau sistem")).toBeTruthy();
    expect(within(table).getByText("Citra Contoh")).toBeTruthy();
    expect(screen.getByText("Email belum terdaftar")).toBeTruthy();
    expect(within(table).getAllByText(/23 Des 2026.*10\.00\.00/)).toHaveLength(2);
    expect(requested()).toEqual(["/api/v1/admin/audit-logs?"]);
  });

  it("menyaring dan kembali ke catatan terbaru setiap filter berubah", async () => {
    const user = userEvent.setup();
    open({ [LOGS]: () => page([entry], { older: "1766458800000-2" }) });
    await user.click(await screen.findByRole("button", { name: "Lebih lama" }));
    await waitFor(() => expect(requested().at(-1)).toContain("before=1766458800000-2"));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Jenis kejadian" }),
      "session.denied",
    );
    await waitFor(() =>
      expect(requested().at(-1)).toBe("/api/v1/admin/audit-logs?action=session.denied"),
    );
    await user.click(screen.getByRole("button", { name: "Tampilkan aktivitas Budi Contoh" }));
    await waitFor(() => expect(requested().at(-1)).toContain("actor=u-2"));
    await user.click(await screen.findByRole("button", { name: /Pelaku: Budi Contoh/ }));
    await waitFor(() =>
      expect(requested().at(-1)).toBe("/api/v1/admin/audit-logs?action=session.denied"),
    );
  });

  it("menyediakan tombol halaman sesuai posisi", async () => {
    const user = userEvent.setup();
    open(
      { [LOGS]: () => page([], { newer: null, older: null }) },
      "/app/riwayat-aktivitas?before=1-1&page=3",
    );
    expect(await screen.findByText("Belum ada aktivitas yang cocok.")).toBeTruthy();
    expect(requested()[0]).toBe("/api/v1/admin/audit-logs?before=1-1");
    expect(screen.getByRole("button", { name: "Lebih lama" }).hasAttribute("disabled")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Terbaru" }));
    await waitFor(() => expect(requested().at(-1)).toBe("/api/v1/admin/audit-logs?"));
  });

  it("menghitung nomor halaman saat maju dan mundur, tanpa mengirimnya ke server", async () => {
    const user = userEvent.setup();
    open({ [LOGS]: () => page([entry, guest], { older: "1-1", newer: "9-9" }) });
    expect(await screen.findByText("Halaman 1, 2 catatan")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Lebih lama" }));
    expect(await screen.findByText("Halaman 2, 2 catatan")).toBeTruthy();
    await waitFor(() => expect(requested().at(-1)).toBe("/api/v1/admin/audit-logs?before=1-1"));
    await user.click(screen.getByRole("button", { name: "Lebih baru" }));
    expect(await screen.findByText("Halaman 1, 2 catatan")).toBeTruthy();
    await waitFor(() => expect(requested().at(-1)).toBe("/api/v1/admin/audit-logs?after=9-9"));
  });

  it("mengganti baris per halaman kembali ke catatan terbaru", async () => {
    open({ [LOGS]: () => page([entry]) }, "/app/riwayat-aktivitas?before=1-1&page=3");
    await userEvent.selectOptions(await screen.findByLabelText("Baris per halaman"), "50");
    await waitFor(() => expect(requested().at(-1)).toBe("/api/v1/admin/audit-logs?pageSize=50"));
    expect(screen.getByText("Halaman 1, 1 catatan")).toBeTruthy();
  });

  it("tidak menebak nomor bila alamatnya hanya menunjuk posisi", async () => {
    open({ [LOGS]: () => page([entry]) }, "/app/riwayat-aktivitas?before=1-1");
    expect(await screen.findByText("1 catatan")).toBeTruthy();
  });

  it("menampilkan galat dan bisa mencoba lagi", async () => {
    let fail = true;
    const user = userEvent.setup();
    open({
      [LOGS]: () => (fail ? denied(500, "INTERNAL", "Terjadi gangguan.") : page([entry])),
    });
    const retry = await screen.findByRole("button", { name: /Coba lagi/ });
    fail = false;
    await user.click(retry);
    expect(await screen.findByText("Citra Contoh")).toBeTruthy();
  });

  it("tidak tampil di menu dan tidak bisa dibuka tanpa izin", async () => {
    openApp("/app/riwayat-aktivitas", { ...signedIn("users.manage") });
    expect(await screen.findByText("Tidak punya akses")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Riwayat Aktivitas" })).toBeNull();
    expect(requested()).toEqual([]);
  });

  it("tampil di menu untuk pemegang izin", async () => {
    open({ [LOGS]: () => page([]) }, "/app");
    expect(
      (await screen.findAllByRole("link", { name: "Riwayat Aktivitas" })).length,
    ).toBeGreaterThan(0);
  });
});
