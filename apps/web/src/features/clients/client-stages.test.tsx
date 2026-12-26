import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies } from "../../../test/render-app";

const OPERATIONS = ["clients.read", "clients.crm.manage", "clients.notes.read"];
const NO_FOLLOW_UPS = {
  marker: { status: "never", dueOn: null },
  today: "2026-12-26",
  active: null,
  history: [],
};
const ok = (data: unknown) => Response.json({ data });
const detail = (id: string, name: string) => ({
  id,
  version: 3,
  groups: {
    summary: { businessName: name, sector: null },
    origin: {
      code: "CIC-C-0001",
      stage: { key: "follow_up", label: "Follow up" },
      status: "prospect",
      createdBy: "Alya",
      createdAt: "2026-12-25T01:00:00.000Z",
      updatedAt: "2026-12-25T01:00:00.000Z",
      archivedAt: null,
    },
  },
});
const move = (key: string, label: string, kind: string, needsReason: boolean) => ({
  key,
  label,
  kind,
  needsReason,
});
const MOVES = [
  move("lead_in", "Lead masuk", "back", true),
  move("initial_consultation", "Konsultasi awal", "advance", false),
  move("lost", "Tidak lanjut", "lose", true),
];
const entry = (id: string, reason?: string | null) => ({
  id,
  from: { key: "lead_in", label: "Lead masuk" },
  to: { key: "follow_up", label: "Follow up" },
  changedBy: "Eka",
  changedAt: "2026-12-25T02:00:00.000Z",
  ...(reason === undefined ? {} : { reason }),
});
const stages = (changes: Record<string, unknown> = {}) => ({
  version: 3,
  history: [entry("h2", "Alasan contoh")],
  moves: MOVES,
  ...changes,
});

function open(extra: Replies = {}, permissions = OPERATIONS) {
  const client = createQueryClient();
  let user = meData("u1", "Alya", permissions);
  const router = openApp(
    "/app/klien/k1",
    {
      "GET /api/v1/me": () => ok(user),
      "POST /api/v1/clients/search": () =>
        Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 }, stageCounts: [] }),
      "GET /api/v1/clients/filter-options": () =>
        ok({ stages: [], sectors: [], sources: [], pics: [] }),
      "GET /api/v1/regions/provinces": () => ok([]),
      "GET /api/v1/clients/k1": () => ok(detail("k1", "Usaha Satu")),
      "GET /api/v1/clients/k2": () => ok(detail("k2", "Usaha Dua")),
      "GET /api/v1/clients/k1/stages": () => ok(stages()),
      "GET /api/v1/clients/k2/stages": () => ok(stages({ history: [] })),
      "POST /api/v1/clients/k1/stage": () => ok({ version: 4 }),
      "GET /api/v1/clients/k1/followups": () => ok(NO_FOLLOW_UPS),
      "GET /api/v1/clients/k2/followups": () => ok(NO_FOLLOW_UPS),
      ...extra,
    },
    client,
  );
  const become = async (id: string, next: string[]) => {
    user = meData(id, "Alya", next);
    await act(async () => {
      await client.invalidateQueries({ queryKey: ["me"] });
    });
  };
  return { client, router, become };
}
const writes = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => String(url).endsWith("/stage"))
    .map(([url, init]) => ({
      url,
      body: JSON.parse(String(init?.body)),
      actor: new Headers(init?.headers).get("X-Expected-Actor"),
    }));
const choose = async (key: string) =>
  userEvent.selectOptions(await screen.findByLabelText("Pindahkan ke"), key);
const press = (name = "Pindahkan") => userEvent.click(screen.getByRole("button", { name }));
async function writeReason(text: string) {
  await userEvent.click(screen.getByLabelText("Alasan"));
  await userEvent.paste(text);
}
function held() {
  let finish: (response: Response) => void = () => {};
  return {
    reply: () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
    answer: (response: Response) => act(async () => finish(response)),
  };
}

describe("memindahkan tahap", () => {
  it("menawarkan persis tujuan dari server, dan mengirim versinya", async () => {
    let current = stages();
    open({
      "GET /api/v1/clients/k1/stages": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = stages({ version: 4, moves: [] });
        return ok({ version: 4 });
      },
    });
    const select = await screen.findByLabelText("Pindahkan ke");
    expect(
      within(select)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "Pilih tahap",
      "Lead masuk (mundur)",
      "Konsultasi awal (tahap berikutnya)",
      "Tidak lanjut",
    ]);
    await choose("initial_consultation");
    expect(screen.queryByLabelText("Alasan")).toBeNull();
    await press();
    // Di dekat tombolnya, bukan di atas panel yang panjang.
    const section = screen.getByRole("region", { name: "Tahap klien" });
    expect(await within(section).findByText("Klien dipindahkan ke Konsultasi awal.")).toBeTruthy();
    expect(writes()).toEqual([
      {
        url: "/api/v1/clients/k1/stage",
        body: { version: 3, to: "initial_consultation" },
        actor: "u1",
      },
    ]);
    await waitFor(() => expect(screen.queryByLabelText("Pindahkan ke")).toBeNull());
  });

  it("alasan diminta sebelum dikirim, dengan peringatan soal data keuangan", async () => {
    open();
    await choose("lead_in");
    expect(screen.getByText(/Jangan menulis omzet/)).toBeTruthy();
    await press();
    expect(await screen.findByText("Tulis alasannya.")).toBeTruthy();
    expect(writes()).toEqual([]);
    await writeReason("Data belum lengkap");
    await press();
    await waitFor(() =>
      expect(writes()[0]?.body).toEqual({
        version: 3,
        to: "lead_in",
        reason: "Data belum lengkap",
      }),
    );
  });

  it("Tidak lanjut dikonfirmasi; membatalkan tidak mengirim apa pun", async () => {
    open();
    await choose("lost");
    await writeReason("Belum siap");
    await press();
    const dialog = screen.getByRole("dialog", { name: "Pindahkan ke Tidak lanjut?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Batal" }));
    expect(writes()).toEqual([]);
    await press();
    await userEvent.click(
      within(screen.getByRole("dialog", { name: /Tidak lanjut/ })).getByRole("button", {
        name: "Pindahkan",
      }),
    );
    expect(await screen.findByText("Klien dipindahkan ke Tidak lanjut.")).toBeTruthy();
    expect(writes()).toHaveLength(1);
  });

  it("bentrok: dijelaskan, alasannya tetap ada, dan versi terbaru dipakai berikutnya", async () => {
    let current = stages();
    let refuse = true;
    open({
      "GET /api/v1/clients/k1/stages": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        if (!refuse) return ok({ version: 9 });
        refuse = false;
        current = stages({ version: 8 });
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await choose("lead_in");
    await writeReason("Data belum lengkap");
    await press();
    expect(await screen.findByText(/sudah diubah orang lain/)).toBeTruthy();
    expect((screen.getByLabelText("Alasan") as HTMLTextAreaElement).value).toBe(
      "Data belum lengkap",
    );
    await press();
    await waitFor(() => expect(writes()).toHaveLength(2));
    expect(writes()[1]?.body.version).toBe(8);
  });

  it("tujuan yang tidak berlaku lagi sesudah dimuat ulang tidak bisa terkirim", async () => {
    let current = stages();
    open({
      "GET /api/v1/clients/k1/stages": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        current = stages({ version: 8, moves: [move("lost", "Tidak lanjut", "lose", true)] });
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await choose("initial_consultation");
    await press();
    await screen.findByText(/sudah diubah orang lain/);
    await waitFor(() =>
      expect(screen.queryByRole("option", { name: /Konsultasi awal/ })).toBeNull(),
    );
    await press();
    expect(await screen.findByText("Pilih tahap tujuannya.")).toBeTruthy();
    expect(writes()).toHaveLength(1);
  });

  it("bentrok yang menghabiskan semua tujuan tetap dijelaskan", async () => {
    let current = stages();
    open({
      "GET /api/v1/clients/k1/stages": () => ok(current),
      "POST /api/v1/clients/k1/stage": () => {
        // Misalnya klien baru saja diarsipkan orang lain.
        current = stages({ version: 8, moves: [], history: [entry("h3"), entry("h2")] });
        return denied(409, "STALE_VERSION", "Sudah diubah.");
      },
    });
    await choose("initial_consultation");
    await press();
    await waitFor(() => expect(screen.queryByLabelText("Pindahkan ke")).toBeNull());
    const section = screen.getByRole("region", { name: "Tahap klien" });
    expect(within(section).getByRole("alert").textContent).toMatch(/sudah diubah orang lain/);
    expect(screen.queryByText(/dipindahkan ke/)).toBeNull();
  });

  it.each(["GET /api/v1/clients/k1/stages", "GET /api/v1/clients/k1"])(
    "gangguan sementara di %s tidak menghapus alasan yang sudah ditulis",
    async (broken) => {
      let fail = false;
      const reply = () =>
        fail
          ? denied(500, "INTERNAL", "Gangguan.")
          : ok(broken.endsWith("stages") ? stages() : detail("k1", "Usaha Satu"));
      open({
        [broken]: reply,
        "POST /api/v1/clients/k1/stage": () => {
          fail = true;
          return denied(500, "INTERNAL", "Gagal menyimpan.");
        },
      });
      await choose("lead_in");
      await writeReason("Data belum lengkap");
      await press();
      const retry = await screen.findByRole("button", { name: /Coba lagi/ });
      fail = false;
      await userEvent.click(retry);
      const reason = await screen.findByLabelText<HTMLTextAreaElement>("Alasan");
      expect(reason.value).toBe("Data belum lengkap");
      expect((screen.getByLabelText("Pindahkan ke") as HTMLSelectElement).value).toBe("lead_in");
    },
  );

  it("berhasil sesudah pindah ke klien lain: disampaikan, tanpa menempel di klien itu", async () => {
    const { reply, answer } = held();
    const { router } = open({ "POST /api/v1/clients/k1/stage": reply });
    await choose("initial_consultation");
    await press();
    await waitFor(() => expect(writes()).toHaveLength(1));
    await act(() => router.navigate("/app/klien/k2"));
    await screen.findByRole("heading", { name: "Usaha Dua" });
    await answer(ok({ version: 4 }));
    expect(await screen.findByText("Klien dipindahkan ke Konsultasi awal.")).toBeTruthy();
    const section = screen.getByRole("region", { name: "Tahap klien" });
    expect(within(section).queryByRole("status")).toBeNull();
  });

  it("alasan yang ditolak server ditandai di isiannya", async () => {
    open({
      "POST /api/v1/clients/k1/stage": () =>
        denied(400, "VALIDATION_FAILED", "Periksa isian.", { reason: "Ada karakter tersembunyi." }),
    });
    await choose("lead_in");
    await writeReason("Data belum lengkap");
    await press();
    expect(await screen.findByText("Ada karakter tersembunyi.")).toBeTruthy();
    expect(screen.getByLabelText("Alasan").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("riwayat", () => {
  it("menampilkan perpindahan dan alasannya", async () => {
    open();
    expect(await screen.findByText("Lead masuk → Follow up")).toBeTruthy();
    expect(screen.getByText("Alasan contoh")).toBeTruthy();
  });

  it("QA: tanpa formulir pindah dan tanpa alasan", async () => {
    open(
      { "GET /api/v1/clients/k1/stages": () => ok(stages({ history: [entry("h2")], moves: [] })) },
      ["clients.read"],
    );
    expect(await screen.findByText("Lead masuk → Follow up")).toBeTruthy();
    expect(screen.queryByLabelText("Pindahkan ke")).toBeNull();
    expect(screen.queryByText("Alasan contoh")).toBeNull();
  });

  it("gagal memuat riwayat tidak menutup rincian klien", async () => {
    open({ "GET /api/v1/clients/k1/stages": () => denied(500, "INTERNAL", "Gangguan.") });
    expect(await screen.findByText(/Gangguan/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Usaha Satu" })).toBeTruthy();
  });
});

describe("akun, izin, atau klien berganti di tengah jalan", () => {
  it("akun berganti: alasan yang ditulis dan hasilnya tidak tampil di akun baru", async () => {
    const { reply, answer } = held();
    const { become } = open({ "POST /api/v1/clients/k1/stage": reply });
    await choose("lead_in");
    await writeReason("Rahasia Alya");
    await press();
    await waitFor(() => expect(writes()).toHaveLength(1));
    await become("u2", OPERATIONS);
    await answer(ok({ version: 4 }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByDisplayValue("Rahasia Alya")).toBeNull();
    expect(screen.queryByText(/dipindahkan ke/)).toBeNull();
  });

  it("izin dikurangi: formulirnya hilang bersama isinya", async () => {
    let current = stages();
    const { become } = open({ "GET /api/v1/clients/k1/stages": () => ok(current) });
    await choose("lead_in");
    await writeReason("Belum dikirim");
    current = stages({ moves: [], history: [entry("h2")] });
    await become("u1", ["clients.read"]);
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(await screen.findByText("Lead masuk → Follow up")).toBeTruthy();
    expect(screen.queryByDisplayValue("Belum dikirim")).toBeNull();
    expect(screen.queryByText("Alasan contoh")).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("akses ke klien dicabut lalu kembali: alasan lama sudah dibuang", async () => {
    let refuse = false;
    const { client } = open({
      "GET /api/v1/clients/k1": () =>
        refuse ? denied(403, "FORBIDDEN", "Tidak boleh.") : ok(detail("k1", "Usaha Satu")),
    });
    await choose("lead_in");
    await writeReason("Belum dikirim");
    const reload = () =>
      act(async () => {
        await client.invalidateQueries({ queryKey: ["clients", "detail"] });
      });
    refuse = true;
    await reload();
    await waitFor(() => expect(screen.queryByLabelText("Pindahkan ke")).toBeNull());
    refuse = false;
    await reload();
    const select = await screen.findByLabelText<HTMLSelectElement>("Pindahkan ke");
    expect(select.value).toBe("");
    expect(screen.queryByDisplayValue("Belum dikirim")).toBeNull();
  });

  it("pesan bentrok lama hilang sesudah klien berhasil diarsipkan", async () => {
    let current = stages();
    open(
      {
        "GET /api/v1/clients/k1/stages": () => ok(current),
        "POST /api/v1/clients/k1/stage": () => {
          current = stages({ version: 4, moves: [] });
          return denied(409, "STALE_VERSION", "Sudah diubah.");
        },
        "POST /api/v1/clients/k1/archive": () => ok({ version: 5 }),
      },
      [...OPERATIONS, "clients.archive"],
    );
    await choose("initial_consultation");
    await press();
    await screen.findByText(/sudah diubah orang lain/);
    await press("Arsipkan");
    const dialog = screen.getByRole("dialog", { name: /Arsipkan/ });
    await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    expect(await screen.findByText("Klien diarsipkan.")).toBeTruthy();
    expect(screen.queryByText(/sudah diubah orang lain/)).toBeNull();
  });

  it("pindah ke klien lain: hasilnya disampaikan tanpa menempel di klien itu", async () => {
    const { reply, answer } = held();
    const { router } = open({ "POST /api/v1/clients/k1/stage": reply });
    await choose("initial_consultation");
    await press();
    await waitFor(() => expect(writes()).toHaveLength(1));
    await act(() => router.navigate("/app/klien/k2"));
    await screen.findByRole("heading", { name: "Usaha Dua" });
    await answer(denied(500, "INTERNAL", "Gangguan."));
    expect(await screen.findByText(/Belum pasti tersimpan/)).toBeTruthy();
    expect(within(screen.getByRole("dialog")).queryByRole("alert")).toBeNull();
  });
});
