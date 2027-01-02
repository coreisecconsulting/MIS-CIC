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

  it("Keahlian dan Lulusan ditemukan dengan sebutan sehari-hari, lalu dikelola di kelompoknya", async () => {
    open({ "POST /api/v1/admin/options": () => Response.json({ data: option }, { status: 201 }) });
    const sets = await screen.findByLabelText("Kelompok");
    expect(within(sets).getByRole("option", { name: "Expertise (keahlian)" })).toBeTruthy();
    await userEvent.selectOptions(sets, "Asal kelas (lulusan)");
    await userEvent.click(await screen.findByRole("button", { name: "Tambah pilihan" }));
    await userEvent.type(screen.getByLabelText("Nama"), "Kelas Contoh");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Pilihan ditambahkan.")).toBeTruthy();
    expect(sentBody("POST")).toEqual({ set: "class_origin", label: "Kelas Contoh" });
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

  it("filter baru tetap memakai ukuran halaman dan kembali ke halaman pertama", async () => {
    const router = open({}, "/app/kategori?page=2&pageSize=10");
    await userEvent.selectOptions(await screen.findByLabelText("Status"), "active");
    expect(router.state.location.search).toBe("?pageSize=10&status=active");
  });

  it("pindah ke halaman sebelumnya bila baris terakhir di halaman terakhir dinonaktifkan", async () => {
    let deactivated = false;
    const lists = () =>
      vi
        .mocked(fetch)
        .mock.calls.map(([url]) => String(url))
        .filter((url) => url.startsWith("/api/v1/admin/options?"));
    const router = open(
      {
        [LIST]: () => {
          const page = Number(new URL(lists().at(-1) ?? "", "http://x").searchParams.get("page"));
          const rows = deactivated && page === 3 ? [] : [option];
          const total = deactivated ? 50 : 51;
          return Response.json({ data: rows, meta: { page, pageSize: 25, total } });
        },
        "PATCH /api/v1/admin/options/o1": () => {
          deactivated = true;
          return Response.json({ data: { ...option, isActive: false, version: 2 } });
        },
      },
      "/app/kategori?page=3&status=active",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Nonaktifkan SDM" }));
    const dialog = screen.getByRole("dialog", { name: "Nonaktifkan SDM?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Nonaktifkan" }));
    await waitFor(() => expect(router.state.location.search).toBe("?page=2&status=active"));
    // Mengganti entri riwayat, bukan menambah, supaya tombol Kembali tidak memicu koreksi lagi.
    expect(router.state.historyAction).toBe("REPLACE");
    await screen.findByText("50 data, halaman 2 dari 2");
    expect(lists().filter((url) => url.includes("page=2&"))).toHaveLength(1);
  });

  it("petunjuk kelompok mengikuti kelompok yang dipilih, tanpa mengubah isi kiriman", async () => {
    open(
      { "POST /api/v1/admin/options": () => Response.json({ data: option }, { status: 201 }) },
      "/app/kategori?set=batch",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Tambah pilihan" }));
    expect(screen.getByText("Kelompok: Angkatan.")).toBeTruthy();
    await userEvent.type(screen.getByLabelText("Nama"), "Angkatan 9");
    await userEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(await screen.findByText("Pilihan ditambahkan.")).toBeTruthy();
    expect(sentBody("POST")).toEqual({ set: "batch", label: "Angkatan 9" });
  });
});

describe("urutan pilihan", () => {
  const second = { ...option, id: "o2", label: "Legal", code: "legal", version: 3 };
  const path = "POST /api/v1/admin/options/o1/move";
  it("mengirim kedua versi dan memuat ulang urutan dari server", async () => {
    let moved = false;
    open({
      [LIST]: () =>
        Response.json({
          data: moved ? [second, option] : [option, second],
          meta: { page: 1, pageSize: 25, total: 2 },
        }),
      [path]: () => {
        moved = true;
        return Response.json({ data: { ...option, version: 2 } });
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Turunkan SDM" }));
    expect(await screen.findByText("Urutan pilihan disimpan.")).toBeTruthy();
    expect(sentBody("POST")).toEqual({
      direction: "down",
      version: 1,
      neighbor: { id: "o2", version: 3 },
    });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Turunkan SDM" }).disabled).toBe(
      true,
    );
  });
  it.each(["?q=sdm", "?status=active"])(
    "mengunci urutan saat daftar disaring %s",
    async (search) => {
      open({}, `/app/kategori${search}`);
      expect(
        (await screen.findByRole<HTMLButtonElement>("button", { name: "Turunkan SDM" })).disabled,
      ).toBe(true);
      expect(screen.getByText(/Kosongkan pencarian/)).toBeTruthy();
    },
  );
  it("menampilkan konflik dan mengambil versi terbaru di batas halaman", async () => {
    let stale = false;
    open(
      {
        [LIST]: () =>
          Response.json({
            data: [{ ...option, label: stale ? "Baru" : "SDM" }],
            meta: { page: 2, pageSize: 10, total: 11 },
          }),
        [path]: () => {
          stale = true;
          return denied(409, "STALE_VERSION", "Urutan sudah berubah.");
        },
      },
      "/app/kategori?page=2&pageSize=10",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Naikkan SDM" }));
    expect(await screen.findByText("Urutan sudah berubah.")).toBeTruthy();
    expect(await screen.findByText("Baru")).toBeTruthy();
    expect(sentBody("POST")).toEqual({ direction: "up", version: 1 });
  });
});
