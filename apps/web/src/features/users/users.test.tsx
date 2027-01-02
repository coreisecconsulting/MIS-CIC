import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { screen, waitFor, within } from "@testing-library/react";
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

  const save = async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Ubah Budi" }));
    await screen.findByLabelText("Marketing");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
  };

  it("menyebut pengguna yang membuka layar pada setiap penulisan", async () => {
    open(() => Response.json({ data: user }));
    await save();
    await screen.findByText("Perubahan disimpan.");
    const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(new Headers(call?.[1]?.headers).get(EXPECTED_ACTOR_HEADER)).toBe("u1");
  });

  it("akun berganti: formulir dibuang, alasannya disampaikan, dan tidak dikirim ulang", async () => {
    open(() => denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti."));
    await save();
    expect(await screen.findByText(/Akun yang masuk berubah/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "PATCH")).toHaveLength(
      1,
    );
  });

  it("konflik biasa mempertahankan formulir dan isiannya", async () => {
    open(() => denied(409, "CONFLICT", "Data bentrok."));
    await save();
    expect((await screen.findByRole("alert")).textContent).toContain("Data bentrok.");
    expect((screen.getByLabelText("Nama lengkap") as HTMLInputElement).value).toBe("Budi");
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
        "GET /api/v1/admin/roles": () => Response.json({ data: [qa] }),
      });

    it("mengganti baris per halaman, kembali ke halaman pertama, dengan satu permintaan", async () => {
      const router = list("/app/pengguna?page=2");
      await userEvent.selectOptions(await screen.findByLabelText("Baris per halaman"), "10");
      expect(router.state.location.search).toBe("?pageSize=10");
      await screen.findByText("40 data, halaman 1 dari 4");
      expect(calls().filter((url) => url.includes("pageSize=10"))).toEqual([
        "/api/v1/admin/users?page=1&pageSize=10&q=&status=all&role=",
      ]);
    });

    it("pencarian menunggu ketikan selesai, kembali ke halaman pertama, dan ukuran tetap", async () => {
      const router = list("/app/pengguna?page=2&pageSize=10");
      await userEvent.type(await screen.findByLabelText("Cari nama atau email"), "bud");
      await waitFor(() => expect(router.state.location.search).toBe("?pageSize=10&q=bud"));
      await screen.findByText("40 data, halaman 1 dari 4");
      expect(calls().filter((url) => url.includes("q=b"))).toEqual([
        "/api/v1/admin/users?page=1&pageSize=10&q=bud&status=all&role=",
      ]);
    });

    it("saringan peran dikirim ke server dan kembali ke halaman pertama", async () => {
      const router = list("/app/pengguna?page=2&status=active");
      await screen.findByRole("option", { name: "QA" });
      await userEvent.selectOptions(screen.getByLabelText("Peran"), "role-qa");
      expect(router.state.location.search).toBe("?status=active&role=role-qa");
      await waitFor(() =>
        expect(calls().at(-1)).toBe(
          "/api/v1/admin/users?page=1&pageSize=25&q=&status=active&role=role-qa",
        ),
      );
    });

    it("ukuran halaman yang tidak dikenal di URL memakai 25", async () => {
      list("/app/pengguna?pageSize=7");
      await screen.findByText("40 data, halaman 1 dari 2");
      expect(calls()).toEqual(["/api/v1/admin/users?page=1&pageSize=25&q=&status=all&role="]);
    });
  });

  describe("rincian", () => {
    const detail = { ...user, createdAt: "2026-12-31T18:30:00.000Z", isGoogleLinked: false };
    const openDetail = (reply: () => Response, ...permissions: string[]) =>
      openApp("/app/pengguna/u2?status=active", {
        ...signedIn("users.manage", ...permissions),
        "GET /api/v1/admin/users": () =>
          Response.json({ data: [user], meta: { page: 1, pageSize: 25, total: 1 } }),
        "GET /api/v1/admin/roles": () => Response.json({ data: [qa] }),
        "GET /api/v1/admin/users/u2": reply,
      });
    const panel = async () =>
      within(await screen.findByRole("dialog", { name: "Rincian pengguna" }));

    it("menampilkan akun, peran, dan waktunya, lalu menutup tanpa membuang saringan", async () => {
      const router = openDetail(() => Response.json({ data: detail }), "audit-logs.read");
      const dialog = await panel();
      expect(await dialog.findByText(/Belum tertaut/)).toBeTruthy();
      expect(dialog.getByText("QA")).toBeTruthy();
      // 18.30 UTC sudah berganti hari di WIB.
      expect(dialog.getByText(/1 Jan 2027/)).toBeTruthy();
      expect(dialog.getByRole("link", { name: "Lihat aktivitasnya" }).getAttribute("href")).toBe(
        "/app/riwayat-aktivitas?actor=u2",
      );
      await userEvent.click(dialog.getByRole("button", { name: "Tutup" }));
      expect(router.state.location.pathname + router.state.location.search).toBe(
        "/app/pengguna?status=active",
      );
    });

    it("membuka formulir ubah, dan menyembunyikan aktivitas dari yang tidak berhak", async () => {
      openDetail(() => Response.json({ data: detail }));
      const dialog = await panel();
      await userEvent.click(await dialog.findByRole("button", { name: "Ubah pengguna" }));
      expect(((await screen.findByLabelText("Nama lengkap")) as HTMLInputElement).value).toBe(
        "Budi",
      );
      expect(dialog.queryByRole("link", { name: "Lihat aktivitasnya" })).toBeNull();
    });

    it("pengguna yang tidak ada dijelaskan", async () => {
      openDetail(() => denied(404, "NOT_FOUND", "Pengguna ini tidak ditemukan."));
      expect((await (await panel()).findByRole("alert")).textContent).toContain("tidak ditemukan");
    });
  });
});
