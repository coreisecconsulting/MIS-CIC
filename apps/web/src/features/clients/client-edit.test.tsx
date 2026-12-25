import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies } from "../../../test/render-app";

const MARKETING = [
  "clients.read",
  "clients.identity.read",
  "clients.manage",
  "clients.staffing.read",
];
const OPERATIONS = [
  ...MARKETING,
  "clients.staffing.manage",
  "clients.operations.read",
  "clients.operations.manage",
  "clients.financial.read",
  "clients.financial.manage",
  "clients.performance.read",
  "clients.performance.manage",
  "clients.archive",
];
const named = (id: string, label: string) => ({ id, label });
const detail = (changes: { version?: number; archivedAt?: string | null; name?: string } = {}) => ({
  id: "k1",
  version: changes.version ?? 3,
  groups: {
    summary: {
      businessName: changes.name ?? "Usaha Contoh",
      sector: named("lama", "Bidang Lama"),
    },
    identity: {
      ownerName: "Pemilik Contoh",
      ownerPhoneE164: "+62000000001",
      ownerPosition: "Direktur",
    },
    business: {
      ownership: null,
      legalForm: null,
      businessAge: null,
      city: { id: "3201", label: "Kabupaten Bogor, Jawa Barat", provinceCode: "32" },
      employeeCount: 12,
      branchCount: 0,
    },
    staffing: { payScheme: null, dutyClarity: null },
    operations: { dailyManager: null },
    financial: { revenueRange: named("r1", "Rp10-25 juta"), capitalSource: null },
    performance: { businessModel: null, operatingPhase: null },
    system: { qualification: "qualified", intakeSource: null, pic: named("u9", "Eka") },
    notes: { lostReason: null },
    origin: {
      code: "CIC-C-0001",
      stage: { key: "engagement", label: "Pendampingan" },
      status: "active",
      createdBy: "Alya",
      createdAt: "2026-12-25T01:00:00.000Z",
      updatedAt: "2026-12-25T01:00:00.000Z",
      archivedAt: changes.archivedAt ?? null,
    },
  },
});
const asMarketing = () => {
  const { operations: _, financial: __, performance: ___, ...groups } = detail().groups;
  return { ...detail(), groups };
};
const ok = (data: unknown) => Response.json({ data });

function open(permissions = OPERATIONS, extra: Replies = {}, path = "/app/klien/k1") {
  const client = createQueryClient();
  let user = meData("u1", "Alya", permissions);
  const router = openApp(
    path,
    {
      "GET /api/v1/me": () => ok(user),
      "POST /api/v1/clients/search": () =>
        Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 }, stageCounts: [] }),
      "GET /api/v1/clients/filter-options": () =>
        ok({ stages: [], sectors: [], sources: [], pics: [] }),
      "GET /api/v1/clients/form-options": () =>
        ok({
          options: [
            { id: "s1", set: "business_sector", label: "Kuliner" },
            { id: "r1", set: "revenue_range", label: "Rp10-25 juta" },
          ],
          sources: [named("src1", "Event")],
          pics: [named("u9", "Eka"), named("u8", "Citra")],
        }),
      "GET /api/v1/regions/provinces": () =>
        ok([
          { code: "31", name: "DKI Jakarta" },
          { code: "32", name: "Jawa Barat" },
        ]),
      "GET /api/v1/regions/cities": () =>
        ok([{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }]),
      "GET /api/v1/clients/k1/stages": () => ok({ version: 3, history: [], moves: [] }),
      "GET /api/v1/clients/k2/stages": () => ok({ version: 3, history: [], moves: [] }),
      "GET /api/v1/clients/k1": () => ok(detail()),
      "GET /api/v1/clients/k2": () => ok({ ...detail({ name: "Usaha Kedua" }), id: "k2" }),
      "PATCH /api/v1/clients/k1": () => ok({ status: "updated", version: 4 }),
      "POST /api/v1/clients/k1/archive": () => ok({ version: 4 }),
      "POST /api/v1/clients/k1/restore": () => ok({ version: 4 }),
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
  return { router, become };
}
/** Semua penulisan ke klien, tanpa pencarian daftar. */
const writes = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(
      ([url, init]) => (init?.method ?? "GET") !== "GET" && !String(url).endsWith("/search"),
    )
    .map(([url, init]) => ({
      call: `${init?.method} ${url}`,
      body: JSON.parse(String(init?.body)),
      actor: new Headers(init?.headers).get("X-Expected-Actor"),
    }));
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const field = (label: string) =>
  screen.getByLabelText<HTMLInputElement>(label, { selector: "form *" });
async function retype(label: string, text: string) {
  await userEvent.clear(field(label));
  if (text) {
    await userEvent.click(field(label));
    await userEvent.paste(text);
  }
}
async function startEditing(...args: Parameters<typeof open>) {
  const opened = open(...args);
  await userEvent.click(await screen.findByRole("button", { name: "Ubah" }));
  await screen.findByRole("heading", { name: "Ubah klien" });
  await waitFor(() => expect(field("Nama usaha")).toBeTruthy());
  return opened;
}
function held() {
  let finish: (response: Response) => void = () => {};
  return {
    reply: () => new Promise<Response>((resolve) => (finish = resolve)),
    answer: (response: Response) => act(async () => finish(response)),
  };
}

describe("mengubah klien", () => {
  it("terisi nilai sekarang, dan hanya yang diubah yang dikirim", async () => {
    await startEditing();
    expect(field("Nama usaha").value).toBe("Usaha Contoh");
    expect(field("Jumlah cabang").value).toBe("0");
    expect(field("Kelayakan").value).toBe("qualified");
    expect(field("PIC Tim Pusat").value).toBe("u9");
    expect(field("Kota atau kabupaten").value).toBe("3201");
    await retype("Nama usaha", "Nama Baru");
    await retype("Jabatan pemilik", "");
    await retype("Jumlah karyawan", "15");
    await userEvent.selectOptions(field("PIC Tim Pusat"), "u8");
    await userEvent.selectOptions(field("Kelayakan"), "");
    await press("Simpan");
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    expect(writes()).toEqual([
      {
        call: "PATCH /api/v1/clients/k1",
        actor: "u1",
        body: {
          version: 3,
          confirmSamePhone: false,
          businessName: "Nama Baru",
          ownerPosition: null,
          employeeCount: 15,
          picUserId: "u8",
          qualification: "needs_data",
        },
      },
    ]);
  });

  it("pilihan lama yang nonaktif tetap tampil dan tidak ikut dikirim", async () => {
    await startEditing();
    expect(field("Bidang usaha").value).toBe("lama");
    expect(screen.getByRole("option", { name: "Bidang Lama (nonaktif)" })).toBeTruthy();
    await retype("Nama usaha", "Nama Baru");
    await press("Simpan");
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]?.body).toEqual({
      version: 3,
      confirmSamePhone: false,
      businessName: "Nama Baru",
    });
  });

  it("Marketing tidak melihat isian yang tidak boleh diubahnya, dan tidak mengirimnya", async () => {
    await startEditing(MARKETING, { "GET /api/v1/clients/k1": () => ok(asMarketing()) });
    for (const label of [
      "Skema imbalan karyawan",
      "Pengelola harian",
      "Omzet per bulan",
      "Model bisnis singkat",
    ])
      expect(screen.queryByLabelText(label)).toBeNull();
    await retype("Nama usaha", "Nama Baru");
    await press("Simpan");
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(Object.keys(writes()[0]?.body).sort()).toEqual([
      "businessName",
      "confirmSamePhone",
      "version",
    ]);
  });

  it("tanpa perubahan atau dengan isian salah, tidak ada yang dikirim", async () => {
    await startEditing();
    await press("Simpan");
    expect(await screen.findByText("Belum ada yang diubah.")).toBeTruthy();
    await retype("Nama pemilik", "");
    await press("Simpan");
    await waitFor(() => expect(field("Nama pemilik").getAttribute("aria-invalid")).toBe("true"));
    expect(writes()).toEqual([]);
  });

  it("mengganti provinsi mengosongkan kota", async () => {
    await startEditing();
    await userEvent.selectOptions(field("Provinsi"), "");
    await press("Simpan");
    await waitFor(() => expect(writes()[0]?.body.cityCode).toBeNull());
  });

  it("nomor WA milik klien lain diperingatkan, lalu bisa tetap disimpan", async () => {
    await startEditing(OPERATIONS, {
      "PATCH /api/v1/clients/k1": () =>
        writes().at(-1)?.body.confirmSamePhone
          ? ok({ status: "updated", version: 4 })
          : ok({
              status: "same-phone",
              matches: [{ code: "CIC-C-0009", businessName: "Usaha Lain", isArchived: false }],
            }),
    });
    await retype("Nomor WA pemilik", "+62 999 999 999");
    await press("Simpan");
    expect(await screen.findByText(/Usaha Lain \(CIC-C-0009\)/)).toBeTruthy();
    await press("Tetap simpan");
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    expect(writes().map(({ body }) => [body.ownerPhoneE164, body.confirmSamePhone])).toEqual([
      ["+62999999999", false],
      ["+62999999999", true],
    ]);
  });
});

describe("data sudah diubah orang lain", () => {
  it("isian tetap di layar sampai pengguna memuat data terbaru", async () => {
    let latest = detail();
    await startEditing(OPERATIONS, {
      "GET /api/v1/clients/k1": () => ok(latest),
      "PATCH /api/v1/clients/k1": () => denied(409, "STALE_VERSION", "Data ini sudah diubah."),
    });
    await retype("Nama usaha", "Tulisan Saya");
    latest = detail({ version: 4, name: "Nama Orang Lain" });
    await press("Simpan");
    expect(await screen.findByText(/klien ini sudah diubah orang lain/)).toBeTruthy();
    expect(field("Nama usaha").value).toBe("Tulisan Saya");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Simpan" }).disabled).toBe(true);
    await press("Muat data terbaru");
    await waitFor(() => expect(field("Nama usaha").value).toBe("Nama Orang Lain"));
    expect(writes()).toHaveLength(1);
  });

  it("sudah diarsipkan orang lain: formulir ditutup dan hanya bisa dipulihkan", async () => {
    let latest = detail();
    await startEditing(OPERATIONS, {
      "GET /api/v1/clients/k1": () => ok(latest),
      "PATCH /api/v1/clients/k1": () => denied(409, "STALE_VERSION", "Data ini sudah diubah."),
    });
    await retype("Nama usaha", "Tulisan Saya");
    latest = detail({ version: 4, archivedAt: "2026-12-25T02:00:00.000Z" });
    await press("Simpan");
    await userEvent.click(await screen.findByRole("button", { name: "Muat data terbaru" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Ubah klien" })).toBeNull());
    expect(screen.getByRole("button", { name: "Pulihkan" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
  });
});

describe("gangguan saat menyimpan atau memuat ulang", () => {
  const stale = { "PATCH /api/v1/clients/k1": () => denied(409, "STALE_VERSION", "Sudah diubah.") };

  it("gagal memuat data terbaru: isian tidak hilang dan bisa dicoba lagi", async () => {
    let fail = false;
    await startEditing(OPERATIONS, {
      ...stale,
      "GET /api/v1/clients/k1": () => (fail ? denied(500, "INTERNAL", "Gangguan.") : ok(detail())),
    });
    await retype("Nama usaha", "Tulisan Saya");
    await press("Simpan");
    await screen.findByRole("button", { name: "Muat data terbaru" });
    fail = true;
    await press("Muat data terbaru");
    const dialog = screen.getByRole("dialog", { name: "Ubah klien" });
    expect(await within(dialog).findByText(/Data terbaru gagal dimuat/)).toBeTruthy();
    expect(field("Nama usaha").value).toBe("Tulisan Saya");
    fail = false;
    // Versinya sama seperti semula; formulirnya tetap harus bisa dipakai lagi.
    await press("Muat data terbaru");
    await waitFor(() => expect(field("Nama usaha").value).toBe("Usaha Contoh"));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Simpan" }).disabled).toBe(false);
  });

  it("ditutup selagi memuat data terbaru: formulirnya tidak terbuka lagi", async () => {
    const { reply, answer } = held();
    let load: () => Response | Promise<Response> = () => ok(detail());
    await startEditing(OPERATIONS, { ...stale, "GET /api/v1/clients/k1": () => load() });
    await retype("Nama usaha", "Tulisan Saya");
    await press("Simpan");
    await screen.findByRole("button", { name: "Muat data terbaru" });
    load = reply;
    await press("Muat data terbaru");
    await press("Batal");
    await answer(ok(detail({ version: 4 })));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByRole("heading", { name: "Ubah klien" })).toBeNull();
  });

  it.each([
    ["galat server", () => denied(500, "INTERNAL", "Gangguan."), /Belum pasti tersimpan/],
    ["koneksi putus", () => Promise.reject(new TypeError("putus")), /Belum pasti tersimpan/],
    [
      "ditolak aturan",
      () => denied(422, "BUSINESS_RULE", "Pulihkan dulu."),
      /Data klien belum disimpan/,
    ],
    [
      "nomor yang sama",
      () =>
        ok({
          status: "same-phone",
          matches: [{ code: "CIC-C-0009", businessName: "Usaha Lain", isArchived: false }],
        }),
      /Data klien belum disimpan/,
    ],
  ])(
    "formulir sudah ditinggalkan, lalu %s: pengguna tetap diberi tahu",
    async (_, response, text) => {
      let finish = () => {};
      const waiting = new Promise<void>((resolve) => {
        finish = resolve;
      });
      const reply = () => waiting.then(response);
      const { router } = await startEditing(OPERATIONS, { "PATCH /api/v1/clients/k1": reply });
      await retype("Nama usaha", "Nama Baru");
      await press("Simpan");
      await waitFor(() => expect(writes()).toHaveLength(1));
      await act(() => router.navigate("/app/klien"));
      await act(async () => finish());
      expect(await screen.findByText(text)).toBeTruthy();
      expect(screen.queryByText(/Usaha Lain/)).toBeNull();
    },
  );
});

describe("arsip dan pulihkan", () => {
  it("meminta konfirmasi, mengirim versinya, lalu memuat keadaan terbaru", async () => {
    let latest = detail();
    open(OPERATIONS, {
      "GET /api/v1/clients/k1": () => ok(latest),
      "POST /api/v1/clients/k1/archive": () => {
        latest = detail({ version: 4, archivedAt: "2026-12-25T02:00:00.000Z" });
        return ok({ version: 4 });
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Arsipkan" }));
    const dialog = screen.getByRole("dialog", { name: "Arsipkan Usaha Contoh?" });
    expect(within(dialog).getByText(/sedang didampingi/)).toBeTruthy();
    expect(writes()).toEqual([]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    expect(await screen.findByText("Klien diarsipkan.")).toBeTruthy();
    expect(writes()).toEqual([
      { call: "POST /api/v1/clients/k1/archive", body: { version: 3 }, actor: "u1" },
    ]);
    await press("Pulihkan");
    const restore = screen.getByRole("dialog", { name: "Pulihkan Usaha Contoh?" });
    await userEvent.click(within(restore).getByRole("button", { name: "Pulihkan" }));
    expect(await screen.findByText("Klien dipulihkan.")).toBeTruthy();
    expect(writes()[1]).toMatchObject({
      call: "POST /api/v1/clients/k1/restore",
      body: { version: 4 },
    });
  });

  it("bentrok dengan orang lain dijelaskan, tanpa pesan berhasil", async () => {
    open(OPERATIONS, {
      "POST /api/v1/clients/k1/archive": () =>
        denied(409, "STALE_VERSION", "Data ini sudah diubah."),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Arsipkan" }));
    const dialog = screen.getByRole("dialog", { name: /Arsipkan/ });
    await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    expect(await screen.findByText(/sudah diubah orang lain/)).toBeTruthy();
    expect(screen.queryByText("Klien diarsipkan.")).toBeNull();
  });

  it("galat lama hilang begitu pengguna melanjutkan mengubah", async () => {
    open(OPERATIONS, {
      "POST /api/v1/clients/k1/archive": () => denied(409, "STALE_VERSION", "Sudah diubah."),
    });
    await userEvent.click(await screen.findByRole("button", { name: "Arsipkan" }));
    const dialog = screen.getByRole("dialog", { name: /Arsipkan/ });
    await userEvent.click(within(dialog).getByRole("button", { name: "Arsipkan" }));
    await screen.findByText(/sudah diubah orang lain/);
    await press("Ubah");
    expect(screen.queryByText(/sudah diubah orang lain/)).toBeNull();
  });

  it("tombolnya mengikuti izin", async () => {
    open(MARKETING, { "GET /api/v1/clients/k1": () => ok(asMarketing()) });
    expect(await screen.findByRole("button", { name: "Ubah" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Arsipkan" })).toBeNull();
  });

  it.each([
    ["QA", ["clients.read"], null],
    ["Marketing, klien terarsip", MARKETING, "2026-12-25T02:00:00.000Z"],
  ])("%s tidak mendapat tombol apa pun", async (_, permissions, archivedAt) => {
    open(permissions, { "GET /api/v1/clients/k1": () => ok(detail({ archivedAt })) });
    await screen.findByRole("heading", { name: "Usaha Contoh" });
    expect(screen.queryByRole("region", { name: "Kelola klien" })).toBeNull();
  });
});

describe("akun, izin, atau klien berganti di tengah jalan", () => {
  it("akun berganti saat menyimpan: isian dan hasilnya tidak tampil di akun baru", async () => {
    const { reply, answer } = held();
    const { become } = await startEditing(OPERATIONS, { "PATCH /api/v1/clients/k1": reply });
    await retype("Nama usaha", "Rahasia Alya");
    await press("Simpan");
    await waitFor(() => expect(writes()).toHaveLength(1));
    await become("u2", OPERATIONS);
    await answer(ok({ status: "updated", version: 4 }));
    expect(screen.queryByDisplayValue("Rahasia Alya")).toBeNull();
    expect(screen.queryByText(/Perubahan/)).toBeNull();
    expect(writes().every(({ actor }) => actor === "u1")).toBe(true);
  });

  it("akun berganti saat konfirmasi arsip terbuka: konfirmasinya hilang", async () => {
    const { become } = open();
    await userEvent.click(await screen.findByRole("button", { name: "Arsipkan" }));
    await become("u2", OPERATIONS);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes()).toEqual([]);
  });

  it("izin dikurangi saat mengubah: formulirnya dibuang", async () => {
    const { become } = await startEditing();
    await retype("Nama usaha", "Belum Disimpan");
    await become("u1", ["clients.read"]);
    // Sesudah semuanya selesai dimuat ulang, bukan hanya sesaat di tengahnya.
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(await screen.findByRole("heading", { name: "Usaha Contoh" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Ubah klien" })).toBeNull();
    expect(screen.queryByDisplayValue("Belum Disimpan")).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("server menolak karena akunnya berganti: alasannya disampaikan, isiannya dibuang", async () => {
    await startEditing(OPERATIONS, {
      "PATCH /api/v1/clients/k1": () => denied(409, "ACTOR_MISMATCH", "Akun berganti."),
    });
    await retype("Nama usaha", "Rahasia Alya");
    await press("Simpan");
    expect(
      await screen.findByText(/Akun yang masuk berubah, jadi tidak ada yang disimpan/),
    ).toBeTruthy();
    expect(screen.queryByDisplayValue("Rahasia Alya")).toBeNull();
  });

  it("pindah ke klien lain saat menyimpan: hasilnya tidak ditempelkan ke klien itu", async () => {
    const { reply, answer } = held();
    const { router } = await startEditing(OPERATIONS, { "PATCH /api/v1/clients/k1": reply });
    await retype("Nama usaha", "Nama Baru");
    await press("Simpan");
    await waitFor(() => expect(writes()).toHaveLength(1));
    await act(() => router.navigate("/app/klien/k2"));
    await screen.findByRole("heading", { name: "Usaha Kedua" });
    await answer(ok({ status: "updated", version: 4 }));
    expect(router.state.location.pathname).toBe("/app/klien/k2");
    expect(screen.queryByText("Perubahan disimpan.")).toBeNull();
    expect(await screen.findByText("Perubahan klien disimpan.")).toBeTruthy();
    expect(writes()[0]?.call).toBe("PATCH /api/v1/clients/k1");
  });
});
