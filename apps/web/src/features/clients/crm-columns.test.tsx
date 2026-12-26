import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  advance,
  board,
  calls,
  card,
  column,
  columnOf,
  held,
  NEXT,
  ok,
  open,
  START,
  writes,
} from "../../../test/crm-board";
import { denied } from "../../../test/render-app";

const BOARD = "GET /api/v1/crm/board";
const COLUMN = "GET /api/v1/crm/board/columns/Klien%20Baru";
const STAGE_1 = "POST /api/v1/clients/k1/stage";
const many = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) =>
    card(`k${from + index}`, `Usaha ${from + index}`),
  );
const FULL = board({ "Klien Baru": { cards: many(1, 5), total: 12 }, "Follow Up": { cards: [] } });
const more = (name = "Klien Baru") =>
  screen.findByRole<HTMLButtonElement>("button", { name: `Muat lagi kartu ${name}` });
const names = async (name = "Klien Baru") =>
  within(await column(name))
    .queryAllByRole("listitem")
    .map((item) => within(item).getByRole("link").textContent);
const queryOf = (url: unknown) => Object.fromEntries(new URL(String(url), "http://x").searchParams);
const lastQuery = (part: string) => queryOf(calls(part).at(-1)?.[0]);
const lost = () => Promise.reject(new TypeError("putus"));
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));

describe("jumlah kartu per kolom", () => {
  it("bawaannya tidak mengirim apa pun; pilihan lain tersimpan di alamat dan ikut ke rincian", async () => {
    const { router } = open({ [BOARD]: () => ok(FULL) });
    await more();
    expect(lastQuery("/crm/board")).toEqual({});
    const select = screen.getByRole("combobox", { name: "Jumlah kartu awal per kolom" });
    expect(within(select).getAllByRole("option")).toHaveLength(3);
    await userEvent.selectOptions(select, "10");
    await waitFor(() => expect(lastQuery("/crm/board")).toEqual({ size: "10" }));
    expect(router.state.location.search).toBe("?kartu=10");
    await userEvent.click(screen.getByRole("link", { name: "Usaha 1" }));
    expect(router.state.location.search).toBe("?kartu=10");
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    expect(router.state.location).toMatchObject({ pathname: "/app/crm", search: "?kartu=10" });
  });

  it("ukuran asing di alamat kembali ke 5", async () => {
    open({ [BOARD]: () => ok(FULL) }, undefined, "/app/crm?kartu=999");
    await more();
    expect(lastQuery("/crm/board")).toEqual({});
  });
});

describe("Muat lagi", () => {
  it("hanya membaca kolomnya, dari atas, dan papan yang dibaca ulang tetap sebanyak itu", async () => {
    const wide = columnOf("Klien Baru", { cards: many(1, 10), total: 12, limit: 10 });
    let current = FULL;
    const { client } = open({ [BOARD]: () => ok(current), [COLUMN]: () => ok(wide) });
    await userEvent.click(await more());
    await waitFor(async () => expect(await names()).toHaveLength(10));
    expect(lastQuery("/columns/Klien%20Baru")).toEqual({ limit: "10" });
    expect(calls("/crm/board")).toHaveLength(1);
    expect(screen.getByText("Menampilkan 10 dari 12.")).toBeTruthy();
    current = { ...FULL, columns: [wide, ...FULL.columns.slice(1)] };
    await act(() => client.invalidateQueries({ queryKey: ["clients", "board"] }));
    expect(lastQuery("/crm/board")).toEqual({ more: "Klien Baru:10" });
    expect(await names()).toHaveLength(10);
  });

  it("sesudah semuanya tampil tombolnya hilang, dan fokus tidak jatuh ke awal halaman", async () => {
    open({
      [BOARD]: () => ok(FULL),
      [COLUMN]: () => ok(columnOf("Klien Baru", { cards: many(1, 12), limit: 15 })),
    });
    (await more()).focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(async () => expect(await names()).toHaveLength(12));
    expect(screen.queryByRole("button", { name: /Muat lagi/ })).toBeNull();
    expect((await column("Klien Baru")).contains(document.activeElement)).toBe(true);
  });

  it("gagal: kartunya tetap, alasannya tampil di kolomnya, dan bisa dicoba lagi", async () => {
    let fail = true;
    open({
      [BOARD]: () => ok(FULL),
      [COLUMN]: () =>
        fail
          ? denied(500, "INTERNAL", "Gangguan.")
          : ok(columnOf("Klien Baru", { cards: many(1, 10), total: 12, limit: 10 })),
    });
    await userEvent.click(await more());
    await within(await column("Klien Baru")).findByRole("alert");
    expect(await names()).toHaveLength(5);
    fail = false;
    await userEvent.click(await more());
    await waitFor(async () => expect(await names()).toHaveLength(10));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("terkunci selama ada perpindahan yang menunggu", async () => {
    const { reply, answer } = held();
    open({ [BOARD]: () => ok({ ...START, columns: FULL.columns }), [STAGE_1]: reply });
    await userEvent.click(await advance("Usaha 1"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect((await more()).disabled).toBe(true);
    await userEvent.click(await more());
    expect(calls("/columns/Klien%20Baru")).toHaveLength(0);
    await answer(ok({ version: 4 }));
    await waitFor(async () => expect((await more()).disabled).toBe(false));
  });

  it("jawaban yang datang sesudah papan dibaca ulang tidak menimpanya", async () => {
    const reading = held();
    const newer = many(1, 5).map((item) => ({ ...item, version: 9 }));
    let current = FULL;
    const { client } = open({ [BOARD]: () => ok(current), [COLUMN]: reading.reply });
    await userEvent.click(await more());
    current = board({ "Klien Baru": { cards: newer, total: 5, limit: 10 } });
    await act(() => client.invalidateQueries({ queryKey: ["clients", "board"] }));
    expect(lastQuery("/crm/board")).toEqual({ more: "Klien Baru:10" });
    await reading.answer(ok(columnOf("Klien Baru", { cards: many(1, 10), total: 12, limit: 10 })));
    await quiet();
    expect(await names()).toHaveLength(5);
  });

  it.each([
    ["kartu yang masih tampil di kolom lain", many(1, 9).concat(card("k20", "Pindahan"))],
    ["kartu yang tampil sudah meninggalkan kolomnya", many(2, 11)],
  ])("%s: seluruh papan dibaca ulang, tanpa kartu ganda", async (_, cards) => {
    const first = board({
      "Klien Baru": { cards: many(1, 5), total: 12 },
      "Follow Up": { cards: [card("k20", "Pindahan")] },
    });
    const wide = columnOf("Klien Baru", { cards, total: 12, limit: 10 });
    let current = first;
    open({
      [BOARD]: () => ok(current),
      [COLUMN]: () => {
        current = { ...first, columns: [wide, columnOf("Follow Up", { cards: [] })] };
        return ok(wide);
      },
    });
    await userEvent.click(await more());
    await waitFor(() => expect(calls("/crm/board")).toHaveLength(2));
    await waitFor(async () => expect(await names()).toHaveLength(10));
    expect(screen.queryAllByRole("link", { name: "Pindahan" }).length).toBeLessThanOrEqual(1);
  });

  it("akun berganti selagi memuat: jawabannya tidak masuk ke papan akun baru", async () => {
    const reading = held();
    const { become, cached } = open({ [BOARD]: () => ok(FULL), [COLUMN]: reading.reply });
    await userEvent.click(await more());
    await become("u2", ["clients.read"]);
    await more();
    await reading.answer(
      ok(columnOf("Klien Baru", { cards: [card("k99", "Milik Akun Lama")], total: 1 })),
    );
    await quiet();
    expect(cached()).not.toContain("Milik Akun Lama");
    expect(await names()).toHaveLength(5);
  });
});

it("lebih dari 50: jumlah sebenarnya, dan setiap tahap menuju Data Klien dengan saringannya", async () => {
  const stages = [
    { key: "lead_in", label: "Lead masuk", total: 40 },
    { key: "qualification", label: "Kualifikasi", total: 32 },
    { key: "follow_up", label: "Kosong Melompong", total: 0 },
  ];
  open({
    [BOARD]: () =>
      ok(board({ "Klien Baru": { cards: many(1, 50), total: 72, limit: 50, stages } })),
  });
  const area = within(await column("Klien Baru"));
  expect(area.getByText("Menampilkan 50 dari 72.")).toBeTruthy();
  expect(area.queryByRole("button", { name: /Muat lagi/ })).toBeNull();
  const links = area.getAllByRole("link", { name: /di Data Klien/ });
  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Lihat Lead masuk (40) di Data Klien", "/app/klien?stage=lead_in"],
    ["Lihat Kualifikasi (32) di Data Klien", "/app/klien?stage=qualification"],
  ]);
});

describe("kartu di luar batas kolomnya", () => {
  const moved = card("k1", "Kopi Satu", { version: 4, stage: NEXT, next: null });
  const AFTER = board({
    "Klien Baru": { cards: [card("k2", "Toko Dua")] },
    "Follow Up": { cards: many(10, 14), kept: [moved], total: 30 },
  });

  it("yang baru dipindahkan tetap tampil sekali dan terfokus, lalu dilupakan saat papan ditutup", async () => {
    let current = START;
    const { router } = open({
      [BOARD]: () => ok(current),
      [STAGE_1]: () => {
        current = AFTER;
        return ok({ version: 4 });
      },
    });
    (await advance("Kopi Satu")).focus();
    await userEvent.keyboard("{Enter}");
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
    expect(lastQuery("/crm/board")).toEqual({ keep: "k1" });
    const link = screen.getByRole("link", { name: "Kopi Satu" });
    expect(link.closest("li")).toBe(document.activeElement);
    expect(link.closest("li")?.textContent).toContain("Tetap ditampilkan");
    expect(within(await column("Follow Up")).getByText("Menampilkan 6 dari 30.")).toBeTruthy();
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    current = board({ "Klien Baru": { cards: [card("k2", "Toko Dua")] } });
    await act(() => router.navigate("/app/crm"));
    await advance("Toko Dua");
    expect(lastQuery("/crm/board")).toEqual({});
  });

  it("peringatannya tidak hilang walau kartunya keluar dari batas, juga sesudah papan dibuka lagi", async () => {
    // Server: tersimpan, tetapi jawabannya putus. Tanpa `keep`, kartunya tidak akan terkirim.
    let isSaved = false;
    const { router } = open({
      [BOARD]: () => {
        const asked = queryOf(vi.mocked(fetch).mock.calls.at(-1)?.[0]).keep?.includes("k1");
        if (!isSaved) return ok(START);
        return ok(asked ? AFTER : board({ "Follow Up": { cards: many(10, 14), total: 30 } }));
      },
      [STAGE_1]: () => {
        isSaved = true;
        return lost();
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Kopi Satu" })).toHaveLength(1);
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    await act(() => router.navigate("/app/crm"));
    expect(await screen.findByRole("link", { name: "Kopi Satu" })).toBeTruthy();
  });

  it("yang tidak dikirim server lagi, misalnya diarsipkan, tidak diminta terus", async () => {
    let current = START;
    const { client } = open({
      [BOARD]: () => ok(current),
      [STAGE_1]: () => {
        current = AFTER;
        return ok({ version: 4 });
      },
    });
    const refresh = () => act(() => client.invalidateQueries({ queryKey: ["clients", "board"] }));
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
    current = board({ "Klien Baru": { cards: [card("k2", "Toko Dua")] } });
    await refresh();
    expect(lastQuery("/crm/board")).toEqual({ keep: "k1" });
    await waitFor(() => expect(screen.queryByRole("link", { name: "Kopi Satu" })).toBeNull());
    await refresh();
    expect(lastQuery("/crm/board")).toEqual({});
  });

  it("paling banyak lima yang baru dipindahkan, terbaru lebih dulu, dan dibuang saat izin berganti", async () => {
    const cards = many(1, 7);
    const { become } = open({
      [BOARD]: () => ok(board({ "Klien Baru": { cards } })),
      ...Object.fromEntries(
        cards.map(({ id }) => [`POST /api/v1/clients/${id}/stage`, () => ok({ version: 4 })]),
      ),
    });
    for (const { businessName } of cards.slice(0, 6)) {
      await waitFor(async () => expect((await advance(businessName)).disabled).toBe(false));
      await userEvent.click(await advance(businessName));
      await screen.findByText(`${businessName} dipindahkan ke Kualifikasi.`);
    }
    await userEvent.click(await advance("Usaha 7"));
    await screen.findByText("Usaha 7 dipindahkan ke Kualifikasi.");
    expect(lastQuery("/crm/board")).toEqual({ keep: "k7,k6,k5,k4,k3,k2" });
    await become("u1", ["clients.read"]);
    await quiet();
    expect(lastQuery("/crm/board")).toEqual({});
  });

  /** Sebanyak `count` kartu diperingatkan, yang pertama paling lama. */
  async function warned(client: ReturnType<typeof open>["client"], count: number) {
    const [, , authorization] =
      client.getQueryCache().find({ queryKey: ["clients", "board"], exact: false })?.queryKey ?? [];
    const problems = Array.from({ length: count }, (_, index) => ({
      card: card(`k${100 + index}`, `Lama ${index}`),
      error: new ApiError("Sudah diubah.", 409, "STALE_VERSION"),
      text: "Periksa tahapnya.",
      seen: 3,
      isTold: true,
    }));
    act(() => {
      client.setQueryDefaults(["clients", "board-moves"], { gcTime: Number.POSITIVE_INFINITY });
      client.setQueryData(["clients", "board-moves", authorization], {
        pending: null,
        problems,
        recent: [],
      });
    });
    return problems.map((item) => item.card);
  }
  const refresh = (client: ReturnType<typeof open>["client"]) =>
    act(() => client.invalidateQueries({ queryKey: ["clients", "board"] }));
  const kept = () => (lastQuery("/crm/board").keep ?? "").split(",");

  it("lebih dari 20 peringatan: yang belum pernah diminta tidak dianggap hilang", async () => {
    const { client } = open();
    await advance("Kopi Satu");
    await warned(client, 21);
    await refresh(client);
    await quiet();
    // Dua puluh yang terbaru diminta dan memang tidak ada lagi; yang paling lama belum diketahui.
    expect(kept()).toHaveLength(20);
    expect(screen.getAllByRole("alert").map(({ textContent }) => textContent)).toEqual([
      "Lama 0: Periksa tahapnya.",
    ]);
    await refresh(client);
    await quiet();
    expect(kept()).toEqual(["k100"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("20 peringatan memenuhi batas: kartu yang baru dipindahkan kembali saat ada tempat", async () => {
    const moved = card("k1", "Kopi Satu", { version: 4, stage: NEXT, next: null });
    let isMoved = false;
    let isArchived = false;
    let warnings: ReturnType<typeof card>[] = [];
    // Seperti server: kartu di luar batas hanya dikirim bila diminta.
    const { client } = open({
      [BOARD]: () =>
        ok(
          board({
            "Klien Baru": { cards: [card("k2", "Toko Dua")].concat(isMoved ? [] : [moved]) },
            "Follow Up": {
              cards: [],
              total: 90,
              kept: [...warnings, ...(isMoved && !isArchived ? [moved] : [])].filter(({ id }) =>
                kept().includes(id),
              ),
            },
          }),
        ),
      [STAGE_1]: () => {
        isMoved = true;
        return ok({ version: 4 });
      },
    });
    await screen.findByRole("link", { name: "Kopi Satu" });
    warnings = await warned(client, 20);
    isMoved = true;
    // Dipindahkan dari rincian klien, jadi dicatat tanpa perpindahan yang menunggu di papan.
    act(() => {
      client.setQueryData<{ recent: string[] }>(
        client.getQueryCache().find({ queryKey: ["clients", "board-moves"], exact: false })
          ?.queryKey ?? [],
        (moves) => moves && { ...moves, recent: ["k1"] },
      );
    });
    await refresh(client);
    await quiet();
    expect(kept()).toHaveLength(20);
    expect(kept()).not.toContain("k1");
    expect(screen.queryByRole("link", { name: "Kopi Satu" })).toBeNull();
    // Satu peringatan selesai, jadi ada tempat pada pembacaan berikutnya.
    warnings = warnings.map((item, index) => (index === 0 ? { ...item, version: 4 } : item));
    await refresh(client);
    await quiet();
    await refresh(client);
    await quiet();
    expect(kept()).toHaveLength(20);
    expect(kept()).toContain("k1");
    expect(screen.getAllByRole("link", { name: "Kopi Satu" })).toHaveLength(1);
    // Diminta dan tidak dikirim lagi, misalnya diarsipkan: baru sekarang dilupakan.
    isArchived = true;
    await refresh(client);
    await quiet();
    await refresh(client);
    expect(kept()).not.toContain("k1");
  });
});
