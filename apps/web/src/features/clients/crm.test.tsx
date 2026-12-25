import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  advance,
  board,
  calls,
  card,
  column,
  held,
  OPERATIONS,
  ok,
  open,
  START,
  writes,
} from "../../../test/crm-board";
import { denied } from "../../../test/render-app";

describe("papan", () => {
  it("menampilkan kolom, kartu, dan angka utama", async () => {
    open();
    expect(
      within(await column("Klien Baru")).getByRole("link", { name: "Kopi Satu" }),
    ).toBeTruthy();
    expect(within(await column("Follow Up")).getByText("Kosong")).toBeTruthy();
    expect(screen.getByText("Klien baru minggu ini").closest("div")?.textContent).toContain("3");
    expect(screen.getByText("33,3%")).toBeTruthy();
  });

  it("kolom yang dipotong menyebut jumlah sebenarnya", async () => {
    open({
      "GET /api/v1/crm/board": () =>
        ok(board({ "Klien Baru": { cards: [card("k1", "Kopi Satu")], total: 72 } })),
    });
    expect(within(await column("Klien Baru")).getByText("Menampilkan 1 dari 72.")).toBeTruthy();
  });

  it("tanpa klien sama sekali: papan kosong, dan konversi bukan 0%", async () => {
    open({
      "GET /api/v1/crm/board": () =>
        ok(
          board(
            { "Klien Baru": { cards: [] } },
            { newThisWeek: 0, agreement: { reached: 0, total: 0 } },
          ),
        ),
    });
    expect(await screen.findByText("Kosong")).toBeTruthy();
    expect(screen.getByText("–")).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("tanpa tujuan dari server, tombolnya tidak ada", async () => {
    open(
      {
        "GET /api/v1/crm/board": () =>
          ok(board({ "Klien Baru": { cards: [card("k1", "Kopi Satu", { next: null })] } })),
      },
      ["clients.read"],
    );
    await screen.findByRole("link", { name: "Kopi Satu" });
    expect(screen.queryByRole("button", { name: /Majukan/ })).toBeNull();
  });

  it("gagal dimuat: pesannya tampil dan bisa dicoba lagi", async () => {
    let fail = true;
    open({
      "GET /api/v1/crm/board": () => (fail ? denied(500, "INTERNAL", "Gangguan.") : ok(START)),
    });
    await screen.findByText(/Gangguan/);
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    expect(await screen.findByRole("link", { name: "Kopi Satu" })).toBeTruthy();
  });

  it("rincian dibuka di atas papan, dan menutupnya kembali ke papan", async () => {
    const { router } = open();
    await userEvent.click(await screen.findByRole("link", { name: "Kopi Satu" }));
    expect(router.state.location.pathname).toBe("/app/crm/k1");
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    expect(router.state.location.pathname).toBe("/app/crm");
  });

  it("tidak memuat ulang berkala", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      open();
      await screen.findByRole("link", { name: "Kopi Satu" });
      await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
      expect(calls("/crm/board")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("tombol Maju", () => {
  it("mengirim versi dan tujuan dari server, lalu kartunya pindah dan tetap terfokus", async () => {
    let current = START;
    open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = board({
          "Klien Baru": { cards: [card("k2", "Toko Dua")] },
          "Follow Up": { cards: [card("k1", "Kopi Satu", { version: 4, next: null })] },
        });
        return ok({ version: 4 });
      },
    });
    const button = await advance("Kopi Satu");
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.")).toBeTruthy();
    expect(writes()).toEqual([
      { url: "/api/v1/clients/k1/stage", body: { version: 3, to: "qualification" }, actor: "u1" },
    ]);
    const moved = within(await column("Follow Up")).getByRole("link", { name: "Kopi Satu" });
    expect(moved.closest("li")).toBe(document.activeElement);
  });

  it("satu perpindahan pada satu waktu, juga bila ditekan berkali-kali", async () => {
    const { reply, answer } = held();
    open({ "POST /api/v1/clients/k1/stage": reply });
    const button = await advance("Kopi Satu");
    await userEvent.dblClick(button);
    expect((await advance("Toko Dua")).disabled).toBe(true);
    await userEvent.click(await advance("Toko Dua"));
    expect(writes()).toHaveLength(1);
    await answer(ok({ version: 4 }));
    await waitFor(async () => expect((await advance("Toko Dua")).disabled).toBe(false));
  });

  it("ditolak aturan: alasannya di kartunya, dan kartu lain tetap bisa dipakai", async () => {
    open({
      "POST /api/v1/clients/k1/stage": () =>
        denied(422, "BUSINESS_RULE", "Klien harus melewati Akad lebih dulu."),
    });
    await userEvent.click(await advance("Kopi Satu"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Akad");
    expect(alert.closest("li")?.textContent).toContain("Kopi Satu");
    expect((await advance("Toko Dua")).disabled).toBe(false);
  });

  it("bentrok dan kartunya hilang dari papan: pesannya tetap tampil dengan nama kliennya", async () => {
    let current = START;
    open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = board({ "Klien Baru": { cards: [card("k2", "Toko Dua")] } });
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Kopi Satu" })).toBeNull());
    expect(screen.getByRole("alert").textContent).toMatch(/^Kopi Satu: Klien ini sudah diubah/);
  });
});

describe("pemuatan papan", () => {
  it("tombol baru aktif sesudah papan terbaru datang, juga sesudah gagal", async () => {
    const { reply, answer } = held();
    let load: () => Response | Promise<Response> = () => ok(START);
    open({
      "GET /api/v1/crm/board": () => load(),
      "POST /api/v1/clients/k1/stage": () => {
        load = reply;
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(calls("/crm/board")).toHaveLength(2));
    expect((await advance("Toko Dua")).disabled).toBe(true);
    await answer(ok(START));
    await waitFor(async () => expect((await advance("Toko Dua")).disabled).toBe(false));
  });

  it("tidak dimuat ulang saat jendela difokus sebelum satu menit", async () => {
    open();
    await advance("Kopi Satu");
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    focusManager.setFocused(undefined);
    expect(calls("/crm/board")).toHaveLength(1);
  });

  it("dimuat ulang sesudah klien diarsipkan dari rinciannya", async () => {
    let current = START;
    open(
      {
        "GET /api/v1/crm/board": () => ok(current),
        "GET /api/v1/clients/k1": () =>
          ok({
            id: "k1",
            version: 3,
            groups: { summary: { businessName: "Kopi Satu", sector: null } },
          }),
        "GET /api/v1/clients/k1/stages": () => ok({ version: 3, history: [], moves: [] }),
        "POST /api/v1/clients/k1/archive": () => {
          current = board({ "Klien Baru": { cards: [card("k2", "Toko Dua")] } });
          return ok({ version: 4 });
        },
      },
      [...OPERATIONS, "clients.archive"],
    );
    await userEvent.click(await screen.findByRole("link", { name: "Kopi Satu" }));
    await userEvent.click(await screen.findByRole("button", { name: "Arsipkan" }));
    const dialog = screen.getByRole("dialog", { name: /Arsipkan/ });
    await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    await screen.findByText("Klien diarsipkan.");
    await waitFor(() => expect(screen.queryByRole("link", { name: "Kopi Satu" })).toBeNull());
  });

  it.each([
    [2999, 3000, "99,9%"],
    [1, 3000, "0,1%"],
    [0, 5, "0%"],
    [5, 5, "100%"],
  ])("konversi %i dari %i tampil %s", async (reached, total, text) => {
    const figures = { newThisWeek: 0, agreement: { reached, total } };
    open({ "GET /api/v1/crm/board": () => ok(board({ "Klien Baru": { cards: [] } }, figures)) });
    expect(await screen.findByText(text)).toBeTruthy();
  });
});

describe("akun atau izin berganti di tengah jalan", () => {
  it.each([
    ["berhasil", () => ok({ version: 4 })],
    ["gagal", () => denied(422, "BUSINESS_RULE", "Ditolak.")],
  ])(
    "izin akun yang sama berubah, lalu %s: hasil lama tidak tampil di papan baru",
    async (_, response) => {
      const { reply, answer } = held();
      const { become } = open({ "POST /api/v1/clients/k1/stage": reply });
      await userEvent.click(await advance("Kopi Satu"));
      await waitFor(() => expect(writes()).toHaveLength(1));
      await become("u1", ["clients.read"]);
      await answer(response());
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(screen.queryByText(/dipindahkan ke|Ditolak|belum disimpan/)).toBeNull();
    },
  );

  it("pesan penolakan ikut hilang saat izin akun yang sama berubah", async () => {
    const { become } = open({
      "POST /api/v1/clients/k1/stage": () => denied(422, "BUSINESS_RULE", "Ditolak."),
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Ditolak.");
    await become("u1", ["clients.read"]);
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(await screen.findByRole("link", { name: "Kopi Satu" })).toBeTruthy();
    expect(screen.queryByText("Ditolak.")).toBeNull();
  });

  it("jawaban lama tidak tampil di akun baru, dan papannya dibuang dari cache", async () => {
    const { reply, answer } = held();
    const { become, cached } = open({ "POST /api/v1/clients/k1/stage": reply });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    await become("u2", ["consultants.read"]);
    await answer(ok({ version: 4 }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByText(/Kopi Satu/)).toBeNull();
    expect(cached()).not.toContain("Kopi Satu");
  });

  it("izin dikurangi: papan dimuat ulang menurut hak yang baru", async () => {
    let current = START;
    const { become } = open({ "GET /api/v1/crm/board": () => ok(current) });
    await advance("Kopi Satu");
    current = board({ "Klien Baru": { cards: [card("k1", "Kopi Satu", { next: null })] } });
    await become("u1", ["clients.read"]);
    await act(() => new Promise((resolve) => setTimeout(resolve, 150)));
    expect(await screen.findByRole("link", { name: "Kopi Satu" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Majukan/ })).toBeNull();
  });

  it("server menolak karena akunnya berganti: alasannya disampaikan", async () => {
    open({ "POST /api/v1/clients/k1/stage": () => denied(409, "ACTOR_MISMATCH", "Berganti.") });
    await userEvent.click(await advance("Kopi Satu"));
    expect(
      await screen.findByText(/Akun yang masuk berubah, jadi tidak ada yang disimpan/),
    ).toBeTruthy();
  });

  it("gagal sesudah meninggalkan papan: pengguna tetap diberi tahu", async () => {
    const { reply, answer } = held();
    const { router } = open({ "POST /api/v1/clients/k1/stage": reply });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    await answer(denied(500, "INTERNAL", "Gangguan."));
    expect(await screen.findByText(/Belum pasti tersimpan/)).toBeTruthy();
  });
});

it("konsultan tidak punya menu CRM dan papannya tidak diminta", async () => {
  open({}, ["consultants.read"]);
  expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "CRM" })).toBeNull();
  expect(calls("/crm/board")).toHaveLength(0);
});
