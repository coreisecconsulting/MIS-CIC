import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, Bell, House, ListChecks, Users, Wallet } from "lucide-react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, signedIn } from "../../test/render-app";
import { MainNav } from "./MainNav";
import type { NavigationItem } from "./navigation";

const everything = signedIn("users.manage", "master-data.manage");
/** Isi menu akun yang terbuka. Tombol Keluar di menu samping selalu ada, jadi tidak ikut dicari. */
const inMenu = (trigger: HTMLElement) =>
  within(document.getElementById(trigger.getAttribute("aria-controls") ?? "") as HTMLElement);
const isOpen = (trigger: HTMLElement) => trigger.getAttribute("aria-controls") !== null;
/** Tombol Keluar di bagian bawah menu samping. */
const sidebarLogout = () => screen.findByRole("button", { name: "Keluar" });

describe("kerangka aplikasi", () => {
  it("memakai header, menu utama, dan isi utama dengan tautan langsung ke isi", async () => {
    openApp("/app", everything);
    await screen.findByRole("heading", { name: "Selamat datang, Alya" });
    // PageHeader di dalam main juga memakai <header>; di browser itu bukan landmark banner.
    const banner = screen.getAllByRole("banner").find((header) => !header.closest("main"));
    expect(banner?.querySelector("[aria-expanded]")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Menu utama" })).toBeTruthy();
    const main = screen.getByRole("main");
    expect(main.id).toBe("konten");
    expect(screen.getByRole("link", { name: "Langsung ke isi" }).getAttribute("href")).toBe(
      "#konten",
    );
    // Menu samping: logo hiasan dengan nama; header HP: logo saja yang membawa nama merek.
    expect(screen.getAllByText("CORe ISEC").length).toBeGreaterThan(0);
    const mark = within(banner as HTMLElement).getByRole("img", { name: "CORe ISEC Consulting" });
    expect(mark.closest(".desktop\\:hidden")).toBeTruthy();
    const sidebarLogo = screen
      .getAllByRole("presentation")
      .find((image) => image.getAttribute("src") === "/images/logo/logo-mark-128.webp");
    expect(sidebarLogo?.closest(".max-desktop\\:hidden")).toBeTruthy();
  });

  it("menampilkan menu sesuai izin, berurutan, tanpa tombol Lainnya bila empat menu atau kurang", async () => {
    openApp("/app", signedIn("users.manage", "audit-logs.read"));
    const nav = await screen.findByRole("navigation", { name: "Menu utama" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Beranda", "Pengguna", "Riwayat Aktivitas", "Status"]);
    expect(within(nav).queryByRole("button", { name: "Lainnya" })).toBeNull();
  });

  it("hanya menampilkan menu umum untuk peran tanpa izin pengelolaan, dan tetap menolak alamat langsung", async () => {
    openApp("/app/kategori", signedIn());
    expect(await screen.findByRole("heading", { name: "Tidak punya akses" })).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "Menu utama" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Beranda", "Status"]);
  });

  it("menandai menu aktif dengan aria-current dan huruf tebal, bukan warna saja", async () => {
    openApp("/app/pengguna", {
      ...everything,
      "GET /api/v1/admin/users": () =>
        Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
    });
    const link = await screen.findByRole("link", { name: "Pengguna" });
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(link.className).toContain("font-semibold");
    expect(screen.getByRole("link", { name: "Beranda" }).getAttribute("aria-current")).toBeNull();
  });

  it("meminta data pengguna sekali saja untuk header dan menu", async () => {
    openApp("/app", everything);
    await screen.findByRole("heading", { name: "Selamat datang, Alya" });
    const meCalls = vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).includes("/api/v1/me"));
    expect(meCalls).toHaveLength(1);
  });
});

describe("menu akun", () => {
  it("dibuka dengan papan ketik, fokus ke isinya, lalu Esc menutup dan mengembalikan fokus", async () => {
    const user = userEvent.setup();
    openApp("/app", everything);
    const trigger = await screen.findByRole("button", { name: "Menu akun Alya" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    trigger.focus();
    await user.keyboard("{Enter}");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(
      inMenu(trigger).getByRole("link", { name: "Perangkat masuk" }),
    );
    expect(inMenu(trigger).getByRole("button", { name: "Keluar" })).toBeTruthy();

    await user.keyboard("{Escape}");
    expect(isOpen(trigger)).toBe(false);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });

  it("tertutup saat fokus keluar dari menu atau saat mengklik di luar", async () => {
    const user = userEvent.setup();
    openApp("/app", everything);
    const trigger = await screen.findByRole("button", { name: "Menu akun Alya" });

    await user.click(trigger);
    expect(isOpen(trigger)).toBe(true);
    inMenu(trigger).getByRole("button", { name: "Keluar" }).focus();
    await user.tab();
    expect(isOpen(trigger)).toBe(false);

    await user.click(trigger);
    expect(isOpen(trigger)).toBe(true);
    await user.click(screen.getByRole("main"));
    expect(isOpen(trigger)).toBe(false);
  });

  it("menampilkan peran dari server, dan mengikuti saat /me dimuat ulang", async () => {
    const client = createQueryClient();
    let roles = ["Super Admin"];
    openApp(
      "/app",
      {
        "GET /api/v1/me": () => Response.json({ data: meData("u1", "Alya", [], roles) }),
      },
      client,
    );
    const trigger = await screen.findByRole("button", { name: "Menu akun Alya" });
    expect(within(trigger).getByText("Super Admin")).toBeTruthy();
    // Izinnya sama persis; hanya perannya yang berubah.
    roles = ["Konsultan", "QA"];
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    expect(await within(trigger).findByText("Konsultan, QA")).toBeTruthy();
    expect(screen.queryByText("Super Admin")).toBeNull();
  });
});

describe("keluar", () => {
  const logouts = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => String(url).includes("/auth/"))
      .map(([url, init]) => `${init?.method} ${url}`);
  /** Dari menu samping di desktop, atau dari menu akun di HP. */
  const DOORS: [string, () => Promise<HTMLElement>][] = [
    ["menu samping", sidebarLogout],
    [
      "menu akun",
      async () => {
        const trigger = await screen.findByRole("button", { name: "Menu akun Alya" });
        await userEvent.click(trigger);
        return inMenu(trigger).getByRole("button", { name: "Keluar" });
      },
    ],
  ];

  it.each(DOORS)("dari %s: pindah ke halaman masuk tanpa meminta /me lagi", async (_, find) => {
    // Pemalsuan ini dibersihkan oleh vi.unstubAllGlobals di test/setup.ts.
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const client = createQueryClient();
    openApp(
      "/app",
      { ...everything, "POST /auth/logout": () => new Response(null, { status: 204 }) },
      client,
    );
    const button = await find();
    const meCalls = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith("/api/v1/me")).length;
    const before = meCalls();
    await userEvent.click(button);
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/app/masuk"));
    await act(async () => {});
    expect(meCalls()).toBe(before);
    expect(client.getQueryCache().getAll()).toEqual([]);
    // Halamannya belum berganti: tombolnya tidak mengirim lagi.
    await userEvent.click(button);
    expect(logouts()).toEqual(["POST /auth/logout"]);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it.each(DOORS)("dari %s: ditekan berkali-kali hanya mengirim sekali", async (_, find) => {
    let answer: (response: Response) => void = () => {};
    openApp("/app", {
      ...everything,
      "POST /auth/logout": () => new Promise<Response>((resolve) => (answer = resolve)),
    });
    const button = await find();
    // Dalam satu kejadian, sebelum React sempat menonaktifkan tombolnya.
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(logouts()).not.toEqual([]));
    await waitFor(() => {
      const all = screen.getAllByRole("button", { name: "Keluar" });
      expect(all.every((item) => item.hasAttribute("disabled"))).toBe(true);
    });
    expect(logouts()).toEqual(["POST /auth/logout"]);
    // Gagal: bisa dicoba lagi.
    await act(async () => answer(denied(500, "INTERNAL", "x")));
    await waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
  });

  it("tombol di menu samping tidak ikut menu utama, dan tidak tampil di HP", async () => {
    openApp("/app", everything);
    const button = await sidebarLogout();
    expect(button.closest("nav")).toBeNull();
    expect(button.closest(".max-desktop\\:hidden")).toBeTruthy();
  });
});

const icons = [House, Users, ListChecks, Activity, Wallet, Bell];
const many: NavigationItem[] = [
  "Beranda",
  "Klien",
  "Konsultan",
  "Jadwal",
  "Keuangan",
  "Pemberitahuan sangat panjang",
].map((label, index) => ({
  to: index === 0 ? "/app" : `/app/m${index}`,
  label,
  icon: icons[index] ?? House,
}));

function openNav(path: string, items = many) {
  const router = createMemoryRouter([{ path: "*", element: <MainNav items={items} /> }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe("navigasi HP", () => {
  it("menampilkan empat menu pertama di bilah bawah dan menyembunyikan sisanya di sana", () => {
    openNav("/app");
    const items = screen.getAllByRole("listitem");
    expect(items.slice(0, 4).every((item) => !item.className.includes("max-desktop:hidden"))).toBe(
      true,
    );
    expect(items.slice(4, 6).every((item) => item.className.includes("max-desktop:hidden"))).toBe(
      true,
    );
    const more = screen.getByRole("button", { name: "Lainnya" });
    expect(more.closest("li")?.className).toContain("desktop:hidden");
    expect(more.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("membuka menu Lainnya, berpindah halaman, lalu menutupnya", async () => {
    const user = userEvent.setup();
    const router = openNav("/app");
    const more = screen.getByRole("button", { name: "Lainnya" });
    more.focus();
    await user.keyboard("{Enter}");
    const sheet = screen.getByRole("dialog", { name: "Menu lainnya" });
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(
      within(sheet)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Keuangan", "Pemberitahuan sangat panjang"]);
    await user.click(within(sheet).getByRole("link", { name: "Keuangan" }));
    expect(router.state.location.pathname).toBe("/app/m4");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(more);
    expect(more.className).toContain("font-semibold");
  });

  it("menutup menu Lainnya dengan Esc dan mengembalikan fokus ke tombolnya", async () => {
    const user = userEvent.setup();
    openNav("/app");
    const more = screen.getByRole("button", { name: "Lainnya" });
    await user.click(more);
    const sheet = screen.getByRole("dialog", { name: "Menu lainnya" });
    fireEvent(sheet, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(more);
    expect(more.className).not.toContain("font-semibold");
  });

  it("tanpa tombol Lainnya untuk tiga menu, dan satu menu di Lainnya untuk lima menu", async () => {
    const { unmount } = render(
      <RouterProvider
        router={createMemoryRouter([{ path: "*", element: <MainNav items={many.slice(0, 3)} /> }], {
          initialEntries: ["/app"],
        })}
      />,
    );
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Lainnya" })).toBeNull();
    unmount();
    const user = userEvent.setup();
    openNav("/app", many.slice(0, 5));
    await user.click(screen.getByRole("button", { name: "Lainnya" }));
    const sheet = screen.getByRole("dialog", { name: "Menu lainnya" });
    expect(
      within(sheet)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Keuangan"]);
  });

  it("isi Lainnya bisa dipakai dengan papan ketik, dan label panjang tidak memotong menu", async () => {
    const user = userEvent.setup();
    const router = openNav("/app");
    const more = screen.getByRole("button", { name: "Lainnya" });
    more.focus();
    await user.keyboard("{Enter}");
    const sheet = screen.getByRole("dialog", { name: "Menu lainnya" });
    const [first, second] = within(sheet).getAllByRole("link");
    first?.focus();
    await user.tab();
    expect(document.activeElement).toBe(second);
    expect(second?.className).toContain("break-words");
    await user.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/app/m5");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(more);
    // Di bilah bawah, label dipotong dengan elipsis supaya kolom menu tidak melebar.
    const barLabel = within(screen.getByRole("navigation")).getByText("Beranda");
    expect(barLabel.className).toContain("max-desktop:truncate");
  });

  it("menandai menu aktif di dalam Lainnya", async () => {
    const user = userEvent.setup();
    openNav("/app/m5");
    await user.click(screen.getByRole("button", { name: "Lainnya" }));
    const sheet = screen.getByRole("dialog", { name: "Menu lainnya" });
    const current = within(sheet).getByRole("link", { name: "Pemberitahuan sangat panjang" });
    expect(current.getAttribute("aria-current")).toBe("page");
  });

  it("memberi tahu pembaca layar bila halaman aktif ada di dalam Lainnya, tanpa aria-current di tombolnya", () => {
    const { unmount } = render(
      <RouterProvider
        router={createMemoryRouter([{ path: "*", element: <MainNav items={many} /> }], {
          initialEntries: ["/app/m5"],
        })}
      />,
    );
    const more = screen.getByRole("button", {
      name: "Lainnya",
      description: "Halaman saat ini: Pemberitahuan sangat panjang",
    });
    expect(more.getAttribute("aria-current")).toBeNull();
    unmount();
    // Halaman aktif ada di bilah bawah: tombol Lainnya tanpa keterangan.
    openNav("/app/m1");
    const plain = screen.getByRole("button", { name: "Lainnya" });
    expect(plain.getAttribute("aria-describedby")).toBeNull();
    expect(screen.queryByText(/Halaman saat ini/)).toBeNull();
  });

  it("label panjang di bilah bawah tetap terbaca utuh walau dipotong dengan elipsis", () => {
    openNav("/app", [
      ...many.slice(0, 2),
      { to: "/app/m9", label: "Pemberitahuan sangat panjang", icon: House },
    ]);
    const link = screen.getByRole("link", { name: "Pemberitahuan sangat panjang" });
    expect(within(link).getByText("Pemberitahuan sangat panjang").className).toContain("truncate");
  });
});
