import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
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

const BOARD = "GET /api/v1/crm/board";
const STAGE_1 = "POST /api/v1/clients/k1/stage";
const STAGE_2 = "POST /api/v1/clients/k2/stage";
const DETAIL_2 = { "GET /api/v1/clients/k2": () => denied(404, "NOT_FOUND", "Tidak ditemukan.") };
const moved = (id: string, name: string) =>
  card(id, name, { version: 4, stage: NEXT, next: { key: "follow_up", label: "Follow up" } });
const lost = () => Promise.reject(new TypeError("putus"));
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));
const openDetail = (name: string) =>
  userEvent
    .click(screen.getByRole("link", { name }))
    .then(() => screen.findByRole("button", { name: "Tutup" }));

describe("rincian klien ditutup selagi papan dibaca ulang sesudah menekan Maju", () => {
  it("gagal: Maju menunggu papan terbaru, dan tidak ada ajakan mengulang", async () => {
    const answer = held();
    const reading = held();
    let load: () => Response | Promise<Response> = () => ok(START);
    open({ [BOARD]: () => load(), [STAGE_1]: answer.reply, ...DETAIL_2 });
    await userEvent.click(await advance("Kopi Satu"));
    const close = await openDetail("Toko Dua");
    load = reading.reply;
    await answer.answer(denied(500, "INTERNAL", "Gangguan."));
    await waitFor(() => expect(calls("/crm/board")).toHaveLength(2));
    // Bila pembacaan kedua dimulai dari penutupan rincian, yang itu tidak pernah dijawab.
    load = held().reply;
    await userEvent.click(close);
    await quiet();

    const button = await advance("Kopi Satu");
    expect(button.disabled).toBe(true);
    expect((await advance("Toko Dua")).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toMatch(/^Belum pasti tersimpan/);
    expect(screen.queryByText(/coba lagi|ulangi/i)).toBeNull();
    await userEvent.click(button);
    expect(writes()).toHaveLength(1);

    await reading.answer(
      ok(board({ "Klien Baru": { cards: [moved("k1", "Kopi Satu"), card("k2", "Toko Dua")] } })),
    );
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
    const next = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Majukan Kopi Satu ke Follow up",
    });
    expect(next.disabled).toBe(false);
    expect(writes()).toHaveLength(1);
  });

  it("berhasil, dan kartu lain masih diperingatkan: Maju tetap menunggu papan terbaru", async () => {
    const answer = held();
    const reading = held();
    let load: () => Response | Promise<Response> = () => ok(START);
    open({ [BOARD]: () => load(), [STAGE_1]: lost, [STAGE_2]: answer.reply, ...DETAIL_2 });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await waitFor(async () => expect((await advance("Toko Dua")).disabled).toBe(false));
    await userEvent.click(await advance("Toko Dua"));
    const close = await openDetail("Toko Dua");
    const before = calls("/crm/board").length;
    load = reading.reply;
    await answer.answer(ok({ version: 4 }));
    await waitFor(() => expect(calls("/crm/board")).toHaveLength(before + 1));
    load = held().reply;
    await userEvent.click(close);
    await quiet();

    // Tahap di papan masih yang lama, jadi menekannya memindahkan dari keadaan yang sudah usang.
    expect((await advance("Toko Dua")).disabled).toBe(true);
    expect(screen.queryByText(/dipindahkan ke/)).toBeNull();

    await reading.answer(
      ok(board({ "Klien Baru": { cards: [card("k1", "Kopi Satu"), moved("k2", "Toko Dua")] } })),
    );
    expect(await screen.findByText("Toko Dua dipindahkan ke Kualifikasi.")).toBeTruthy();
    expect((await advance("Kopi Satu")).disabled).toBe(false);
    expect(calls("/clients/k2/stage")).toHaveLength(1);
  });
});

it("papan dimuat ulang dari tempat lain selagi dibaca: Maju menunggu yang terakhir", async () => {
  const [first, second] = [held(), held()];
  let load: () => Response | Promise<Response> = () => ok(START);
  const { client } = open({ [BOARD]: () => load(), [STAGE_1]: lost });
  await advance("Kopi Satu");
  load = first.reply;
  await userEvent.click(await advance("Kopi Satu"));
  await waitFor(() => expect(calls("/crm/board")).toHaveLength(2));
  load = second.reply;
  act(() => {
    void client.invalidateQueries({ queryKey: ["clients", "board"] });
  });
  await first.answer(ok(START));
  await quiet();
  expect((await advance("Kopi Satu")).disabled).toBe(true);
  expect(screen.queryByText(/coba lagi/i)).toBeNull();
  await second.answer(ok(START));
  await waitFor(async () => expect((await advance("Kopi Satu")).disabled).toBe(false));
});

describe("fokus sesudah menekan Sudah diperiksa", () => {
  const checked = (name: string) =>
    screen.findByRole("button", { name: `${name} sudah diperiksa` });
  /** Kedua kartu belum pasti tersimpan, dan keduanya tidak ada lagi di papan. */
  async function twoOffBoard() {
    let current = START;
    const { client } = open({ [BOARD]: () => ok(current), [STAGE_1]: lost, [STAGE_2]: lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(await advance("Toko Dua"));
    await waitFor(() => expect(screen.getAllByText(/Sepertinya belum tersimpan/)).toHaveLength(2));
    current = board({ "Klien Baru": { cards: [] } });
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["clients", "board"] });
    });
    await checked("Kopi Satu");
  }

  it("pindah ke peringatan berikutnya, lalu ke papan sesudah yang terakhir", async () => {
    await twoOffBoard();
    (await checked("Kopi Satu")).focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.queryByText(/^Kopi Satu:/)).toBeNull();
    expect(document.activeElement).toBe(await checked("Toko Dua"));
    await userEvent.keyboard("{Enter}");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Papan CRM" }));
    expect(writes()).toHaveLength(2);
  });

  it("dari peringatan terakhir, pindah ke yang sebelumnya", async () => {
    await twoOffBoard();
    (await checked("Toko Dua")).focus();
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(await checked("Kopi Satu"));
  });
});
