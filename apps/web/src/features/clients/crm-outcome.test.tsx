import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  advance,
  board,
  calls,
  card,
  held,
  NEXT,
  ok,
  open,
  START,
  writes,
} from "../../../test/crm-board";
import { denied } from "../../../test/render-app";

/** TD-18: kapan sebuah perpindahan pasti belum terjadi, dan kapan hasilnya belum pasti. */
const BOARD = "GET /api/v1/crm/board";
const STAGE_1 = "POST /api/v1/clients/k1/stage";
const FOLLOW_UP = { key: "follow_up", label: "Follow up" };
const MOVED = board({
  "Klien Baru": {
    cards: [
      card("k1", "Kopi Satu", { version: 4, stage: NEXT, next: FOLLOW_UP }),
      card("k2", "Toko Dua"),
    ],
  },
});
const detailOf = (id: string, businessName: string) => ({
  [`GET /api/v1/clients/${id}`]: () =>
    ok({ id, version: 3, groups: { summary: { businessName, sector: null } } }),
  [`GET /api/v1/clients/${id}/stages`]: () =>
    ok({
      version: 3,
      history: [],
      moves: [{ ...NEXT, kind: "advance", needsReason: false }],
    }),
});
const DETAILS = { ...detailOf("k1", "Kopi Satu"), ...detailOf("k2", "Toko Dua") };
const lost = () => Promise.reject(new TypeError("putus"));
const quiet = (ms = 100) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const setOnline = (online: boolean) => act(() => onlineManager.setOnline(online));
const waitingNote = () => screen.queryByText(/masih menunggu jawaban server/);
/** True bila browser akan meminta konfirmasi. */
const asksBeforeUnload = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};
const openDetail = async (name: string) => {
  await userEvent.click(await screen.findByRole("link", { name }));
  return screen.findByRole("form", { name: "Pindahkan tahap" });
};
const submitOf = (form: HTMLElement) =>
  within(form).getByRole<HTMLButtonElement>("button", { name: /Pindahkan|Menyimpan/ });
const choose = (form: HTMLElement) =>
  userEvent.selectOptions(within(form).getByLabelText("Pindahkan ke"), "qualification");
/** Hanya waktu tunggunya yang ditiru; React dan pemuatan halaman tetap memakai yang sungguhan. */
const fakeClock = () =>
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: ["setTimeout", "clearTimeout", "Date"],
  });
/** Melewati batas waktu menunggu jawaban, tanpa menunggu sungguhan. */
const passLimit = () => act(() => vi.advanceTimersByTimeAsync(31_000));

/**
 * Menjalankan batas waktunya langsung. Dipakai sesudah layarnya ditutup: selagi menunggu, TanStack
 * Query memasang pewaktu 0 ms berulang-ulang, sehingga jam tiruan tidak pernah maju.
 */
function holdLimit() {
  const real = globalThis.setTimeout;
  let expire: () => void = () => {
    throw new Error("Batas waktunya tidak dipasang");
  };
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms?: number) => {
    if (ms !== 30_000) return real(run, ms);
    expire = run;
    return 0;
  }) as typeof setTimeout);
  return () => act(async () => expire());
}

/** Putus sebelum permintaannya sempat dikirim, dan pulih jauh sebelum pengguna menyadarinya. */
async function blink(press: () => void, ms: number) {
  act(() => {
    press();
    onlineManager.setOnline(false);
  });
  if (ms > 0) await quiet(ms);
  setOnline(true);
  await quiet(200);
}

afterEach(() => {
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("sudah offline sebelum dikirim", () => {
  it("Maju: disebut belum dipindahkan, dan tidak terkirim sesudah tersambung", async () => {
    open();
    const button = await advance("Kopi Satu");
    setOnline(false);
    await userEvent.click(button);
    expect(await screen.findByText(/Kopi Satu belum dipindahkan/)).toBeTruthy();
    expect((await advance("Kopi Satu")).disabled).toBe(false);
    expect(waitingNote()).toBeNull();
    setOnline(true);
    await quiet();
    expect(writes()).toHaveLength(0);
    // Sesudah tersambung, pengguna sendiri yang mengulang.
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
    expect(writes()).toHaveLength(1);
  });

  it("Maju: peringatan lama yang belum pasti tidak diganti menjadi pasti belum pindah", async () => {
    open({ [STAGE_1]: lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await waitFor(async () => expect((await advance("Kopi Satu")).disabled).toBe(false));
    setOnline(false);
    await userEvent.click(await advance("Kopi Satu"));
    await quiet();
    expect(screen.getByText(/Sepertinya belum tersimpan/)).toBeTruthy();
    setOnline(true);
    await quiet();
    expect(writes()).toHaveLength(1);
  });

  it("Pindahkan di rincian: sama, dan pilihannya tidak hilang", async () => {
    open(DETAILS);
    const form = await openDetail("Kopi Satu");
    await choose(form);
    setOnline(false);
    await userEvent.click(submitOf(form));
    expect((await screen.findByRole("alert")).textContent).toMatch(/belum dipindahkan/);
    setOnline(true);
    await quiet();
    expect(writes()).toHaveLength(0);
    await userEvent.click(submitOf(form));
    await screen.findByText("Klien dipindahkan ke Kualifikasi.");
    expect(writes()).toHaveLength(1);
  });

  it("terputus tepat sesudah ditekan: yang tertahan tidak dikirim belakangan", async () => {
    open();
    const button = await advance("Kopi Satu");
    fakeClock();
    act(() => {
      button.click();
      onlineManager.setOnline(false);
    });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    setOnline(true);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(writes()).toHaveLength(0);
    expect(await screen.findByText(/belum dipindahkan/)).toBeTruthy();
    expect(screen.queryByText(/dipindahkan ke Kualifikasi\./)).toBeNull();
  });
});

describe("terputus tepat sesudah ditekan, lalu tersambung lagi dengan cepat", () => {
  it.each([0, 250])("Maju, pulih dalam %i ms: tidak terkirim sampai ditekan lagi", async (ms) => {
    open();
    const button = await advance("Kopi Satu");
    await blink(() => button.click(), ms);
    expect(writes()).toHaveLength(0);
    expect(screen.getByRole("alert").textContent).toMatch(/belum dipindahkan/);
    expect((await advance("Kopi Satu")).disabled).toBe(false);
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
    expect(writes()).toHaveLength(1);
  });

  it.each([0, 250])("Pindahkan, pulih dalam %i ms: sama", async (ms) => {
    open(DETAILS);
    const form = await openDetail("Kopi Satu");
    await choose(form);
    await blink(() => submitOf(form).click(), ms);
    expect(writes()).toHaveLength(0);
    expect(screen.getByRole("alert").textContent).toMatch(/belum dipindahkan/);
    await userEvent.click(submitOf(form));
    await screen.findByText("Klien dipindahkan ke Kualifikasi.");
    expect(writes()).toHaveLength(1);
  });

  it("terputus sesudah terkirim: tetap ditunggu, dan tidak disebut belum dipindahkan", async () => {
    const { reply, answer } = held();
    open({ [STAGE_1]: reply });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    setOnline(false);
    setOnline(true);
    await quiet();
    expect(screen.queryByText(/belum dipindahkan/)).toBeNull();
    await answer(ok({ version: 4 }));
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
    expect(writes()).toHaveLength(1);
  });
});

describe("perpindahan sebelumnya masih belum pasti", () => {
  /** Yang pertama terkirim tanpa jawaban; yang kedua ditekan selagi koneksinya bermasalah. */
  it("Maju, berkedip: tetap belum pasti, juga sesudah papan ditinggalkan, sampai papan terbaru terbaca", async () => {
    let current = START;
    const { router } = open({ [BOARD]: () => ok(current), [STAGE_1]: lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await waitFor(async () => expect((await advance("Kopi Satu")).disabled).toBe(false));
    const button = await advance("Kopi Satu");
    await blink(() => button.click(), 250);
    expect(writes()).toHaveLength(1);
    expect(screen.getByRole("alert").textContent).toMatch(/Sepertinya belum tersimpan/);
    expect(screen.queryByText(/belum dipindahkan/)).toBeNull();
    expect(screen.getByText(/Kopi Satu: Perpindahan terakhir tidak dikirim/)).toBeTruthy();
    // Yang pertama ternyata tersimpan.
    await act(() => router.navigate("/app"));
    expect(await screen.findByText(/^Belum pasti tersimpan/)).toBeTruthy();
    current = MOVED;
    await act(() => router.navigate("/app/crm"));
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
    expect(writes()).toHaveLength(1);
  });

  it.each([
    ["berkedip", true],
    ["masih offline", false],
  ])("Pindahkan, %s: tetap belum pasti sampai tahap terbaru terbaca", async (_, isBlink) => {
    let version = 3;
    const { client } = open({
      ...DETAILS,
      "GET /api/v1/clients/k1/stages": () =>
        ok({ version, history: [], moves: [{ ...NEXT, kind: "advance", needsReason: false }] }),
      [STAGE_1]: lost,
    });
    const form = await openDetail("Kopi Satu");
    const press = async () => {
      if (isBlink) return blink(() => submitOf(form).click(), 250);
      setOnline(false);
      await userEvent.click(submitOf(form));
      setOnline(true);
      await quiet();
    };
    await choose(form);
    await userEvent.click(submitOf(form));
    await screen.findByText(/^Belum pasti tersimpan/);
    // Dua kali, supaya yang kedua tidak menghapus yang dipertahankan oleh yang pertama.
    for (let time = 0; time < 2; time += 1) {
      await press();
      expect(screen.getByRole("alert").textContent).toMatch(
        /^Belum pasti tersimpan.*Perpindahan terakhir tidak dikirim/,
      );
    }
    expect(screen.queryByText(/belum dipindahkan/)).toBeNull();
    expect(writes()).toHaveLength(1);
    version = 4;
    await act(() => client.invalidateQueries({ queryKey: ["clients", "stages"] }));
    await quiet();
    await press();
    expect(screen.getByRole("alert").textContent).toMatch(/^Klien belum dipindahkan/);
  });
});

describe("tidak ada jawaban sampai batas waktu", () => {
  it("Maju: hasilnya belum pasti, papan dibaca ulang, dan tidak ada pengiriman kedua", async () => {
    const { reply, answer } = held();
    const reading = held();
    let load: () => Response | Promise<Response> = () => ok(START);
    open({ [BOARD]: () => load(), [STAGE_1]: reply });
    const button = await advance("Kopi Satu");
    fakeClock();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(button);
    load = reading.reply;
    await passLimit();
    expect(screen.getByRole("alert").textContent).toMatch(/^Belum pasti tersimpan/);
    expect(document.body.textContent).not.toMatch(/gagal|belum dipindahkan/i);
    expect((await advance("Toko Dua")).disabled).toBe(true);
    await reading.answer(ok(MOVED));
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
    // Jawaban yang datang sesudahnya tidak mengubah apa pun lagi.
    await answer(ok({ version: 4 }));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.queryByText(/dipindahkan ke Kualifikasi\./)).toBeNull();
    expect(writes()).toHaveLength(1);
    expect(calls("/crm/board").length).toBeLessThanOrEqual(3);
  });

  it("Maju, sesudah papan ditinggalkan: tetap diberi tahu hasilnya belum pasti", async () => {
    const { router } = open({ [STAGE_1]: held().reply });
    const button = await advance("Kopi Satu");
    const expire = holdLimit();
    await userEvent.click(button);
    await waitFor(() => expect(writes()).toHaveLength(1));
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    await expire();
    await quiet();
    expect(await screen.findByText(/^Belum pasti tersimpan/)).toBeTruthy();
  });

  it("akun berganti selagi menunggu: batas waktunya tidak menampilkan apa pun", async () => {
    const { become } = open({ [STAGE_1]: held().reply });
    const button = await advance("Kopi Satu");
    const expire = holdLimit();
    await userEvent.click(button);
    await waitFor(() => expect(writes()).toHaveLength(1));
    await become("u2", ["clients.read", "clients.crm.manage"]);
    await expire();
    await quiet();
    expect(screen.getByRole("link", { name: "Kopi Satu" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/tersimpan|dipindahkan/)).toBeNull();
  });

  it.each([
    ["melewati batas waktu", () => held().reply()],
    ["koneksi putus sesudah dikirim", lost],
  ])("Pindahkan di rincian, %s: disebut belum pasti, bukan gagal", async (_, reply) => {
    open({ ...DETAILS, [STAGE_1]: reply });
    const form = await openDetail("Kopi Satu");
    await choose(form);
    fakeClock();
    act(() => submitOf(form).click());
    await passLimit();
    expect(screen.getByRole("alert").textContent).toMatch(/^Belum pasti tersimpan/);
    expect(writes()).toHaveLength(1);
  });
});

describe("halaman ditutup atau dimuat ulang", () => {
  it("Maju: diminta konfirmasi hanya selagi menunggu, juga dari halaman lain", async () => {
    const { reply, answer } = held();
    const { router } = open({ [STAGE_1]: reply });
    const button = await advance("Kopi Satu");
    expect(asksBeforeUnload()).toBe(false);
    await userEvent.click(button);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(asksBeforeUnload()).toBe(true);
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    expect(asksBeforeUnload()).toBe(true);
    await answer(ok({ version: 4 }));
    await waitFor(() => expect(asksBeforeUnload()).toBe(false));
  });

  it("Maju: tidak lagi sesudah akun berganti", async () => {
    const { become } = open({ [STAGE_1]: held().reply });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(asksBeforeUnload()).toBe(true));
    await become("u2", ["clients.read"]);
    await waitFor(() => expect(asksBeforeUnload()).toBe(false));
  });

  it("Pindahkan di rincian: sama", async () => {
    const { reply, answer } = held();
    open({ ...DETAILS, [STAGE_1]: reply });
    const form = await openDetail("Kopi Satu");
    await choose(form);
    await userEvent.click(submitOf(form));
    await waitFor(() => expect(asksBeforeUnload()).toBe(true));
    await answer(denied(422, "BUSINESS_RULE", "Ditolak."));
    await screen.findByText("Ditolak.");
    expect(asksBeforeUnload()).toBe(false);
  });
});

it("selagi Maju menunggu, formulir di rincian terkunci dengan penjelasan", async () => {
  const { reply, answer } = held();
  open({ ...DETAILS, [STAGE_1]: reply });
  await userEvent.click(await advance("Kopi Satu"));
  await waitFor(() => expect(writes()).toHaveLength(1));
  const form = await openDetail("Toko Dua");
  await choose(form);
  expect(submitOf(form).disabled).toBe(true);
  expect(within(form).getByRole("status").textContent).toMatch(/Kopi Satu.*menunggu/);
  // Enter di dalam formulir melewati tombolnya.
  act(() => (form as HTMLFormElement).requestSubmit());
  await quiet();
  expect(calls("/clients/k2/stage")).toHaveLength(0);
  await answer(ok({ version: 4 }));
  await waitFor(() => expect(submitOf(form).disabled).toBe(false));
  expect(within(form).queryByRole("status")).toBeNull();
});
