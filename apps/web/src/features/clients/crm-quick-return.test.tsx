import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { advance, calls, held, ok, open, writes } from "../../../test/crm-board";

/**
 * Alamatnya berganti lebih dulu daripada layarnya. Pengguna yang kembali sebelum Beranda sempat
 * dimuat tetap melihat papan yang sama, yang tidak pernah ditutup (TD-15).
 */
const home = vi.hoisted(() => {
  let load = () => {};
  const loaded = new Promise<void>((resolve) => {
    load = resolve;
  });
  return { load, loaded };
});
vi.mock("@/features/home/HomePage", async (original) => {
  await home.loaded;
  return original();
});

const STAGE = "POST /api/v1/clients/k1/stage";
const waitingNote = () => screen.queryByText(/masih menunggu jawaban server/);
const boardLink = () => screen.getByRole("link", { name: "Toko Dua" });

it("kembali sebelum Beranda tampil: tombol tetap terkunci dan penjelasannya ada", async () => {
  const { reply, answer } = held();
  const { router } = open({ [STAGE]: reply });
  await userEvent.click(await advance("Kopi Satu"));
  await waitFor(() => expect(writes()).toHaveLength(1));
  const shown = boardLink();

  await act(async () => {
    void router.navigate("/app");
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/app"));
  });
  // Tanpa ini, test-nya memeriksa papan yang dibuka ulang, bukan papan yang tidak pernah ditutup.
  expect(boardLink()).toBe(shown);
  await act(() => router.navigate("/app/crm"));
  expect(boardLink()).toBe(shown);

  await waitFor(() => expect(waitingNote()).toBeTruthy(), { timeout: 3000 });
  expect(waitingNote()?.textContent).toMatch(/^Kopi Satu: perpindahan ke Kualifikasi/);
  expect((await advance("Kopi Satu")).disabled).toBe(true);
  expect((await advance("Toko Dua")).disabled).toBe(true);

  await answer(ok({ version: 4 }));
  await waitFor(() => expect(waitingNote()).toBeNull());
  await waitFor(async () => expect((await advance("Toko Dua")).disabled).toBe(false));
  expect(calls("/stage")).toHaveLength(1);
  home.load();
});

it("jawaban yang cepat: penjelasannya tidak berkedip, juga di perpindahan berikutnya", async () => {
  const { reply, answer } = held();
  open({ [STAGE]: reply, "POST /api/v1/clients/k2/stage": held().reply });
  const seen: string[] = [];
  const watch = new MutationObserver(() => {
    if (waitingNote()) seen.push("tampil");
  });
  watch.observe(document.body, { childList: true, subtree: true });
  await userEvent.click(await advance("Kopi Satu"));
  await waitFor(() => expect(writes()).toHaveLength(1));
  await answer(ok({ version: 4 }));
  await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
  // Melewati batas waktunya: penghitung yang tertinggal membuat perpindahan berikutnya langsung
  // dijelaskan, padahal baru saja ditekan.
  await act(() => new Promise((resolve) => setTimeout(resolve, 1000)));
  await userEvent.click(await advance("Toko Dua"));
  await waitFor(() => expect(writes()).toHaveLength(2));
  watch.disconnect();
  expect(seen).toEqual([]);
});
