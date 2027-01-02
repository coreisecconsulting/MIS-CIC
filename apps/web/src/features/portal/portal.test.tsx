import { sessionPageSchema } from "@cic/contracts";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../test/render-app";

const member = meData("m1", "Member Contoh", ["portal.profile:own"], ["Member"], "member");
const internal = meData("i1", "Alya", []);

describe("portal Member", () => {
  it("menunjukkan Profil sebagai halaman aktif dan menampilkan dampak penarikan persetujuan", async () => {
    openApp("/portal/profil", {
      "GET /api/v1/me": () => Response.json({ data: member }),
      "GET /api/v1/portal/profile": () => denied(503, "INTERNAL_ERROR", "Profil belum tersedia"),
    });
    const profile = await screen.findByRole("link", { name: "Profil" });
    expect(profile.getAttribute("aria-current")).toBe("page");
    await userEvent.click(await screen.findByText("Persetujuan dan data pribadi"));
    expect(screen.getByText(/akun dinonaktifkan dan Anda keluar/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kelola perangkat masuk" }).getAttribute("href")).toBe(
      "/portal/perangkat",
    );
  });

  it("menunya ringkas, dan Profil tetap ditandai di Perangkat masuk", async () => {
    openApp("/portal/perangkat", {
      "GET /api/v1/me": () =>
        Response.json({
          data: meData("m1", "Member", ["portal.profile:own", "portal.requests:own"], [], "member"),
        }),
      "GET /api/v1/me/sessions": () =>
        Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
    });
    await screen.findByRole("heading", { name: "Perangkat masuk" });
    const links = within(screen.getByRole("navigation", { name: "Menu Member" })).getAllByRole(
      "link",
    );
    expect(links.map((link) => link.textContent)).toEqual(["Beranda", "Pengajuan", "Profil"]);
    expect(links[2]?.className).toContain("border-accent");
    expect(links[0]?.className).not.toContain("border-accent");
  });

  it("pintu Member mengarah ke OAuth Member", async () => {
    openApp("/portal/masuk", {
      "GET /auth/options": () => Response.json({ data: { google: true, localUsers: [] } }),
    });
    expect(
      (await screen.findByRole("link", { name: "Masuk dengan Google" })).getAttribute("href"),
    ).toBe("/auth/google/start?door=member");
    expect(screen.getByRole("link", { name: "Tim & Konsultan" }).getAttribute("href")).toBe(
      "/app/masuk",
    );
  });

  it("member diarahkan dari dashboard internal ke portal", async () => {
    openApp("/app", { "GET /api/v1/me": () => Response.json({ data: member }) });
    await screen.findByRole("heading", { name: "Selamat datang, Member Contoh" });
    expect(screen.queryByRole("navigation", { name: "Menu utama" })).toBeNull();
  });

  it("menyimpan dan mengosongkan profil usaha dengan email Google terkunci", async () => {
    const user = userEvent.setup();
    const businessName = "Usaha Contoh";
    const businessAddress = "Jalan Contoh";
    let record = {
      id: "m1",
      name: "Member Contoh",
      email: "member@example.test",
      complete: false,
      phoneE164: null as string | null,
      provinceCode: null as string | null,
      cityCode: null as string | null,
      districtName: null,
      businessName: null as string | null,
      businessAddress: null as string | null,
      version: 1,
    };
    const router = openApp("/portal/profil", {
      "GET /api/v1/me": () => Response.json({ data: member }),
      "GET /api/v1/portal/profile": () => Response.json({ data: record }),
      "GET /api/v1/regions/provinces": () =>
        Response.json({ data: [{ code: "32", name: "Jawa Barat" }] }),
      "GET /api/v1/regions/cities": () =>
        Response.json({ data: [{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }] }),
      "PATCH /api/v1/portal/profile": () => {
        record = {
          ...record,
          phoneE164: "+6281200000001",
          provinceCode: "32",
          cityCode: "3201",
          complete: true,
          businessName,
          businessAddress: record.version === 1 ? businessAddress : null,
          version: record.version + 1,
        };
        return Response.json({ data: record });
      },
    });
    expect((await screen.findByLabelText("Email Google")).hasAttribute("readonly")).toBe(true);
    await user.type(screen.getByLabelText(/nama usaha/i), businessName);
    await user.type(screen.getByLabelText(/alamat usaha/i), businessAddress);
    await user.type(screen.getByLabelText("WhatsApp"), "+6281200000001");
    await screen.findByRole("option", { name: "Jawa Barat" });
    await user.selectOptions(screen.getByLabelText("Provinsi"), "32");
    await screen.findByRole("option", { name: "Kabupaten Bogor" });
    await user.selectOptions(screen.getByLabelText("Kota atau kabupaten"), "3201");
    await user.click(screen.getByRole("button", { name: "Simpan profil" }));
    // Kembali ke Beranda, yang langsung memakai profil terbaru.
    await screen.findByRole("heading", { name: "Selamat datang, Member Contoh" });
    expect(router.state.location.pathname).toBe("/portal");
    expect(screen.getByText("Profil berhasil disimpan.")).toBeTruthy();
    expect(await screen.findByText("Lengkap")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Lengkapi profil" })).toBeNull();
    const patch = vi.mocked(fetch).mock.calls.find(([, options]) => options?.method === "PATCH");
    expect(new Headers(patch?.[1]?.headers).get("X-Expected-Actor")).toBe("m1");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
      name: "Member Contoh",
      phoneE164: "+6281200000001",
      provinceCode: "32",
      cityCode: "3201",
      districtName: null,
      businessName,
      businessAddress,
      version: 1,
    });
    await user.click(screen.getByRole("link", { name: "Ubah profil" }));
    expect((await screen.findByLabelText<HTMLInputElement>(/nama usaha/i)).value).toBe(
      businessName,
    );
    await user.clear(screen.getByLabelText(/alamat usaha/i));
    await user.click(screen.getByRole("button", { name: "Simpan profil" }));
    await waitFor(() => {
      const patches = vi
        .mocked(fetch)
        .mock.calls.filter(([, options]) => options?.method === "PATCH");
      expect(JSON.parse(String(patches[1]?.[1]?.body))).toMatchObject({
        businessAddress: null,
        version: 2,
      });
      expect(JSON.parse(String(patches[1]?.[1]?.body))).not.toHaveProperty("businessName");
    });
  });

  it("tetap di formulir bila gagal; kembali ke Beranda dengan toast hanya setelah berhasil", async () => {
    const user = userEvent.setup();
    const profile = {
      id: "m1",
      name: "Member Contoh",
      email: "member@example.test",
      complete: true,
      phoneE164: "+6281200000001",
      provinceCode: "32",
      cityCode: "3201",
      districtName: null,
      businessName: null,
      businessAddress: null,
      version: 1,
    };
    const save = vi
      .fn(() => Response.json({ data: profile }))
      .mockImplementationOnce(() => denied(503, "INTERNAL", "Simpan gagal."));
    const router = openApp("/portal/profil", {
      "GET /api/v1/me": () => Response.json({ data: member }),
      "GET /api/v1/portal/profile": () => Response.json({ data: profile }),
      "GET /api/v1/regions/provinces": () =>
        Response.json({ data: [{ code: "32", name: "Jawa Barat" }] }),
      "GET /api/v1/regions/cities": () =>
        Response.json({ data: [{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }] }),
      "PATCH /api/v1/portal/profile": save,
    });
    await screen.findByText("Profil dasar lengkap.");
    await user.click(screen.getByRole("button", { name: "Simpan profil" }));
    await screen.findByText("Simpan gagal.");
    expect(screen.queryByText("Profil berhasil disimpan.")).toBeNull();
    expect(router.state.location.pathname).toBe("/portal/profil");
    await user.click(screen.getByRole("button", { name: "Simpan profil" }));
    expect(await screen.findByText("Profil berhasil disimpan.")).toBeTruthy();
    await waitFor(() => expect(router.state.location.pathname).toBe("/portal"));
  });

  it("pergantian sesi Member ke internal membuang respons Perangkat yang terlambat", async () => {
    const client = createQueryClient();
    const pending = Promise.withResolvers<Response>();
    openApp(
      "/portal/perangkat",
      {
        "GET /api/v1/me": () => Response.json({ data: member }),
        "GET /api/v1/me/sessions": () => pending.promise,
      },
      client,
    );
    await screen.findByRole("heading", { name: "Perangkat masuk" });
    await waitFor(() => {
      const request = vi
        .mocked(fetch)
        .mock.calls.find(([url]) => String(url).includes("/me/sessions"));
      expect(new Headers(request?.[1]?.headers).get("X-Expected-Actor")).toBe("m1");
    });
    await act(async () => client.setQueryData(["me"], { data: internal }));
    await screen.findByRole("heading", { name: "Selamat datang, Alya" });
    await act(async () =>
      pending.resolve(
        Response.json(
          sessionPageSchema.parse({
            data: [
              {
                id: `1.${"A".repeat(43)}`,
                current: true,
                browser: "Perangkat Member Lama",
                os: null,
                createdAt: 1000,
                lastSeenAt: 1000,
              },
            ],
            meta: { page: 1, pageSize: 25, total: 1 },
          }),
        ),
      ),
    );
    expect(screen.queryByRole("heading", { name: "Perangkat masuk" })).toBeNull();
    expect(screen.queryByText("Perangkat Member Lama")).toBeNull();
    expect(JSON.stringify(client.getQueriesData({}))).not.toContain("Perangkat Member Lama");
  });
});
