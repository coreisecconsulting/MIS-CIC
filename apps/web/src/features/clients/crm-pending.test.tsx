import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  advance,
  board,
  calls,
  card,
  held,
  NEXT,
  OPERATIONS,
  ok,
  open,
  START,
  writes,
} from "../../../test/crm-board";
import { answerWhileLeaving } from "../../../test/leave-screen";
import { denied, type Replies } from "../../../test/render-app";

/**
 * Catatan tombol Maju hidup lebih lama daripada halaman CRM (TD-14 dan TD-15). Papan yang dibuka lagi
 * adalah komponen baru, jadi setiap test di sini benar-benar meninggalkan halamannya.
 */
const STAGE = "POST /api/v1/clients/k1/stage";
const BOARD = "GET /api/v1/crm/board";
const FOLLOW_UP = { key: "follow_up", label: "Follow up" };
const toko = card("k2", "Toko Dua");
const MOVED = board({
  "Klien Baru": {
    cards: [card("k1", "Kopi Satu", { version: 4, stage: NEXT, next: FOLLOW_UP }), toko],
  },
});
const lost = () => Promise.reject(new TypeError("putus"));
const broken = () => denied(500, "INTERNAL", "Gangguan.");
type App = ReturnType<typeof open>;

const home = () => screen.queryByRole("heading", { name: /Selamat datang/ });
/** Selesai sesudah isi papan dibuang dari cache, supaya yang dibuka lagi benar-benar dibaca ulang. */
const leave = async ({ router, cached }: Pick<App, "router" | "cached">) => {
  await act(() => router.navigate("/app"));
  await waitFor(() => expect(home()).toBeTruthy());
  await waitFor(() => expect(cached()).not.toContain('"columns"'));
};
const back = async ({ router }: Pick<App, "router">) => {
  await act(() => router.navigate("/app/crm"));
  await screen.findByRole("link", { name: "Toko Dua" });
};
const button = (name: string) => screen.findByRole<HTMLButtonElement>("button", { name });
const again = () => button("Majukan Kopi Satu ke Follow up");
const told = () => screen.queryAllByText(/^Belum pasti tersimpan\. Periksa data kliennya dulu/);
const waitingNote = () => screen.queryByText(/masih menunggu jawaban server/);
/** Penanganan klik yang dipasang React, untuk melewati tombol yang nonaktif atau sudah diganti. */
function handlerOf(target: HTMLElement): () => void {
  const props = Object.entries(target).find(([key]) => key.startsWith("__reactProps"))?.[1];
  return (props as { onClick: () => void }).onClick;
}
/** Waktu yang cukup untuk semua pekerjaan yang tersisa, untuk memastikan sesuatu tidak terjadi. */
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));

/** Menekan Maju, dan menahan jawabannya. `setBoard` mengganti isi papan di server. */
async function pressed(extra: Replies = {}) {
  const { reply, answer } = held();
  let current: () => Response | Promise<Response> = () => ok(START);
  let stage: () => Promise<Response> = reply;
  const app = open({ [BOARD]: () => current(), [STAGE]: () => stage(), ...extra });
  await userEvent.click(await advance("Kopi Satu"));
  await waitFor(() => expect(writes()).toHaveLength(1));
  const setBoard = (next: unknown) => {
    current = () => ok(next);
  };
  return {
    ...app,
    answer,
    setBoard,
    nextStage: (next: typeof stage) => {
      stage = next;
    },
    loadBoard: (next: typeof current) => {
      current = next;
    },
  };
}

it("jawaban gagal tepat saat Beranda tampil: tetap diberi tahu", async () => {
  const { router, answer } = await pressed();
  await answerWhileLeaving(router, () => answer(broken()));
  await waitFor(() => expect(told()).toHaveLength(1));
});

describe("peringatan yang sudah tampil, lalu papan ditutup", () => {
  it("diberi tahu satu kali, dan peringatannya ada lagi saat papan dibuka", async () => {
    const app = open({ [STAGE]: lost, [BOARD]: () => ok(START) });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await leave(app);
    await waitFor(() => expect(told()).toHaveLength(1));
    await back(app);
    expect(await screen.findByText(/Sepertinya belum tersimpan/)).toBeTruthy();
    expect(writes()).toHaveLength(1);
  });

  it("ditutup kedua kalinya: tidak diberi tahu lagi, dan yang belum pasti tetap ada", async () => {
    const app = open({ [STAGE]: lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await leave(app);
    await waitFor(() => expect(told()).toHaveLength(1));
    await back(app);
    // Pemberitahuan yang sama tidak dibuat ulang, jadi hilang menurut waktu pertamanya (5 detik).
    const first = told()[0];
    await leave(app);
    await quiet();
    expect(told()[0]).toBe(first);
    await back(app);
    expect(await screen.findByText(/Sepertinya belum tersimpan/)).toBeTruthy();
  });

  it("ternyata tersimpan: tahapnya disebut saat kembali, lalu dilepas sesudah itu", async () => {
    let current = START;
    const app = open({ [STAGE]: lost, [BOARD]: () => ok(current) });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await leave(app);
    current = MOVED;
    await back(app);
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
    await leave(app);
    await back(app);
    await again();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("papan dibuka lalu ditutup sebelum sempat tampil: peringatannya tidak ikut hilang", async () => {
    let load: () => Response | Promise<Response> = () => ok(START);
    const app = open({
      [BOARD]: () => load(),
      [STAGE]: () => {
        load = () => ok(MOVED);
        return lost();
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/sekarang di tahap Kualifikasi/);
    await leave(app);
    await waitFor(() => expect(told()).toHaveLength(1));
    load = held().reply;
    await act(() => app.router.navigate("/app/crm"));
    await screen.findByRole("heading", { name: "CRM" });
    await leave(app);
    load = () => ok(MOVED);
    await back(app);
    expect(await screen.findByText(/sekarang di tahap Kualifikasi/)).toBeTruthy();
  });

  it("dua kartu belum pasti: satu pemberitahuan, dan keduanya tetap diperingatkan", async () => {
    const app = open({ [STAGE]: lost, "POST /api/v1/clients/k2/stage": lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(await advance("Toko Dua"));
    await waitFor(() => expect(screen.getAllByText(/Sepertinya belum tersimpan/)).toHaveLength(2));
    await leave(app);
    await waitFor(() => expect(told()).toHaveLength(1));
    await back(app);
    await waitFor(() => expect(screen.getAllByText(/Sepertinya belum tersimpan/)).toHaveLength(2));
  });

  it("penolakan yang sudah pasti tidak disampaikan lagi dan tidak dibawa", async () => {
    const app = open({ [STAGE]: () => denied(422, "BUSINESS_RULE", "Ditolak.") });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText("Ditolak.");
    await waitFor(async () => expect((await advance("Kopi Satu")).disabled).toBe(false));
    await leave(app);
    await quiet();
    expect(screen.queryByText(/belum disimpan|Ditolak/)).toBeNull();
    await back(app);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("kembali ke papan selagi jawabannya ditunggu", () => {
  /** Tersimpan di server, jawabannya belum datang, dan papan sudah dibuka lagi. */
  async function returned() {
    const app = await pressed();
    app.setBoard(MOVED);
    await leave(app);
    await back(app);
    return app;
  }

  it("semua tombol Maju nonaktif dengan penjelasan, dan tidak ada yang terkirim lagi", async () => {
    const { answer } = await returned();
    expect((await again()).disabled).toBe(true);
    expect((await advance("Toko Dua")).disabled).toBe(true);
    expect(waitingNote()?.textContent).toMatch(/^Kopi Satu: perpindahan ke Kualifikasi/);
    await userEvent.click(await again());
    await userEvent.click(await advance("Toko Dua"));
    expect(calls("/stage")).toHaveLength(1);
    await answer(ok({ version: 4 }));
    await waitFor(async () => expect((await again()).disabled).toBe(false));
    expect(waitingNote()).toBeNull();
    expect(screen.getAllByText("Kopi Satu dipindahkan ke Kualifikasi.")).toHaveLength(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(calls("/stage")).toHaveLength(1);
  });

  it("penjaganya di penanganannya, bukan hanya di tombolnya", async () => {
    await returned();
    const target = await again();
    // Tombol yang nonaktif tidak meneruskan klik, jadi atributnya dilepas dulu.
    const press = handlerOf(target);
    await act(async () => press());
    await act(async () => press());
    await quiet();
    expect(calls("/stage")).toHaveLength(1);
  });

  it("dua klik di saat yang sama hanya mengirim satu kali", async () => {
    const { reply } = held();
    open({ [STAGE]: reply });
    const target = await advance("Kopi Satu");
    act(() => {
      target.click();
      target.click();
    });
    await quiet();
    expect(calls("/stage")).toHaveLength(1);
  });

  it.each([
    ["gagal", broken],
    ["bentrok", () => denied(409, "STALE_VERSION", "Sudah diubah.")],
  ])("lalu %s: kartunya menyebut tahap sekarang, tanpa ajakan mengulang", async (_, reply) => {
    const { answer } = await returned();
    await answer(reply());
    const alert = await screen.findByText(/sekarang di tahap Kualifikasi/);
    expect(alert.textContent).not.toMatch(/coba lagi|ulangi/i);
    expect((await again()).disabled).toBe(false);
    expect(calls("/stage")).toHaveLength(1);
  });

  it("tombol baru aktif sesudah papan yang dibaca sesudah jawabannya", async () => {
    const app = await returned();
    const { reply, answer: answerBoard } = held();
    app.loadBoard(reply);
    await app.answer(broken());
    await quiet();
    expect((await again()).disabled).toBe(true);
    await answerBoard(ok(MOVED));
    await waitFor(async () => expect((await again()).disabled).toBe(false));
  });

  it("koneksi terputus: tombol baru aktif sesudah papannya terbaca lagi", async () => {
    const app = await returned();
    act(() => onlineManager.setOnline(false));
    try {
      await app.answer(broken());
      await quiet();
      expect((await again()).disabled).toBe(true);
      expect(waitingNote()).toBeTruthy();
    } finally {
      act(() => onlineManager.setOnline(true));
    }
    await waitFor(async () => expect((await again()).disabled).toBe(false));
  });

  it("papan yang mulai dibaca sebelum jawabannya tidak dipakai", async () => {
    const app = await pressed();
    await leave(app);
    const early = held();
    app.loadBoard(early.reply);
    await act(() => app.router.navigate("/app/crm"));
    await waitFor(() => expect(calls("/crm/board")).toHaveLength(2));
    app.setBoard(MOVED);
    await app.answer(ok({ version: 4 }));
    // Berisi tahap lama, dan baru sampai sesudah papan yang benar diminta.
    await early.answer(ok(START));
    expect((await again()).disabled).toBe(false);
    expect(calls("/crm/board")).toHaveLength(3);
  });
});

describe("akun, izin, atau sesi berganti", () => {
  it.each([
    ["izin", "u1", ["clients.read"]],
    ["akun", "u2", OPERATIONS],
  ])("%s berganti saat menunggu: jawabannya tidak menampilkan apa pun", async (_, id, grants) => {
    const app = await pressed();
    await leave(app);
    await app.become(id, grants);
    expect(app.cached()).not.toContain("Kopi Satu");
    await app.answer(broken());
    await quiet();
    expect(app.cached()).not.toContain("Kopi Satu");
    expect(screen.queryByText(/Kopi Satu|tersimpan/)).toBeNull();
  });

  it("akun berganti lalu kembali: jawaban lama tidak menghidupkan catatannya", async () => {
    const app = await pressed();
    await leave(app);
    await app.become("u2", OPERATIONS);
    await app.become("u1", OPERATIONS);
    await app.answer(broken());
    await quiet();
    expect(told()).toHaveLength(0);
    await back(app);
    expect((await advance("Kopi Satu")).disabled).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(waitingNote()).toBeNull();
  });

  it.each([
    ["gagal", broken],
    ["berhasil", () => ok({ version: 4 })],
  ])("jawaban lama %s tidak menyentuh perpindahan baru sesudah masuk lagi", async (_, reply) => {
    const second = held();
    const app = await pressed();
    await leave(app);
    await app.become("u2", OPERATIONS);
    await app.become("u1", OPERATIONS);
    app.nextStage(second.reply);
    await back(app);
    await userEvent.click(await advance("Kopi Satu"));
    await waitFor(() => expect(writes()).toHaveLength(2));
    await app.answer(reply());
    await quiet();
    expect((await advance("Kopi Satu")).disabled).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/dipindahkan ke/)).toBeNull();
    await second.answer(ok({ version: 4 }));
    await screen.findByText("Kopi Satu dipindahkan ke Kualifikasi.");
  });

  it("klik dari papan akun lama tidak meninggalkan catatan dan tidak mengirim apa pun", async () => {
    const app = open();
    const press = handlerOf(await advance("Kopi Satu"));
    await app.become("u2", OPERATIONS);
    act(() => {
      press();
    });
    expect(app.client.getQueryCache().findAll({ queryKey: ["clients", "board-moves"] })).toEqual(
      [],
    );
    await quiet();
    expect(calls("/stage")).toHaveLength(0);
  });

  it("peringatan akun lama tidak ada di papan akun baru", async () => {
    const app = open({ [STAGE]: lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await app.become("u2", OPERATIONS);
    await advance("Kopi Satu");
    await quiet();
    expect(screen.queryByText(/tersimpan/)).toBeNull();
  });

  it("keluar: cache tidak menyisakan nama klien", async () => {
    const app = open({ [STAGE]: lost });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await leave(app);
    expect(app.cached()).toContain("Kopi Satu");
    act(() => app.client.clear());
    expect(app.cached()).not.toContain("Kopi Satu");
  });
});

describe("peringatan yang sudah usang", () => {
  const GONE = board({ "Klien Baru": { cards: [toko] } });

  it("kartunya tidak di papan: pengguna bisa menyatakan sudah diperiksa", async () => {
    let current = START;
    const app = open({
      [BOARD]: () => ok(current),
      [STAGE]: () => {
        current = GONE;
        return lost();
      },
    });
    await userEvent.click(await advance("Kopi Satu"));
    await leave(app);
    await back(app);
    await screen.findByText(/^Kopi Satu: Belum pasti tersimpan/);
    await userEvent.click(await button("Kopi Satu sudah diperiksa"));
    expect(screen.queryByText(/Kopi Satu/)).toBeNull();
    await leave(app);
    await back(app);
    expect(screen.queryByText(/Kopi Satu/)).toBeNull();
  });

  it("berhasil dipindahkan dari rinciannya: peringatan di papan hilang", async () => {
    let current = START;
    let reply: () => Response | Promise<Response> = lost;
    const app = open({
      [BOARD]: () => ok(current),
      [STAGE]: () => reply(),
      "GET /api/v1/clients/k1": () => ok({ id: "k1", version: 3, groups: {} }),
      "GET /api/v1/clients/k1/stages": () =>
        ok({ version: 3, history: [], moves: [{ ...NEXT, kind: "advance", needsReason: false }] }),
    });
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(screen.getByRole("link", { name: "Kopi Satu" }));
    await userEvent.selectOptions(await screen.findByLabelText("Pindahkan ke"), NEXT.key);
    reply = () => {
      current = MOVED;
      return ok({ version: 4 });
    };
    await userEvent.click(screen.getByRole("button", { name: "Pindahkan" }));
    await screen.findByText("Klien dipindahkan ke Kualifikasi.");
    await waitFor(() =>
      expect(screen.queryByText(/tersimpan karena|sekarang di tahap/)).toBeNull(),
    );
    await leave(app);
    await quiet();
    expect(told()).toHaveLength(0);
  });

  it("berhasil diarsipkan dari rinciannya: tidak disebut lagi di papan", async () => {
    let current = START;
    const app = open(
      {
        [BOARD]: () => ok(current),
        [STAGE]: lost,
        "GET /api/v1/clients/k1": () => ok({ id: "k1", version: 3, groups: {} }),
        "GET /api/v1/clients/k1/stages": () => ok({ version: 3, history: [], moves: [] }),
        "POST /api/v1/clients/k1/archive": () => {
          current = GONE;
          return ok({ version: 4 });
        },
      },
      [...OPERATIONS, "clients.archive"],
    );
    await userEvent.click(await advance("Kopi Satu"));
    await screen.findByText(/Sepertinya belum tersimpan/);
    await userEvent.click(screen.getByRole("link", { name: "Kopi Satu" }));
    await userEvent.click(await button("Arsipkan"));
    const dialog = await screen.findByRole("dialog", { name: /^Arsipkan / });
    await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    await screen.findByText("Klien diarsipkan.");
    await waitFor(() => expect(screen.queryByText(/^Kopi Satu/)).toBeNull());
    await leave(app);
    await quiet();
    expect(told()).toHaveLength(0);
  });
});
