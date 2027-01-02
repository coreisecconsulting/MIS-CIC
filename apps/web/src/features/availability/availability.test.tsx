import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const PATH = "/api/v1/me/availability";
const shift = (number: number, changes = {}) => ({
  id: `shift-${number}`,
  name: `Shift ${number}`,
  startMinute: 300 + number * 120,
  endMinute: 420 + number * 120,
  weekdays: [1, 2, 3, 4, 5, 6, 7],
  isActive: true,
  version: 1,
  ...changes,
});
const LEAVE = {
  id: "cuti-1",
  kind: "unavailable",
  startsOn: "2099-01-20",
  endsOn: "2099-01-22",
  shiftId: null,
};
const schedule = (changes = {}) => ({
  version: 1,
  timeZone: "WIB",
  weekly: [{ weekday: 2, shiftId: "shift-2" }],
  exceptions: [] as unknown[],
  shifts: [shift(1), shift(2), shift(3, { weekdays: [1, 2, 3, 4] }), shift(4, { isActive: false })],
  ...changes,
});
const open = (data: () => ReturnType<typeof schedule>, replies: Replies = {}) =>
  openApp("/app/jadwal-saya", {
    ...signedIn("scheduling.respond:own"),
    [`GET ${PATH}`]: () => Response.json({ data: data() }),
    ...replies,
  });
const day = async (name: string) => within(await screen.findByRole("group", { name }));
const box = async (name: string, label: RegExp) =>
  (await day(name)).getByRole<HTMLInputElement>("checkbox", { name: label });
/** Isi terakhir yang dikirim dengan metode ini. */
const sent = (method: string) => {
  const call = vi.mocked(fetch).mock.calls.findLast(([, init]) => init?.method === method);
  return JSON.parse(String(call?.[1]?.body));
};
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Simpan jadwal" });

describe("akses", () => {
  it("tanpa izinnya, halaman tertutup dan menunya tidak ada", async () => {
    openApp("/app/jadwal-saya", signedIn("projects.read:assigned"));
    expect(await screen.findByText("Tidak punya akses")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Jadwal Saya" })).toBeNull();
  });

  it("tanpa profil yang aktif, menjelaskan langkahnya", async () => {
    open(schedule, { [`GET ${PATH}`]: () => denied(404, "NOT_FOUND", "Tidak ada.") });
    expect(await screen.findByText(/belum punya profil konsultan yang aktif/)).toBeTruthy();
  });
});

describe("jadwal mingguan", () => {
  it("menyimpan seluruh kotak dengan versinya, lalu memakai versi terbaru", async () => {
    const user = userEvent.setup();
    let saved = schedule();
    open(() => saved, {
      [`PUT ${PATH}/weekly`]: () => {
        saved = schedule({ version: 2, weekly: sent("PUT").cells });
        return Response.json({ data: { version: 2 } });
      },
    });
    expect((await box("Selasa", /Shift 2/)).checked).toBe(true);
    expect(saveButton().disabled).toBe(true);
    await user.click(await box("Kamis", /Shift 1/));
    await user.click(saveButton());
    expect(await screen.findByText("Jadwal mingguan disimpan.")).toBeTruthy();
    expect(sent("PUT")).toEqual({
      version: 1,
      cells: [
        { weekday: 2, shiftId: "shift-2" },
        { weekday: 4, shiftId: "shift-1" },
      ],
    });
    await waitFor(() => expect(saveButton().disabled).toBe(true));
    await user.click(await box("Kamis", /Shift 1/));
    await user.click(saveButton());
    expect(sent("PUT").version).toBe(2);
  });

  it("shift nonaktif tidak tampil, dan zona lain menulis WIB-nya", async () => {
    open(() => schedule({ timeZone: "WITA" }));
    expect(await box("Senin", /08.00–10.00 WITA \(07.00–09.00 WIB\)/)).toBeTruthy();
    expect(screen.queryByText("Shift 4")).toBeNull();
  });

  it("menyalin ke hari lain mengganti isinya dan melewati shift yang tidak berlaku", async () => {
    const user = userEvent.setup();
    open(() =>
      schedule({
        weekly: [
          { weekday: 2, shiftId: "shift-2" },
          { weekday: 2, shiftId: "shift-3" },
          { weekday: 5, shiftId: "shift-1" },
        ],
      }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Salin jadwal Selasa ke hari lain" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.queryByRole("checkbox", { name: "Selasa" })).toBeNull();
    await user.click(dialog.getByRole("checkbox", { name: "Kamis" }));
    await user.click(dialog.getByRole("checkbox", { name: "Jumat" }));
    await user.click(dialog.getByRole("button", { name: "Salin" }));
    expect((await box("Kamis", /Shift 3/)).checked).toBe(true);
    expect((await box("Jumat", /Shift 2/)).checked).toBe(true);
    expect((await box("Jumat", /Shift 1/)).checked).toBe(false);
    expect((await day("Jumat")).queryByRole("checkbox", { name: /Shift 3/ })).toBeNull();
  });

  it("bila diubah di tempat lain, memuat yang terbaru dan menjelaskannya", async () => {
    const user = userEvent.setup();
    let saved = schedule();
    open(() => saved, {
      [`PUT ${PATH}/weekly`]: () => {
        saved = schedule({ version: 5, weekly: [{ weekday: 7, shiftId: "shift-1" }] });
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await user.click(await box("Kamis", /Shift 1/));
    await user.click(saveButton());
    expect(await screen.findByText(/baru saja diubah di tempat lain/)).toBeTruthy();
    await waitFor(async () => expect((await box("Minggu", /Shift 1/)).checked).toBe(true));
    expect((await box("Kamis", /Shift 1/)).checked).toBe(false);
  });

  it("kegagalan lain mempertahankan isian", async () => {
    const user = userEvent.setup();
    open(schedule, { [`PUT ${PATH}/weekly`]: () => denied(500, "INTERNAL", "Gagal menyimpan.") });
    await user.click(await box("Kamis", /Shift 1/));
    await user.click(saveButton());
    expect(await screen.findByText("Gagal menyimpan.")).toBeTruthy();
    expect((await box("Kamis", /Shift 1/)).checked).toBe(true);
  });
});

describe("cuti dan buka khusus", () => {
  const add = async (user: ReturnType<typeof userEvent.setup>, from: string, to: string) => {
    await user.click(await screen.findByRole("button", { name: "Tambah tanggal" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText("Mulai"), from);
    await user.type(dialog.getByLabelText("Sampai"), to);
    await user.click(dialog.getByRole("button", { name: "Simpan" }));
    return dialog;
  };

  it("menambah cuti sepanjang hari, lalu mencabutnya", async () => {
    const user = userEvent.setup();
    let exceptions: unknown[] = [];
    open(() => schedule({ exceptions }), {
      [`POST ${PATH}/exceptions`]: () => {
        exceptions = [LEAVE];
        return Response.json({ data: LEAVE }, { status: 201 });
      },
      [`DELETE ${PATH}/exceptions/cuti-1`]: () => {
        exceptions = [];
        return new Response(null, { status: 204 });
      },
    });
    await add(user, "2099-01-20", "2099-01-22");
    expect(await screen.findByText("Cuti disimpan.")).toBeTruthy();
    expect(sent("POST")).toEqual({
      kind: "unavailable",
      startsOn: "2099-01-20",
      endsOn: "2099-01-22",
    });
    await user.click(await screen.findByRole("button", { name: /^Cabut cuti/ }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cabut" }));
    expect(await screen.findByText("Cuti dicabut.")).toBeTruthy();
    expect(await screen.findByText("Belum ada tanggal khusus mulai hari ini.")).toBeTruthy();
  });

  it("menolak tanggal terbalik sebelum dikirim, dan menaruh penolakan server di isiannya", async () => {
    const user = userEvent.setup();
    const post = vi.fn(() =>
      denied(400, "VALIDATION_FAILED", "Periksa.", { startsOn: "Sudah tercatat." }),
    );
    open(schedule, { [`POST ${PATH}/exceptions`]: post });
    const dialog = await add(user, "2099-01-22", "2099-01-20");
    expect(
      await dialog.findByText("Tanggal selesai tidak boleh sebelum tanggal mulai."),
    ).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    await user.clear(dialog.getByLabelText("Sampai"));
    await user.type(dialog.getByLabelText("Sampai"), "2099-01-22");
    await user.click(dialog.getByRole("button", { name: "Simpan" }));
    expect(await dialog.findByText("Sudah tercatat.")).toBeTruthy();
  });
});
