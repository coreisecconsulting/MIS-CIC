import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const option = {
  set: "expertise",
  code: "sdm",
  label: "SDM",
  isActive: true,
  id: "o1",
  version: 1,
};
const LIST = "GET /api/v1/admin/options";

const open = (replies: Replies = {}, path = "/app/kategori") =>
  openApp(path, {
    ...signedIn("master-data.manage"),
    [LIST]: () => Response.json({ data: [option], meta: { page: 1, pageSize: 25, total: 60 } }),
    ...replies,
  });

const sentBody = (method: string) => {
  const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === method);
  return JSON.parse(String(call?.[1]?.body));
};

describe("Kategori & Pilihan", () => {
  it("menyimpan filter dan halaman di URL", async () => {
    const router = open();
    await userEvent.click(await screen.findByRole("button", { name: "Berikutnya" }));
    expect(router.state.location.search).toBe("?page=2");
    await userEvent.selectOptions(screen.getByLabelText("Status"), "active");
    expect(router.state.location.search).toBe("?status=active");
  });

  it("menambah pilihan dan memberi tahu hasilnya", async () => {
    open({ "POST /api/v1/admin/options": () => Response.json({ data: option }, { status: 201 }) });
    await userEvent.click(await screen.findByRole("button", { name: "Tambah pilihan" }));
    await userEvent.type(screen.getByLabelText("Nama"), "Legal");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Pilihan ditambahkan.")).toBeTruthy();
    expect(sentBody("POST")).toEqual({ set: "expertise", label: "Legal" });
  });

  it("menandai isian yang salah, dari browser maupun dari server", async () => {
    open({
      "POST /api/v1/admin/options": () =>
        denied(400, "VALIDATION_FAILED", "Periksa", { label: "Nama ini sudah ada." }),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Tambah pilihan" }));
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Isi minimal 2 huruf.")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Nama"), "SDM");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Nama ini sudah ada.")).toBeTruthy();
  });

  it("meminta konfirmasi sebelum menonaktifkan", async () => {
    open({ "PATCH /api/v1/admin/options/o1": () => Response.json({ data: option }) });
    await userEvent.click(await screen.findByRole("button", { name: "Nonaktifkan SDM" }));
    const dialog = screen.getByRole("dialog", { name: "Nonaktifkan SDM?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Nonaktifkan" }));
    await waitFor(() => expect(sentBody("PATCH")).toEqual({ isActive: false, version: 1 }));
  });
});
