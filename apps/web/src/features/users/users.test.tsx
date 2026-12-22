import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, signedIn } from "../../../test/render-app";

const qa = { id: "role-qa", name: "QA" };
const user = {
  id: "u2",
  name: "Budi",
  email: "budi@contoh.test",
  status: "active",
  roles: [qa],
  lastLoginAt: null,
  version: 4,
};
const open = (patch: () => Response) =>
  openApp("/app/pengguna", {
    ...signedIn("users.manage"),
    "GET /api/v1/admin/users": () =>
      Response.json({ data: [user], meta: { page: 1, pageSize: 25, total: 1 } }),
    "GET /api/v1/admin/roles": () =>
      Response.json({ data: [qa, { id: "role-marketing", name: "Marketing" }] }),
    "PATCH /api/v1/admin/users/u2": patch,
  });

describe("Pengguna", () => {
  it("mengubah peran beserta versinya, tanpa mengirim email", async () => {
    open(() => Response.json({ data: user }));
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Budi" }));
    await userEvent.click(await screen.findByLabelText("Marketing"));
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({
      name: "Budi",
      roleIds: ["role-qa", "role-marketing"],
      status: "active",
      version: 4,
    });
  });

  it("menampilkan penolakan dari aturan bisnis di dalam form", async () => {
    open(() => denied(422, "BUSINESS_RULE", "Tidak bisa mengubah akun sendiri."));
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Budi" }));
    await screen.findByLabelText("Marketing");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toContain("akun sendiri");
  });

  describe("daftar", () => {
    const calls = () =>
      vi
        .mocked(fetch)
        .mock.calls.map(([url]) => String(url))
        .filter((url) => url.startsWith("/api/v1/admin/users?"));
    /** Menjawab sesuai halaman dan ukuran yang diminta, dari total 40 pengguna. */
    const list = (path: string) =>
      openApp(path, {
        ...signedIn("users.manage"),
        "GET /api/v1/admin/users": () => {
          const url = new URL(calls().at(-1) ?? "", "http://x");
          const page = Number(url.searchParams.get("page"));
          const pageSize = Number(url.searchParams.get("pageSize"));
          return Response.json({ data: [user], meta: { page, pageSize, total: 40 } });
        },
      });

    it("mengganti baris per halaman, kembali ke halaman pertama, dengan satu permintaan", async () => {
      const router = list("/app/pengguna?page=2");
      await userEvent.selectOptions(await screen.findByLabelText("Baris per halaman"), "10");
      expect(router.state.location.search).toBe("?pageSize=10");
      await screen.findByText("40 data, halaman 1 dari 4");
      expect(calls().filter((url) => url.includes("pageSize=10"))).toEqual([
        "/api/v1/admin/users?page=1&pageSize=10&q=&status=all",
      ]);
    });

    it("pencarian menunggu ketikan selesai, kembali ke halaman pertama, dan ukuran tetap", async () => {
      const router = list("/app/pengguna?page=2&pageSize=10");
      await userEvent.type(await screen.findByLabelText("Cari nama atau email"), "bud");
      await waitFor(() => expect(router.state.location.search).toBe("?pageSize=10&q=bud"));
      await screen.findByText("40 data, halaman 1 dari 4");
      expect(calls().filter((url) => url.includes("q=b"))).toEqual([
        "/api/v1/admin/users?page=1&pageSize=10&q=bud&status=all",
      ]);
    });

    it("ukuran halaman yang tidak dikenal di URL memakai 25", async () => {
      list("/app/pengguna?pageSize=7");
      await screen.findByText("40 data, halaman 1 dari 2");
      expect(calls()).toEqual(["/api/v1/admin/users?page=1&pageSize=25&q=&status=all"]);
    });
  });
});
