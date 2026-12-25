import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { createQueryClient } from "@/app/query-client";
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

const MOVED = board({
  "Klien Baru": {
    cards: [
      card("k1", "Kopi Satu", {
        version: 4,
        stage: NEXT,
        next: { key: "follow_up", label: "Follow up" },
      }),
    ],
  },
});
const refresh = (client: ReturnType<typeof createQueryClient>) =>
  act(async () => {
    await client.invalidateQueries({ queryKey: ["clients", "board"] });
  });

describe("jawaban simpan tidak sampai", () => {
  const lost = () => Promise.reject(new TypeError("putus"));

  it("sudah tersimpan: pengguna diberi tahu tahapnya sekarang, bukan disuruh mengulang", async () => {
    let current = START;
    open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = MOVED;
        return lost();
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    const alert = await screen.findByRole("alert");
    await waitFor(() => expect(alert.textContent).toMatch(/sekarang di tahap Kualifikasi/));
    expect(alert.textContent).not.toMatch(/Coba lagi/i);
    expect(writes()).toHaveLength(1);
  });

  it("belum tersimpan: boleh diulang, dengan versi yang sama", async () => {
    let fail = true;
    open({ "POST /api/v1/clients/k1/stage": () => (fail ? lost() : ok({ version: 4 })) });
    await userEvent.click(await advance("Kopi Satu"));
    expect(await screen.findByText(/Sepertinya belum tersimpan/)).toBeTruthy();
    fail = false;
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(writes().map(({ body }) => body.version)).toEqual([3, 3]);
  });

  it("papannya juga gagal dimuat: hasilnya disebut belum pasti, juga sesudah dimuat lagi", async () => {
    let fail = false;
    open({
      "GET /api/v1/crm/board": () =>
        fail ? denied(500, "INTERNAL", "Gangguan papan.") : ok(START),
      "POST /api/v1/clients/k1/stage": () => {
        fail = true;
        return lost();
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Gangguan papan/);
    expect(screen.getByText(/^Kopi Satu: Belum pasti tersimpan/)).toBeTruthy();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    const link = await screen.findByRole("link", { name: "Kopi Satu" });
    expect(link.closest("li")?.textContent).toMatch(/Sepertinya belum tersimpan/);
  });

  it("tersimpan belakangan: papan yang baru mengganti pesannya, tidak menghapusnya", async () => {
    let current = START;
    const { client } = open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": lost,
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    current = MOVED;
    await refresh(client);
    const alert = await screen.findByText(/sekarang di tahap Kualifikasi/);
    expect(alert.textContent).not.toMatch(/coba lagi/i);
  });

  it("tersimpan belakangan, lalu diulang: bentroknya menyebut tahap sekarang", async () => {
    let current = START;
    let reply: () => Response | Promise<Response> = lost;
    open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => reply(),
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    current = MOVED;
    reply = () => denied(409, "STALE_VERSION", "Sudah diubah.");
    await userEvent.click(await advance("Kopi Satu"));
    const alert = await screen.findByText(/sekarang di tahap Kualifikasi/);
    expect(alert.textContent).not.toMatch(/orang lain|coba lagi/i);
  });

  it("kembali ke papan sebelum jawabannya gagal: papannya dimuat ulang", async () => {
    let current = START;
    const { reply, answer } = held();
    const { router } = open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": reply,
    });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    await act(() => router.navigate("/app/crm"));
    await advance("Kopi Satu");
    current = MOVED;
    await answer(denied(502, "INTERNAL", "Gangguan."));
    await screen.findByText(/Belum pasti tersimpan/);
    expect(
      await screen.findByRole("button", { name: "Majukan Kopi Satu ke Follow up" }),
    ).toBeTruthy();
  });

  it("tersimpan belakangan, diulang, lalu pergi: disuruh memeriksa, bukan mengulang", async () => {
    let reply: () => Response | Promise<Response> = lost;
    const { router } = open({ "POST /api/v1/clients/k1/stage": () => reply() });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    const second = held();
    reply = second.reply;
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(writes()).toHaveLength(2));
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    await second.answer(denied(409, "STALE_VERSION", "Sudah diubah."));
    expect(await screen.findByText(/sudah berubah\. Periksa datanya dulu/)).toBeTruthy();
    expect(screen.queryByText(/belum disimpan|ulangi/)).toBeNull();
  });

  it("tersimpan belakangan saat kartu lain dimajukan: peringatannya tetap ada", async () => {
    let current = START;
    open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": lost,
      "POST /api/v1/clients/k2/stage": () => {
        current = MOVED;
        return ok({ version: 4 });
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(await advance("Toko Dua"));
    await screen.findByText("Toko Dua dipindahkan ke Kualifikasi.");
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
  });

  it("dua kartu sama-sama belum pasti: keduanya diperingatkan", async () => {
    open({ "POST /api/v1/clients/k1/stage": lost, "POST /api/v1/clients/k2/stage": lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(await advance("Toko Dua"));
    await waitFor(() => expect(screen.getAllByText(/Sepertinya belum tersimpan/)).toHaveLength(2));
  });

  it("tersimpan belakangan, lalu rinciannya ditutup: papannya menyusul", async () => {
    let current = START;
    open({ "GET /api/v1/crm/board": () => ok(current), "POST /api/v1/clients/k1/stage": lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(screen.getByRole("link", { name: "Kopi Satu" }));
    current = MOVED;
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
  });

  it("kartunya hilang dulu, lalu kembali di tahap baru: tahapnya disebut", async () => {
    let current = START;
    const { client } = open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = board({ "Klien Baru": { cards: [card("k2", "Toko Dua")] } });
        return lost();
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Kopi Satu" })).toBeNull());
    current = MOVED;
    await refresh(client);
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
  });
});

describe("pesan lama", () => {
  const refuse = {
    "POST /api/v1/clients/k1/stage": () => denied(422, "BUSINESS_RULE", "Ditolak."),
  };
  it("hilang begitu kartunya berubah lagi, tetapi bertahan bila tidak", async () => {
    let current = START;
    const { client } = open({ ...refuse, "GET /api/v1/crm/board": () => ok(current) });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByRole("alert");
    await refresh(client);
    expect(screen.getByRole("alert").textContent).toBe("Ditolak.");
    current = board({ "Klien Baru": { cards: [card("k1", "Kopi Satu", { version: 4 })] } });
    await refresh(client);
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("hilang saat kartu lain dimajukan, dan bertahan saat rincian klien lain dibuka", async () => {
    open({ ...refuse, "POST /api/v1/clients/k2/stage": () => ok({ version: 4 }) });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Ditolak.");
    await userEvent.click(screen.getByRole("link", { name: "Toko Dua" }));
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    expect(screen.getByText("Ditolak.")).toBeTruthy();
    await userEvent.click(await advance("Toko Dua"));
    await screen.findByText("Toko Dua dipindahkan ke Kualifikasi.");
    expect(screen.queryByText("Ditolak.")).toBeNull();
  });

  it("papannya gagal dimuat dulu: pesannya tetap hilang saat kartunya berubah sesudah itu", async () => {
    let load = () => ok(START);
    const { client } = open({
      "GET /api/v1/crm/board": () => load(),
      "POST /api/v1/clients/k1/stage": () => {
        load = () => denied(500, "INTERNAL", "Gangguan papan.");
        return denied(422, "BUSINESS_RULE", "Ditolak.");
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Gangguan papan/);
    load = () => ok(START);
    await userEvent.click(screen.getByRole("button", { name: /Coba lagi/ }));
    await advance("Kopi Satu");
    expect(screen.getByText("Ditolak.")).toBeTruthy();
    load = () => ok(MOVED);
    await refresh(client);
    await waitFor(() => expect(screen.queryByText("Ditolak.")).toBeNull());
  });

  it("bentrok dan papannya gagal dimuat: tidak menyebut data terbaru sudah dimuat", async () => {
    let load = () => ok(START);
    open({
      "GET /api/v1/crm/board": () => load(),
      "POST /api/v1/clients/k1/stage": () => {
        load = () => denied(500, "INTERNAL", "Gangguan papan.");
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Gangguan papan/);
    expect(screen.getByText(/^Kopi Satu: Klien ini sudah diubah\. Periksa tahapnya/)).toBeTruthy();
    expect(screen.queryByText(/sudah dimuat/)).toBeNull();
  });

  it("kartu yang hilang lalu kembali: pesannya hilang", async () => {
    let current = START;
    const { client } = open({
      "GET /api/v1/crm/board": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = board({ "Klien Baru": { cards: [card("k2", "Toko Dua")] } });
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Kopi Satu" })).toBeNull());
    expect(screen.getByRole("alert").textContent).toMatch(/^Kopi Satu: /);
    current = MOVED;
    await refresh(client);
    await screen.findByRole("link", { name: "Kopi Satu" });
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});

describe("selagi papan dimuat ulang sesudah gagal", () => {
  /** Penyimpanan ditolak, lalu pemuatan papannya tertahan. */
  async function waiting() {
    const { reply, answer } = held();
    let load: () => Response | Promise<Response> = () => ok(START);
    const app = open({
      "GET /api/v1/crm/board": () => load(),
      "POST /api/v1/clients/k1/stage": () => {
        load = reply;
        return denied(500, "INTERNAL", "Gangguan.");
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(calls("/crm/board")).toHaveLength(2));
    return {
      ...app,
      answer,
      reload: (next: typeof load) => {
        load = next;
      },
    };
  }

  it("alasannya sudah tampil, dan tombolnya belum aktif", async () => {
    const { answer } = await waiting();
    expect(await screen.findByText(/Belum pasti tersimpan/)).toBeTruthy();
    expect((await advance("Toko Dua")).disabled).toBe(true);
    await answer(ok(START));
    await screen.findByText(/Sepertinya belum tersimpan/);
    expect((await advance("Toko Dua")).disabled).toBe(false);
  });

  it("pengguna pergi: tetap diberi tahu", async () => {
    const { router, answer } = await waiting();
    await act(() => router.navigate("/app"));
    await screen.findByRole("heading", { name: /Selamat datang/ });
    await answer(ok(START));
    expect(await screen.findByText(/Belum pasti tersimpan\. Periksa data/)).toBeTruthy();
  });

  it("izinnya berubah: hasil lama tidak disampaikan", async () => {
    const { become, answer, reload } = await waiting();
    reload(() => ok(START));
    await become("u1", ["clients.read"]);
    await answer(ok(START));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByText(/tersimpan/)).toBeNull();
  });
});
