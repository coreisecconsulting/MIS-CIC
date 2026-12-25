import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp, type Replies, signedIn } from "../../../test/render-app";

const MARKETING = ["clients.read", "clients.identity.read", "clients.manage"];
const OPERATIONS = [
  ...MARKETING,
  "clients.staffing.read",
  "clients.staffing.manage",
  "clients.operations.read",
  "clients.operations.manage",
  "clients.financial.read",
  "clients.financial.manage",
  "clients.performance.read",
  "clients.performance.manage",
];

const named = (id: string, label: string) => ({ id, label });
const full = {
  id: "k1",
  version: 1,
  groups: {
    summary: { businessName: "Usaha Contoh", sector: named("s1", "Perdagangan") },
    identity: { ownerName: "Pemilik Contoh", ownerPhoneE164: "+62000000001", ownerPosition: null },
    business: {
      ownership: null,
      legalForm: named("l1", "CV"),
      businessAge: null,
      city: { ...named("3201", "Kabupaten Bogor, Jawa Barat"), provinceCode: "32" },
      employeeCount: 12,
      branchCount: 0,
    },
    staffing: { payScheme: null, dutyClarity: null },
    operations: { dailyManager: null },
    financial: { revenueRange: named("r1", "Rp10-25 juta"), capitalSource: null },
    performance: { businessModel: null, operatingPhase: null },
    system: { qualification: "needs_data", intakeSource: null, pic: null },
    notes: { lostReason: null },
    origin: {
      code: "CIC-C-0001",
      stage: { key: "lead_in", label: "Lead masuk" },
      status: "prospect",
      createdBy: "Alya",
      createdAt: "2026-12-25T01:00:00.000Z",
      updatedAt: "2026-12-25T01:00:00.000Z",
      archivedAt: null,
    },
  },
};
const { summary, business, staffing, operations, system, origin } = full.groups;
const asQa = {
  ...full,
  groups: { summary, business, staffing, operations, system, origin },
};
const formOptions = {
  options: [
    { id: "s1", set: "business_sector", label: "Perdagangan" },
    { id: "r1", set: "revenue_range", label: "Rp10-25 juta" },
  ],
  sources: [named("src1", "Event")],
  pics: [named("u1", "Alya")],
};
const ok = (data: unknown, status = 200) => Response.json({ data }, { status });
const replies = (permissions: string[], extra: Replies = {}): Replies => ({
  ...signedIn(...permissions),
  "GET /api/v1/clients/form-options": () => ok(formOptions),
  "GET /api/v1/clients/k1": () => ok(full),
  "GET /api/v1/clients/k1/stages": () => ok({ version: 1, history: [], moves: [] }),
  // Daftar kosong di belakang formulir dan panel; daftarnya sendiri diuji di client-list.test.tsx.
  "GET /api/v1/clients/filter-options": () =>
    ok({ stages: [], sectors: [], sources: [], pics: [] }),
  "POST /api/v1/clients/search": () =>
    Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 }, stageCounts: [] }),
  "GET /api/v1/regions/provinces": () => ok([{ code: "32", name: "Jawa Barat" }]),
  "GET /api/v1/regions/cities": () =>
    ok([{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }]),
  "POST /api/v1/clients": () => ok({ status: "created", id: "k1", code: "CIC-C-0001" }, 201),
  ...extra,
});
const posts = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => init?.method === "POST" && url === "/api/v1/clients")
    .map(([, init]) => JSON.parse(String(init?.body)));

async function enter(label: string, text: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
}
async function openForm(
  permissions = OPERATIONS,
  extra: Replies = {},
  client = createQueryClient(),
) {
  const router = openApp("/app/klien", replies(permissions, extra), client);
  await userEvent.click(await screen.findByRole("button", { name: "Klien" }));
  await screen.findByLabelText("Nama usaha");
  return router;
}
async function fillRequired() {
  await enter("Nama usaha", "Usaha Contoh");
  await enter("Nama pemilik", "Pemilik Contoh");
  await enter("Nomor WA pemilik", "+62 000-000-001");
}
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("menambah klien", () => {
  it("papan CRM yang tersimpan ditandai usang, supaya klien baru langsung ada di sana", async () => {
    const client = createQueryClient();
    await openForm(OPERATIONS, {}, client);
    const boardKey = ["clients", "board", "uji"];
    client.setQueryData(boardKey, {});
    await fillRequired();
    await press("Simpan");
    await screen.findByText("Klien ditambahkan dengan kode CIC-C-0001.");
    expect(client.getQueryState(boardKey)?.isInvalidated).toBe(true);
  });

  it("cukup tiga isian, lalu rinciannya terbuka dengan kodenya", async () => {
    const router = await openForm();
    await fillRequired();
    await press("Simpan");
    expect(await screen.findByText("Klien ditambahkan dengan kode CIC-C-0001.")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/app/klien/k1");
    expect(posts()).toEqual([
      {
        requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
        confirmSamePhone: false,
        businessName: "Usaha Contoh",
        ownerName: "Pemilik Contoh",
        ownerPhoneE164: "+62000000001",
      },
    ]);
  });

  it("yang kosong ditandai di isiannya dan tidak dikirim", async () => {
    await openForm();
    await press("Simpan");
    await waitFor(() =>
      expect(screen.getByLabelText("Nama usaha").getAttribute("aria-invalid")).toBe("true"),
    );
    expect(posts()).toEqual([]);
  });

  it("angka dan pilihan terkirim dengan bentuk yang diminta server", async () => {
    await openForm();
    await fillRequired();
    await userEvent.selectOptions(
      screen.getByLabelText("Bidang usaha", { selector: "dialog *" }),
      "s1",
    );
    await enter("Jumlah karyawan", "12");
    await userEvent.selectOptions(screen.getByLabelText("Omzet per bulan"), "r1");
    await press("Simpan");
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0]).toMatchObject({
      sectorOptionId: "s1",
      employeeCount: 12,
      revenueRangeOptionId: "r1",
    });
  });

  it("kesalahan dari server membuka bagian yang memuat isiannya", async () => {
    await openForm(OPERATIONS, {
      "POST /api/v1/clients": () =>
        denied(400, "VALIDATION_FAILED", "Periksa isian.", { picUserId: "PIC tidak tersedia." }),
    });
    await fillRequired();
    await press("Simpan");
    expect(await screen.findByText("PIC tidak tersedia.")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByLabelText("PIC Tim Pusat").closest("details")?.open).toBe(true),
    );
  });

  it("Marketing tidak melihat isian SDM, operasional, keuangan, dan kinerja", async () => {
    await openForm(MARKETING);
    expect(screen.getByLabelText("Bidang usaha", { selector: "dialog *" })).toBeTruthy();
    for (const label of [
      "Skema imbalan karyawan",
      "Pengelola harian",
      "Omzet per bulan",
      "Model bisnis singkat",
    ])
      expect(screen.queryByLabelText(label)).toBeNull();
  });
});

describe("kiriman ulang dan nomor yang sama", () => {
  it("mencoba lagi sesudah gagal memakai ID permintaan yang sama", async () => {
    let attempt = 0;
    await openForm(OPERATIONS, {
      "POST /api/v1/clients": () => {
        attempt += 1;
        return attempt === 1
          ? denied(500, "INTERNAL", "Terjadi gangguan.")
          : ok({ status: "existing", id: "k1", code: "CIC-C-0001" });
      },
    });
    await fillRequired();
    await press("Simpan");
    await screen.findByText(/Terjadi gangguan/);
    await press("Simpan");
    expect(await screen.findByText(/sudah tersimpan sebelumnya/)).toBeTruthy();
    const [first, second] = posts();
    expect(second.requestId).toBe(first.requestId);
  });

  it("nomor yang dipakai klien lain diperingatkan; pengguna yang memutuskan", async () => {
    await openForm(OPERATIONS, {
      "POST /api/v1/clients": () =>
        posts().at(-1).confirmSamePhone
          ? ok({ status: "created", id: "k1", code: "CIC-C-0002" }, 201)
          : ok({
              status: "same-phone",
              matches: [{ code: "CIC-C-0001", businessName: "Usaha Lama", isArchived: true }],
            }),
    });
    await fillRequired();
    await press("Simpan");
    const warning = await screen.findByText(/Belum disimpan/);
    const box = within(warning.parentElement as HTMLElement);
    expect(box.getByText(/Usaha Lama \(CIC-C-0001\), terarsip/)).toBeTruthy();
    await press("Tetap simpan");
    expect(await screen.findByText("Klien ditambahkan dengan kode CIC-C-0002.")).toBeTruthy();
    expect(posts().map(({ confirmSamePhone }) => confirmSamePhone)).toEqual([false, true]);
  });

  it("mengganti nomornya menghapus peringatan lama", async () => {
    await openForm(OPERATIONS, {
      "POST /api/v1/clients": () =>
        ok({
          status: "same-phone",
          matches: [{ code: "CIC-C-0001", businessName: "Usaha Lama", isArchived: false }],
        }),
    });
    await fillRequired();
    await press("Simpan");
    await screen.findByText(/Belum disimpan/);
    await enter("Nomor WA pemilik", "9");
    expect(screen.queryByText(/Belum disimpan/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Tetap simpan" })).toBeNull();
  });
});

describe("keadaan berubah selagi penyimpanan berjalan", () => {
  /** Jawaban simpan yang ditahan sampai `answer` dipanggil. */
  function held() {
    let finish: (response: Response) => void = () => {};
    return {
      reply: {
        "POST /api/v1/clients": () => new Promise<Response>((resolve) => (finish = resolve)),
      } as Replies,
      answer: (data: unknown) => act(async () => finish(ok(data))),
    };
  }
  const saved = { status: "created", id: "k1", code: "CIC-C-0001" };

  it("peringatan untuk nomor lama tidak ditampilkan di nomor yang baru diketik", async () => {
    const { reply, answer } = held();
    await openForm(OPERATIONS, reply);
    await fillRequired();
    await press("Simpan");
    await waitFor(() => expect(posts()).toHaveLength(1));
    await userEvent.clear(screen.getByLabelText("Nomor WA pemilik"));
    await enter("Nomor WA pemilik", "+62 999 999 999");
    await answer({
      status: "same-phone",
      matches: [{ code: "CIC-C-0001", businessName: "Usaha Lama", isArchived: false }],
    });
    expect(await screen.findByText(/nomor WA diubah. Tekan Simpan lagi/)).toBeTruthy();
    expect(screen.queryByText(/Usaha Lama/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Tetap simpan" })).toBeNull();
  });

  it("formulir sudah ditutup: hasilnya disampaikan tanpa memindahkan halaman", async () => {
    const { reply, answer } = held();
    const router = await openForm(OPERATIONS, reply);
    await fillRequired();
    await press("Simpan");
    await waitFor(() => expect(posts()).toHaveLength(1));
    await press("Batal");
    await answer(saved);
    expect(await screen.findByText("Klien ditambahkan dengan kode CIC-C-0001.")).toBeTruthy();
    expect(router.state.location.pathname).toBe("/app/klien");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("pesan berhasil tidak muncul lagi saat rinciannya dibuka ulang", async () => {
    const router = await openForm();
    await fillRequired();
    await press("Simpan");
    await screen.findByText("Klien ditambahkan dengan kode CIC-C-0001.");
    // Teksnya ada di halaman sesaat sebelum panelnya dibuka, jadi tombolnya ditunggu.
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    await act(() => router.navigate("/app/klien/k1"));
    expect(await screen.findByText("Pemilik Contoh")).toBeTruthy();
    expect(screen.queryByText(/Klien ditambahkan dengan kode/)).toBeNull();
  });
});

describe("rincian klien", () => {
  it("menampilkan setiap kelompok yang dikirim; nol bukan kosong", async () => {
    openApp("/app/klien/k1", replies(OPERATIONS));
    expect(await screen.findByRole("heading", { name: "Usaha Contoh" })).toBeTruthy();
    const profile = within(screen.getByRole("region", { name: "Profil usaha" }));
    expect(profile.getByText("0")).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Pemilik" })).getByText("Pemilik Contoh"),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Keuangan" })).getByText("Rp10-25 juta"),
    ).toBeTruthy();
  });

  it("kelompok yang tidak dikirim tidak punya judul maupun baris kosong", async () => {
    openApp(
      "/app/klien/k1",
      replies(["clients.read"], { "GET /api/v1/clients/k1": () => ok(asQa) }),
    );
    await screen.findByRole("heading", { name: "Usaha Contoh" });
    for (const name of ["Pemilik", "Keuangan", "Kinerja"])
      expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.queryByText("Alasan tidak lanjut")).toBeNull();
    // Tanpa izin menambah, tombolnya tidak ada.
    expect(screen.queryByRole("button", { name: "Klien" })).toBeNull();
  });

  it("yang tidak ada menampilkan pesannya, bukan data lama", async () => {
    openApp(
      "/app/klien/k1",
      replies(OPERATIONS, {
        "GET /api/v1/clients/k1": () => denied(404, "NOT_FOUND", "Klien ini tidak ditemukan."),
      }),
    );
    expect(await screen.findByText(/Klien ini tidak ditemukan/)).toBeTruthy();
    expect(screen.queryByText("Usaha Contoh")).toBeNull();
  });

  it("Konsultan tidak bisa membuka halamannya dan tidak ada data yang diminta", async () => {
    openApp("/app/klien/k1", replies(["consultants.read"]));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Usaha Contoh")).toBeNull());
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes("/clients"))).toBe(
      false,
    );
  });
});

describe("akun atau izin berganti", () => {
  /** Sesi yang bisa diganti di tengah jalan, seperti login lain di tab sebelah. */
  function session() {
    const client = createQueryClient();
    let user = meData("u1", "Alya", OPERATIONS);
    return {
      client,
      me: { "GET /api/v1/me": () => ok(user) } as Replies,
      become: async (id: string, permissions: string[]) => {
        user = meData(id, "Alya", permissions);
        await act(async () => {
          await client.invalidateQueries({ queryKey: ["me"] });
        });
      },
    };
  }
  const cached = (client: ReturnType<typeof createQueryClient>) =>
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    );

  it("jawaban simpan yang terlambat tidak membuka klien di akun baru", async () => {
    const { client, me, become } = session();
    let finish: (response: Response) => void = () => {};
    const router = await openForm(
      OPERATIONS,
      {
        ...me,
        "POST /api/v1/clients": () => new Promise<Response>((resolve) => (finish = resolve)),
      },
      client,
    );
    await fillRequired();
    await press("Simpan");
    await waitFor(() => expect(posts()).toHaveLength(1));
    await become("u2", MARKETING);
    await waitFor(() => expect(screen.queryByLabelText("Nama usaha")).toBeNull());
    await act(async () => finish(ok({ status: "created", id: "k1", code: "CIC-C-0001" }, 201)));
    expect(screen.queryByText(/CIC-C-0001/)).toBeNull();
    expect(router.state.location.pathname).not.toBe("/app/klien/k1");
  });

  it("izin berubah saat formulir terbuka: isian dibuang dan bagiannya mengikuti izin baru", async () => {
    const { client, me, become } = session();
    await openForm(OPERATIONS, me, client);
    await fillRequired();
    expect(screen.getByLabelText("Omzet per bulan")).toBeTruthy();
    await become("u1", MARKETING);
    expect(await screen.findByText(/Izin Anda berubah, jadi formulir dikosongkan/)).toBeTruthy();
    const name = await screen.findByLabelText<HTMLInputElement>("Nama usaha");
    expect(name.value).toBe("");
    expect(screen.queryByLabelText("Omzet per bulan")).toBeNull();
  });

  it("izin dikurangi saat rincian terbuka: data lama hilang dari layar dan cache", async () => {
    const { client, me, become } = session();
    let detail: unknown = full;
    openApp(
      "/app/klien/k1",
      replies(OPERATIONS, { ...me, "GET /api/v1/clients/k1": () => ok(detail) }),
      client,
    );
    expect(await screen.findByText("Rp10-25 juta")).toBeTruthy();
    detail = asQa;
    await become("u1", ["clients.read"]);
    expect(await screen.findByRole("heading", { name: "Usaha Contoh" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Rp10-25 juta")).toBeNull());
    expect(screen.queryByText("Pemilik Contoh")).toBeNull();
    await waitFor(() => expect(cached(client)).not.toMatch(/Pemilik Contoh|Rp10-25/));
  });

  it("akun berganti saat rincian terbuka: kliennya tidak dibuka lagi untuk akun baru", async () => {
    const { client, me, become } = session();
    const router = openApp("/app/klien/k1", replies(OPERATIONS, me), client);
    await screen.findByText("Pemilik Contoh");
    const reads = () =>
      vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith("/clients/k1")).length;
    const before = reads();
    await become("u2", OPERATIONS);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(reads()).toBe(before);
    expect(router.state.location.pathname).not.toBe("/app/klien/k1");
    await waitFor(() => expect(cached(client)).not.toContain("Pemilik Contoh"));
  });

  it("server menolak karena akunnya berganti: tidak ada yang dibuka, alasannya disampaikan", async () => {
    const router = await openForm(OPERATIONS, {
      "POST /api/v1/clients": () => denied(409, "ACTOR_MISMATCH", "Akun berganti."),
    });
    await fillRequired();
    await press("Simpan");
    expect(
      await screen.findByText(/Akun yang masuk berubah, jadi tidak ada yang disimpan/),
    ).toBeTruthy();
    expect(router.state.location.pathname).toBe("/app/klien");
  });
});
