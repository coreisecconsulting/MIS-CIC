import { PUBLIC_CONSULTANT_PAGE_SIZE, type PublicConsultantsResponse } from "@cic/contracts";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import svg from "./assets/indonesia-provinces.svg?raw";
import { consultantMap } from "./consultant-map";
import { loadPublicDirectory } from "./directory-api";
import { LandingPage } from "./LandingPage";

const body: PublicConsultantsResponse = {
  data: {
    profiles: [
      {
        publicId: "00000000000000000000000000000001",
        displayName: "Profil Contoh Barat",
        province: { code: "32", name: "Jabar" },
        city: "Bandung",
        expertise: ["SDM"],
        industries: ["Kuliner"],
      },
      {
        publicId: "00000000000000000000000000000002",
        displayName: "Profil Contoh Timur",
        province: { code: "35", name: "Jawa Timur" },
        expertise: ["Strategi Bisnis"],
        industries: [],
      },
    ],
    nextPage: null,
  },
};

function mockDirectory(respond: (path: string) => Response | Promise<Response>) {
  const transport = vi.fn<typeof fetch>(async (input) => {
    if (String(input).startsWith("/api/v1/public/landing/consultants"))
      return respond(String(input));
    if (String(input).endsWith("/landing/services")) return Response.json({ data: [] });
    if (String(input).includes("indonesia-provinces")) return new Response(svg);
    throw new Error("Unexpected request");
  });
  vi.stubGlobal("fetch", transport);
  return transport;
}

const directoryCalls = (transport: ReturnType<typeof mockDirectory>) =>
  transport.mock.calls.filter(([path]) => String(path).includes("/landing/consultants"));

const source = { load: loadPublicDirectory, map: consultantMap };
const renderDirectory = () => render(<LandingPage directorySource={source} />);

describe("integrasi direktori landing", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("menjaga landing saat memuat dan memakai respons yang sama untuk peta, ranking, filter, dan kartu", async () => {
    const pending = Promise.withResolvers<Response>();
    const transport = mockDirectory(() => pending.promise);
    const user = userEvent.setup();
    renderDirectory();

    await screen.findByText("Memuat direktori konsultan…");
    expect(screen.getAllByRole("link", { name: "Kontak" }).length).toBeGreaterThan(0);
    // Teksnya digambar lebih dulu; permintaannya baru dikirim oleh efek sesudahnya.
    await vi.waitFor(() =>
      expect(transport).toHaveBeenCalledWith("/api/v1/public/landing/consultants", {
        method: "GET",
        credentials: "omit",
        headers: { Accept: "application/json" },
        signal: expect.any(AbortSignal),
      }),
    );

    await act(async () => pending.resolve(Response.json(body)));
    const directory = screen.getByRole("region", {
      name: "Jaringan Konsultan di Seluruh Indonesia",
    });
    const map = await within(directory).findByRole("group", { name: /Peta interaktif/ });
    const west = within(map).getByRole("button", { name: "Jawa Barat: 1 konsultan" });
    expect(
      within(directory).getByRole("button", { name: "Jabar: 1 konsultan dalam ranking" }),
    ).toBeTruthy();

    expect(within(directory).getByText("Bidang Industri").parentElement?.textContent).toBe(
      "Bidang IndustriKuliner",
    );
    const filter = within(within(directory).getByRole("group", { name: "Spesialisasi" }));
    expect(filter.getAllByRole("button").map(({ textContent }) => textContent)).toEqual([
      "Semua",
      "SDM",
      "Strategi Bisnis",
    ]);

    await user.click(west);
    expect(within(directory).getByText("Profil Contoh Barat")).toBeTruthy();
    expect(within(directory).queryByText("Profil Contoh Timur")).toBeNull();
    await user.click(within(directory).getByRole("button", { name: "Reset filter" }));
    await user.click(within(directory).getByRole("button", { name: "Strategi Bisnis" }));
    expect(
      within(directory).queryByRole("button", { name: "Jabar: 1 konsultan dalam ranking" }),
    ).toBeNull();
    expect(within(map).getByRole("button", { name: "Jawa Timur: 1 konsultan" })).toBeTruthy();
    expect(within(directory).queryByText("Profil Contoh Barat")).toBeNull();
    expect(within(directory).getByText("Profil Contoh Timur")).toBeTruthy();
    expect(directoryCalls(transport)).toHaveLength(1);
  });

  it("membaca semua halaman, lalu peta, ranking, saringan, dan kartu menghitung orang yang sama", async () => {
    const person = (index: number) => ({
      publicId: String(index).padStart(32, "0"),
      displayName: `Contoh ${String(index).padStart(3, "0")}`,
      province:
        index % 3 === 0 ? { code: "35", name: "Jawa Timur" } : { code: "32", name: "Jawa Barat" },
      city: "Kota Contoh",
      expertise: [index % 2 === 0 ? "SDM" : "Pemasaran"],
      industries: [],
    });
    const people = Array.from({ length: PUBLIC_CONSULTANT_PAGE_SIZE + 40 }, (_, i) =>
      person(i + 1),
    );
    const transport = mockDirectory((path) =>
      Response.json({
        data: path.endsWith("?page=2")
          ? { profiles: people.slice(PUBLIC_CONSULTANT_PAGE_SIZE), nextPage: null }
          : { profiles: people.slice(0, PUBLIC_CONSULTANT_PAGE_SIZE), nextPage: 2 },
      }),
    );
    renderDirectory();
    const directory = within(
      await screen.findByRole("region", { name: "Jaringan Konsultan di Seluruh Indonesia" }),
    );
    expect(await directory.findByText("Menampilkan 8 dari 240 profil.")).toBeTruthy();
    const map = within(await directory.findByRole("group", { name: /Peta interaktif/ }));
    expect(map.getByRole("button", { name: "Jawa Barat: 160 konsultan" })).toBeTruthy();
    expect(map.getByRole("button", { name: "Jawa Timur: 80 konsultan" })).toBeTruthy();
    expect(directory.getByRole("button", { name: /^Jawa Barat: 160 .* ranking/ })).toBeTruthy();

    fireEvent.click(directory.getByRole("button", { name: "SDM" }));
    fireEvent.click(directory.getByRole("button", { name: /^Jawa Timur: 40 .* ranking/ }));
    const cards = () =>
      within(directory.getByRole("list", { name: "Profil konsultan" })).getAllByRole("listitem");
    expect(directory.getByText("Menampilkan 8 dari 40 profil.")).toBeTruthy();
    expect(cards()).toHaveLength(8);
    const more = { name: "Tampilkan lebih banyak" };
    fireEvent.click(directory.getByRole("button", more));
    fireEvent.click(directory.getByRole("button", more));
    expect(cards()).toHaveLength(40);
    expect(directory.getByText("40 profil ditemukan.")).toBeTruthy();
    expect(directory.queryByRole("button", more)).toBeNull();
    fireEvent.click(directory.getByRole("button", { name: "Pemasaran" }));
    expect(cards()).toHaveLength(8);
    expect(directoryCalls(transport)).toHaveLength(2);
  });

  it("halaman kedua yang gagal tidak menampilkan jumlah yang belum lengkap", async () => {
    mockDirectory((path) =>
      path.endsWith("?page=2")
        ? new Response(null, { status: 503 })
        : Response.json({ data: { ...body.data, nextPage: 2 } }),
    );
    renderDirectory();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText("Profil Contoh Barat")).toBeNull();
  });

  it("membedakan respons kosong dari kegagalan", async () => {
    mockDirectory(() => Response.json({ data: { profiles: [], nextPage: null } }));
    renderDirectory();
    expect(await screen.findByText(/^Belum ada profil konsultan yang tersedia\./)).toBeTruthy();
    // Petanya tetap ada, tanpa angka, tombol provinsi, saringan, atau ranking.
    expect(await screen.findByRole("img", { name: "Peta provinsi Indonesia" })).toBeTruthy();
    const directory = within(
      screen.getByRole("region", { name: "Jaringan Konsultan di Seluruh Indonesia" }),
    );
    expect(directory.queryByRole("button")).toBeNull();
    expect(directory.queryByRole("combobox")).toBeNull();
    expect(directory.queryByRole("list")).toBeNull();
    expect(directory.queryByText(/\d+ konsultan|Sedikit/)).toBeNull();
    expect(screen.queryByText("Daerah Terbanyak")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    () => new Response("private upstream error", { status: 503 }),
    // Jawaban WAF: halaman HTML 403.
    () =>
      new Response("<!DOCTYPE html>private", {
        status: 403,
        headers: { "content-type": "text/html" },
      }),
    () =>
      Response.json({
        data: {
          profiles: [{ ...body.data.profiles[0], email: "private@example.test" }],
          nextPage: null,
        },
      }),
  ])(
    "menampilkan galat lokal dan mencoba ulang tanpa menyebarkan payload upstream",
    async (failure) => {
      const user = userEvent.setup();
      const respond = vi.fn(() => Response.json(body)).mockImplementationOnce(failure);
      mockDirectory(respond);
      renderDirectory();

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Direktori konsultan belum bisa dimuat.",
      );
      expect(screen.queryByText(/private/)).toBeNull();
      expect(await screen.findByRole("img", { name: "Peta provinsi Indonesia" })).toBeTruthy();
      expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
      expect(screen.getByRole("contentinfo")).toBeTruthy();
      await user.click(screen.getByRole("button", { name: "Coba lagi" }));
      expect(await screen.findByText("Profil Contoh Barat")).toBeTruthy();
      expect(respond).toHaveBeenCalledTimes(2);
    },
  );

  it("membatalkan permintaan saat halaman dilepas", async () => {
    const pending = Promise.withResolvers<Response>();
    const transport = mockDirectory(() => pending.promise);
    const page = renderDirectory();
    await screen.findByText("Memuat direktori konsultan…");
    await vi.waitFor(() => expect(directoryCalls(transport)).toHaveLength(1));
    const signal = directoryCalls(transport)[0]?.[1]?.signal;
    page.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => pending.resolve(Response.json(body)));
  });
});
