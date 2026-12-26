import { CONSULTANT_IMPORT_COLUMNS, EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../test/render-app";

const MANAGER = ["consultants.read", "consultants.manage", "consultants.private.read"];
const HEADER = CONSULTANT_IMPORT_COLUMNS.map(({ header }) => header).join(",");
const line = (n: number, change: { email?: string; city?: string } = {}) =>
  [
    change.email ?? `rahasia${n}@contoh.test`,
    `Orang ${n}`,
    `+62812${String(n).padStart(8, "0")}`,
    "O",
    "perempuan",
    change.city ?? "3201",
    "akbs",
    "a3",
    "2026-01-15",
    "sdm",
    "",
    "32",
    "",
  ].join(",");
const csv = (count: number, extra: string[] = []) =>
  [HEADER, ...Array.from({ length: count }, (_, i) => line(i + 1)), ...extra].join("\r\n");

type Sent = { dryRun: boolean; rows: { email: string }[] };
type Reply = Response | Promise<Response>;
const later = () => {
  let answer: (response: Response) => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return { promise, answer: (response: Response) => act(async () => answer(response)) };
};
const calls = () =>
  vi.mocked(fetch).mock.calls.filter(([url]) => String(url) === "/api/v1/consultants/import");
const sentAt = (index: number) => JSON.parse(String(calls()[index]?.[1]?.body)) as Sent;
const same = (status: string, sent: Sent) =>
  Response.json({ data: sent.rows.map(() => ({ status, code: null, issues: [] })) });
const normal = (sent: Sent) => same(sent.dryRun ? "ready" : "imported", sent);

function open(reply: (sent: Sent, n: number) => Reply = normal, grants = MANAGER) {
  const server = { me: () => Response.json({ data: meData("a", "Akun A", grants) }) };
  const client = createQueryClient();
  openApp(
    "/app/konsultan",
    {
      "GET /api/v1/me": () => server.me(),
      "GET /api/v1/health": () =>
        Response.json({
          data: {
            status: "ok",
            environment: "development",
            version: "test",
            checks: { database: "ok" },
          },
        }),
      "GET /api/v1/consultants": () =>
        Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
      "GET /api/v1/consultants/filter-options": () => Response.json({ data: [] }),
      "GET /api/v1/regions/provinces": () => Response.json({ data: [] }),
      "POST /api/v1/consultants/import": () => reply(sentAt(calls().length - 1), calls().length),
    },
    client,
  );
  return { client, server };
}
const openDialog = async () =>
  userEvent.click(await screen.findByRole("button", { name: "Impor CSV" }));
const pick = (text: string) =>
  fireEvent.change(screen.getByLabelText("Berkas CSV"), {
    target: { files: [new File([text], "konsultan.csv", { type: "text/csv" })] },
  });
const save = (count: number) => screen.findByRole("button", { name: `Impor ${count} konsultan` });
const summary = (text: string) =>
  waitFor(() =>
    expect(within(screen.getByRole("dialog")).getByRole("status").textContent).toContain(text),
  );
const expectNothingKept = (client: ReturnType<typeof createQueryClient>) => {
  expect(document.body.innerHTML).not.toContain("rahasia");
  const states = client.getMutationCache().getAll();
  for (const { state } of states) {
    const variables = state.variables as { take?: () => unknown[] } | undefined;
    expect(variables?.take?.() ?? []).toEqual([]);
    expect(JSON.stringify(state)).not.toContain("rahasia");
  }
};

describe("alur impor", () => {
  it("memeriksa dulu, lalu menyimpan per potongan setelah disetujui", async () => {
    const { client } = open();
    await openDialog();
    pick(csv(25));
    const button = await save(25);
    expect(calls().map((_, n) => [sentAt(n).dryRun, sentAt(n).rows.length])).toEqual([
      [true, 10],
      [true, 10],
      [true, 5],
    ]);
    await userEvent.click(button);
    await summary("25 masuk");
    expect(
      calls()
        .slice(3)
        .map((_, n) => sentAt(n + 3).dryRun),
    ).toEqual([false, false, false]);
    for (const [, init] of calls())
      expect(new Headers(init?.headers).get(EXPECTED_ACTOR_HEADER)).toBe("a");
    expect(screen.queryByRole("button", { name: /^Impor \d/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expectNothingKept(client);
  });

  it("baris yang salah tidak dikirim dan disebutkan dengan kolomnya, tanpa isi selnya", async () => {
    open((sent) =>
      Response.json({
        data: sent.rows.map(({ email }) =>
          email.startsWith("rahasia2")
            ? {
                status: "failed",
                code: null,
                issues: [{ field: "phoneE164", message: "Nomor WA ini sudah dipakai akun lain." }],
              }
            : { status: "ready", code: null, issues: [] },
        ),
      }),
    );
    await openDialog();
    pick(csv(2, [line(3, { email: "bukan-email-rahasia" })]));
    await save(1);
    expect(sentAt(0).rows).toHaveLength(2);
    const list = within(screen.getByRole("region", { name: "Baris yang perlu diperbaiki" }));
    const items = list.getAllByRole("listitem").map((item) => item.textContent);
    expect(items[0]).toBe("Baris 3wa: Nomor WA ini sudah dipakai akun lain.");
    expect(items[1]).toMatch(/^Baris 4email: /);
    expect(document.body.innerHTML).not.toContain("rahasia");
    await summary("1 siap diimpor, 2 perlu diperbaiki");
  });

  it("berkas yang bukan template ditolak tanpa mengirim apa pun", async () => {
    open();
    await openDialog();
    pick("nama,surel\r\nOrang,x@contoh.test");
    expect((await screen.findByRole("alert")).textContent).toContain("Kolom belum ada");
    expect(calls()).toHaveLength(0);
  });

  it("yang sudah ada dilaporkan dan tidak dikirim untuk disimpan", async () => {
    open((sent) => same("exists", sent));
    await openDialog();
    pick(csv(2));
    await summary("2 sudah ada");
    expect(screen.queryByRole("button", { name: /^Impor \d/ })).toBeNull();
  });
});

describe("gagal di tengah", () => {
  it("potongan yang sudah masuk tetap terhitung, sisanya bisa dilanjutkan", async () => {
    open((sent, n) => (n === 4 ? denied(500, "INTERNAL", "Terjadi kesalahan.") : normal(sent)));
    await openDialog();
    pick(csv(15));
    await userEvent.click(await save(15));
    expect((await screen.findByRole("alert")).textContent).toContain("tetap tersimpan");
    await summary("10 masuk, 5 siap diimpor");
    await userEvent.click(await save(5));
    await summary("15 masuk");
    expect(sentAt(4).rows).toEqual(sentAt(3).rows);
  });

  it("pemeriksaan yang gagal bisa diulang, dan belum boleh menyimpan", async () => {
    open((sent, n) => (n === 2 ? denied(500, "INTERNAL", "Terjadi kesalahan.") : normal(sent)));
    await openDialog();
    pick(csv(15));
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: /^Impor \d/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Periksa lagi" }));
    await save(15);
    expect(sentAt(2).rows).toHaveLength(5);
  });

  it("Hentikan menunggu potongan yang berjalan lalu tidak mengirim lagi", async () => {
    const slow = later();
    open((sent) => (sent.dryRun ? normal(sent) : slow.promise));
    await openDialog();
    pick(csv(15));
    await userEvent.click(await save(15));
    await userEvent.click(screen.getByRole("button", { name: "Hentikan" }));
    await slow.answer(normal(sentAt(2)));
    await summary("10 masuk, 5 siap diimpor");
    expect(calls()).toHaveLength(3);
  });
});

describe("isi berkas dibuang", () => {
  it("dialog ditutup selagi berkas dibaca: tidak ada yang terkirim", async () => {
    const { client } = open();
    await openDialog();
    pick(csv(2));
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(calls()).toHaveLength(0);
    expectNothingKept(client);
  });

  it("akun berganti selagi menyimpan: berhenti dan tidak ada sisa", async () => {
    const slow = later();
    const { client, server } = open((sent) => (sent.dryRun ? normal(sent) : slow.promise));
    await openDialog();
    pick(csv(15));
    await userEvent.click(await save(15));
    server.me = () => Response.json({ data: meData("b", "Akun B", MANAGER) });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await screen.findByRole("button", { name: "Menu akun Akun B" });
    await slow.answer(normal(sentAt(2)));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls()).toHaveLength(3);
    expectNothingKept(client);
  });

  it.each([
    ["ACTOR_MISMATCH", 409],
    ["UNAUTHENTICATED", 401],
  ])("server menjawab %s: tidak ada pengiriman ulang", async (code, status) => {
    const { client } = open((sent) =>
      sent.dryRun ? normal(sent) : denied(status, code, "Ditolak."),
    );
    await openDialog();
    pick(csv(15));
    await userEvent.click(await save(15));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(calls()).toHaveLength(3);
    if (code === "ACTOR_MISMATCH") {
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expectNothingKept(client);
    }
  });
});

it.each([
  ["tanpa kelola", ["consultants.read", "consultants.private.read"]],
  ["tanpa kontak", ["consultants.read", "consultants.manage"]],
  [
    "kelola milik sendiri",
    ["consultants.read", "consultants.manage:own", "consultants.private.read"],
  ],
])("tombol tidak tampil %s", async (_, grants) => {
  open(normal, grants);
  await screen.findByRole("heading", { name: "Database Konsultan" });
  expect(screen.queryByRole("button", { name: "Impor CSV" })).toBeNull();
});

/** Berkas yang selesai dibaca saat test memintanya, supaya urutannya pasti. */
const slowFile = (name: string) => {
  let finish: (text: string) => void = () => {};
  let fail: () => void = () => {};
  const text = new Promise<string>((resolve, reject) => {
    finish = resolve;
    fail = () => reject(new Error("berkas hilang"));
  });
  const file = Object.assign(new File(["x"], name), { text: () => text });
  return {
    file,
    finish: (content: string) => act(async () => finish(content)),
    fail: () => act(async () => fail()),
  };
};
const choose = (file: File) =>
  fireEvent.change(screen.getByLabelText("Berkas CSV"), { target: { files: [file] } });
const of = (...lines: string[]) => [HEADER, ...lines].join("\r\n");
const emails = (index: number) => sentAt(index).rows.map(({ email }) => email);

describe("berkas diganti", () => {
  it("bacaan lama yang selesai belakangan tidak pernah tampil atau tersimpan", async () => {
    open();
    await openDialog();
    const old = slowFile("lama.csv");
    const recent = slowFile("baru.csv");
    choose(old.file);
    choose(recent.file);
    await recent.finish(of(line(8), line(9)));
    await save(2);
    await old.finish(of(line(1)));
    await summary("baru.csv: 2 siap diimpor");
    await userEvent.click(await save(2));
    await summary("2 masuk");
    expect(calls().map((_, n) => emails(n))).toEqual([
      ["rahasia8@contoh.test", "rahasia9@contoh.test"],
      ["rahasia8@contoh.test", "rahasia9@contoh.test"],
    ]);
  });

  it("pemeriksaan lama yang dijawab belakangan diabaikan dan tidak dilanjutkan", async () => {
    const slow = later();
    open((sent, n) => (n === 1 ? slow.promise : normal(sent)));
    await openDialog();
    pick(csv(15));
    await waitFor(() => expect(calls()).toHaveLength(1));
    pick(of(line(31)));
    await save(1);
    await slow.answer(same("exists", sentAt(0)));
    await summary("1 siap diimpor");
    expect(calls()).toHaveLength(2);
    await userEvent.click(await save(1));
    await summary("1 masuk");
    expect(emails(2)).toEqual(["rahasia31@contoh.test"]);
  });

  it("hasil lama langsung hilang, dan belum bisa menyimpan selama membaca dan memeriksa", async () => {
    const slow = later();
    open((sent, n) => (n === 2 ? slow.promise : normal(sent)));
    await openDialog();
    pick(of(line(1)));
    await save(1);
    const next = slowFile("baru.csv");
    choose(next.file);
    expect(screen.queryByRole("button", { name: /^Impor \d/ })).toBeNull();
    await summary("Membaca berkas");
    await next.finish(of(line(2)));
    await summary("Memeriksa 1 baris");
    expect(screen.queryByRole("button", { name: /^Impor \d/ })).toBeNull();
    await slow.answer(normal(sentAt(1)));
    await save(1);
  });

  it("berkas baru yang salah tidak menyisakan data berkas lama", async () => {
    open();
    await openDialog();
    pick(of(line(1)));
    await save(1);
    pick("bukan,template\r\n1,2");
    expect((await screen.findByRole("alert")).textContent).toContain("Kolom belum ada");
    expect(screen.queryByRole("button", { name: /^Impor \d/ })).toBeNull();
  });

  it("selama menyimpan, pilihan berkas lain diabaikan dan hasilnya tetap terlihat", async () => {
    const slow = later();
    open((sent) => (sent.dryRun ? normal(sent) : slow.promise));
    await openDialog();
    pick(of(line(1)));
    await userEvent.click(await save(1));
    const input = screen.getByLabelText("Berkas CSV") as HTMLInputElement;
    expect(input.disabled).toBe(true);
    pick(of(line(2)));
    await slow.answer(normal(sentAt(1)));
    await summary("1 masuk");
    expect(calls()).toHaveLength(2);
    expect(input.disabled).toBe(false);
  });

  it("menekan Impor dua kali hanya menyimpan sekali", async () => {
    const slow = later();
    open((sent) => (sent.dryRun ? normal(sent) : slow.promise));
    await openDialog();
    pick(of(line(1)));
    const button = await save(1);
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(calls()).toHaveLength(2));
    await slow.answer(normal(sentAt(1)));
    await summary("1 masuk");
    expect(calls()).toHaveLength(2);
  });

  it("berkas yang tidak bisa dibaca disebutkan, lalu bisa memilih lagi", async () => {
    open();
    await openDialog();
    const broken = slowFile("rusak.csv");
    choose(broken.file);
    await broken.fail();
    expect((await screen.findByRole("alert")).textContent).toContain("tidak bisa dibaca");
    pick(of(line(1)));
    await save(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

it("konsultan terarsip disebutkan barisnya dan tidak dikirim untuk disimpan", async () => {
  open((sent) =>
    Response.json({
      data: sent.rows.map((_, n) => ({
        status: n === 1 ? "archived" : "ready",
        code: n === 1 ? "CIC-K-0001" : null,
        issues: [],
      })),
    }),
  );
  await openDialog();
  pick(csv(2));
  await summary("1 siap diimpor, 1 terarsip");
  expect(screen.getByText(/tidak dipulihkan oleh impor: baris 3\./)).toBeTruthy();
});
