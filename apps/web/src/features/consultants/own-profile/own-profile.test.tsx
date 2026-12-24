import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../../test/render-app";

const CONSULTANT = ["consultants.read:own", "consultants.manage:own"];
const profile = {
  id: "c1",
  code: "CIC-K-0001",
  name: "Rahma Contoh",
  nickname: "Rahma",
  gender: "female",
  cityCode: "3201",
  cityName: "Kabupaten Bogor",
  provinceCode: "32",
  provinceName: "Jawa Barat",
  classOriginOptionId: "o1",
  classOriginLabel: "AKBS",
  cohortOptionId: "b1",
  cohortLabel: "AKBS Angkatan 3",
  expertiseIds: ["e1"],
  expertise: ["Pemasaran"],
  businessSectorIds: [],
  businessSectors: [],
  serviceProvinceCodes: ["32"],
  serviceProvinces: ["Jawa Barat"],
  currentActivity: null as string | null,
  joinedOn: "2026-01-15",
  isAvailable: true,
  archivedAt: null as string | null,
  version: 4,
  email: "rahma@contoh.test",
  phoneE164: "+6281200000001",
  personalMeetingUrl: null as string | null,
};
const MANAGER = ["consultants.read", "consultants.manage", "consultants.private.read"];
type Answer = Response | Promise<Response>;
const json = (data: unknown) => Response.json({ data });
const mismatch = () => denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti.");
const later = () => {
  let answer: (response: Response) => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return { promise, answer: (response: Response) => act(async () => answer(response)) };
};

function start(
  path = "/app/profil",
  current: typeof profile | null = profile,
  permissions: string[] = CONSULTANT,
) {
  const server = {
    current,
    me: (): Answer => json(meData("u1", "Rahma", permissions)),
    read: null as null | (() => Answer),
    write: null as null | (() => Answer),
  };
  const save = () => {
    if (server.write) return server.write();
    const { version: _, ...change } = writes().at(-1)?.body ?? {};
    if (server.current)
      server.current = { ...server.current, ...change, version: server.current.version + 1 };
    return json({ id: "c1", version: server.current?.version });
  };
  const client = createQueryClient();
  const router = openApp(
    path,
    {
      "GET /api/v1/me": () => server.me(),
      "GET /api/v1/me/consultant-profile": () => server.read?.() ?? json(server.current),
      "PATCH /api/v1/me/consultant-profile": save,
      "PUT /api/v1/me/consultant-profile/availability": save,
      "GET /api/v1/regions/provinces": () =>
        json([
          { code: "31", name: "DKI Jakarta" },
          { code: "32", name: "Jawa Barat" },
        ]),
      "GET /api/v1/regions/cities": () =>
        json([
          { code: "3201", provinceCode: "32", name: "Kabupaten Bogor" },
          { code: "3273", provinceCode: "32", name: "Kota Bandung" },
        ]),
    },
    client,
  );
  return { client, router, server };
}
const requests = (method: string) =>
  vi.mocked(fetch).mock.calls.filter(([, init]) => (init?.method ?? "GET") === method);
const writes = () =>
  [...requests("PATCH"), ...requests("PUT")].map(([url, init]) => ({
    url: String(url).replace("/api/v1/me/consultant-profile", ""),
    body: JSON.parse(String(init?.body)),
    actor: new Headers(init?.headers).get(EXPECTED_ACTOR_HEADER),
  }));
const openForm = async () => {
  await userEvent.click(await screen.findByRole("button", { name: "Ubah profil" }));
  return screen.findByRole("dialog", { name: "Ubah profil saya" });
};
const retype = async (label: string, text: string) => {
  await userEvent.clear(screen.getByLabelText(label));
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
};
const save = () => userEvent.click(screen.getByRole("button", { name: "Simpan" }));
const toggle = () => screen.findByRole("switch", { name: "Bersedia menerima proyek baru" });
const formClosed = () =>
  waitFor(() => expect(screen.queryByRole("dialog", { name: "Ubah profil saya" })).toBeNull());

describe("Profil Saya", () => {
  it("menampilkan data sendiri dan menu Profil, tanpa menu pengelola atau data internal", async () => {
    start();
    expect(await screen.findByRole("heading", { name: "Rahma Contoh" })).toBeTruthy();
    expect(screen.getByText("rahma@contoh.test")).toBeTruthy();
    for (const text of ["Catatan internal", "Landing page", "Data internal"])
      expect(screen.queryByText(text)).toBeNull();
    const nav = within(screen.getByRole("navigation", { name: "Menu utama" }));
    expect(nav.getByRole("link", { name: "Profil" })).toBeTruthy();
    expect(nav.queryByRole("link", { name: "Konsultan" })).toBeNull();
    // Sakelar dan halaman memakai satu permintaan yang sama.
    await toggle();
    expect(
      requests("GET").filter(([url]) => String(url).endsWith("/me/consultant-profile")),
    ).toHaveLength(1);
  });

  it("Konsultan yang membuka alamat daftar mendapat penjelasan, tanpa memanggil API daftar", async () => {
    start("/app/konsultan");
    expect(await screen.findByRole("heading", { name: "Tidak punya akses" })).toBeTruthy();
    expect(requests("GET").some(([url]) => String(url).startsWith("/api/v1/consultants"))).toBe(
      false,
    );
  });

  it("hanya mengirim kolom yang diubah, beserta versi dan pengguna yang mengisinya", async () => {
    start();
    await openForm();
    for (const label of ["Nama lengkap", "Email", "Angkatan", "Catatan internal"])
      expect(screen.queryByLabelText(label)).toBeNull();
    await screen.findByRole("option", { name: "Kota Bandung" });
    expect((screen.getByLabelText("Domisili") as HTMLSelectElement).value).toBe("3201");
    await userEvent.selectOptions(screen.getByLabelText("Domisili"), "3273");
    await retype("Nomor WA", "+62 812-0000-0009");
    await retype("Aktivitas saat ini", "Pendamping UMKM");
    await save();
    expect(await screen.findByText("Profil disimpan.")).toBeTruthy();
    await formClosed();
    expect(writes()).toEqual([
      {
        url: "",
        actor: "u1",
        body: {
          version: 4,
          cityCode: "3273",
          phoneE164: "+6281200000009",
          currentActivity: "Pendamping UMKM",
        },
      },
    ]);
  });

  it("isian kosong, salah, atau tidak berubah ditahan sebelum server", async () => {
    start();
    await openForm();
    await save();
    expect(await screen.findByText("Belum ada yang diubah.")).toBeTruthy();
    await userEvent.clear(screen.getByLabelText("Nama panggilan"));
    await retype("Nomor WA", "0812");
    await userEvent.selectOptions(screen.getByLabelText("Provinsi"), "31");
    await retype("Link rapat pribadi", "http://contoh.test");
    await save();
    for (const message of [
      "Isi nama panggilan.",
      "Pilih kota atau kabupaten.",
      "Gunakan tautan HTTPS.",
      /diawali \+, misalnya/,
    ])
      expect(await screen.findByText(message)).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it("WA yang dipakai akun lain tampil di isiannya", async () => {
    const { server } = start();
    await openForm();
    server.write = () =>
      denied(400, "VALIDATION_FAILED", "Periksa", { phoneE164: "Nomor WA ini sudah dipakai." });
    await retype("Nomor WA", "+6281200000009");
    await save();
    expect(await screen.findByText("Nomor WA ini sudah dipakai.")).toBeTruthy();
  });

  it("versi usang tidak menimpa, dan bisa memuat data terbaru", async () => {
    const { server } = start();
    await openForm();
    await retype("Nama panggilan", "Punyaku");
    server.current = { ...profile, nickname: "Dari Pusat", version: 8 };
    server.write = () => denied(409, "STALE_VERSION", "Data ini sudah diubah.");
    await save();
    await userEvent.click(await screen.findByRole("button", { name: "Muat data terbaru" }));
    await waitFor(() =>
      expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe(
        "Dari Pusat",
      ),
    );
  });

  it("akun tanpa profil mendapat penjelasan", async () => {
    start("/app/profil", null);
    expect(await screen.findByText("Anda belum punya profil konsultan")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("profil terarsip bisa dilihat, tanpa tombol ubah atau sakelar", async () => {
    start("/app/profil", { ...profile, archivedAt: "2026-12-23T00:00:00Z" });
    expect(await screen.findByText("Profil Anda diarsipkan.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Rahma Contoh" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ubah profil" })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("kegagalan memuat bisa dicoba lagi", async () => {
    const { server } = start();
    server.read = () => denied(403, "FORBIDDEN", "Ditolak server.");
    expect(await screen.findByText("Ditolak server.")).toBeTruthy();
    server.read = null;
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await screen.findByRole("heading", { name: "Rahma Contoh" })).toBeTruthy();
  });
});

describe("menu menurut peran", () => {
  const menus = async () => {
    const nav = await screen.findByRole("navigation", { name: "Menu utama" });
    return within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter((label) => label === "Konsultan" || label === "Profil");
  };

  it.each([
    ["konsultan saja", CONSULTANT, ["Profil"], true],
    ["pengelola saja", MANAGER, ["Konsultan"], false],
    ["pengelola sekaligus konsultan", [...MANAGER, ...CONSULTANT], ["Konsultan", "Profil"], true],
    ["QA sekaligus konsultan", ["consultants.read", ...CONSULTANT], ["Konsultan", "Profil"], true],
    ["member atau akun tanpa izin", [], [], false],
  ])("%s", async (_, permissions, expected, own) => {
    start("/app", profile, permissions);
    expect(await menus()).toEqual(expected);
    if (own) expect(await toggle()).toBeTruthy();
    else expect(screen.queryByRole("switch")).toBeNull();
  });

  it("pengelola sekaligus konsultan mengubah profilnya sendiri", async () => {
    start("/app/profil", profile, [...MANAGER, ...CONSULTANT]);
    await openForm();
    await retype("Nama panggilan", "Ama");
    await save();
    expect(await screen.findByText("Profil disimpan.")).toBeTruthy();
    expect(writes()).toEqual([{ url: "", body: { version: 4, nickname: "Ama" }, actor: "u1" }]);
  });

  it("peran gabungan tanpa profil tetap mendapat penjelasan yang sama", async () => {
    start("/app/profil", null, [...MANAGER, ...CONSULTANT]);
    expect(await screen.findByText("Anda belum punya profil konsultan")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it.each([
    ["pengelola saja", MANAGER],
    ["member atau akun tanpa izin", []],
  ])("%s tidak bisa membuka alamat Profil Saya", async (_, permissions) => {
    start("/app/profil", profile, permissions);
    expect(await screen.findByRole("heading", { name: "Tidak punya akses" })).toBeTruthy();
    expect(requests("GET")).toHaveLength(1);
  });
});

describe("sakelar Bersedia", () => {
  it("langsung menyimpan dengan versi terbaru dan menjelaskan akibatnya", async () => {
    start("/app");
    const control = await toggle();
    expect(control.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(control);
    expect(await screen.findByText("Anda tidak muncul di pilihan proyek baru.")).toBeTruthy();
    await waitFor(async () => expect((await toggle()).getAttribute("aria-checked")).toBe("false"));
    await userEvent.click(await toggle());
    expect(await screen.findByText("Anda bersedia menerima proyek baru.")).toBeTruthy();
    expect(writes()).toEqual([
      { url: "/availability", body: { version: 4, isAvailable: false }, actor: "u1" },
      { url: "/availability", body: { version: 5, isAvailable: true }, actor: "u1" },
    ]);
  });

  it("gagal: keadaan tetap mengikuti server dan alasannya tampil", async () => {
    const { server } = start("/app");
    server.write = () => denied(409, "STALE_VERSION", "Data ini sudah diubah.");
    await userEvent.click(await toggle());
    expect(await screen.findByText(/baru saja diubah di tempat lain/)).toBeTruthy();
    expect((await toggle()).getAttribute("aria-checked")).toBe("true");
    expect(writes()).toHaveLength(1);
  });

  it("tidak meminta data untuk pengelola yang bukan konsultan", async () => {
    start("/app", null, MANAGER);
    await screen.findByRole("link", { name: "Konsultan" });
    expect(screen.queryByRole("switch")).toBeNull();
    expect(requests("GET")).toHaveLength(1);
  });
});

/** Sakelar di header tidak dibuat ulang saat akun berganti, jadi penjagaannya hanya di penulisannya. */
describe("sakelar Bersedia saat akun berganti", () => {
  afterEach(() => onlineManager.setOnline(true));
  const DONE = "Anda tidak muncul di pilihan proyek baru.";
  const other = (client: ReturnType<typeof createQueryClient>, permissions = CONSULTANT) =>
    act(() => client.setQueryData(["me"], { data: meData("u2", "Orang Lain", permissions) }));

  it("tertahan karena offline: tidak pernah terkirim atas nama akun baru", async () => {
    const { client } = start("/app");
    await toggle();
    act(() => onlineManager.setOnline(false));
    await userEvent.click(await toggle());
    other(client);
    await act(async () => onlineManager.setOnline(true));
    expect(await screen.findByText(/Akun yang masuk berubah/)).toBeTruthy();
    expect(writes()).toEqual([]);
    expect(screen.queryByText(DONE)).toBeNull();
  });

  it.each([
    ["peran sama", CONSULTANT],
    ["peran lain", MANAGER],
  ])(
    "jawaban berhasil yang terlambat tidak diumumkan ke akun dengan %s",
    async (_, permissions) => {
      const { client, server } = start("/app");
      const slow = later();
      server.write = () => slow.promise;
      await userEvent.click(await toggle());
      await waitFor(() => expect(writes()).toHaveLength(1));
      other(client, permissions);
      await slow.answer(json({ id: "c1", version: 5 }));
      expect(writes()).toHaveLength(1);
      expect(writes()[0]?.actor).toBe("u1");
      expect(screen.queryByText(DONE)).toBeNull();
    },
  );

  it("tanpa pergantian akun tetap tersimpan dan diumumkan", async () => {
    start("/app");
    await userEvent.click(await toggle());
    expect(await screen.findByText(DONE)).toBeTruthy();
    expect(writes()).toEqual([
      { url: "/availability", body: { version: 4, isAvailable: false }, actor: "u1" },
    ]);
  });
});

describe("isian tidak bertahan saat pengguna berganti", () => {
  it("ditolak karena bukan pengguna yang membuka: dibuang sebelum /me terjawab, tanpa diulang", async () => {
    const { server } = start();
    await openForm();
    await retype("Nama panggilan", "Punyaku");
    server.write = mismatch;
    const reading = later();
    server.me = () => reading.promise;
    await save();
    await formClosed();
    expect(screen.queryByDisplayValue("Punyaku")).toBeNull();
    // Belum bisa dibuka lagi sampai pengguna yang masuk diperiksa ulang.
    const edit = screen.queryByRole("button", { name: "Ubah profil" }) as HTMLButtonElement | null;
    expect(edit === null || edit.disabled).toBe(true);

    // Pengguna semula sudah masuk lagi: isian tetap tidak kembali.
    server.me = () => json(meData("u1", "Rahma", CONSULTANT));
    await reading.answer(json(meData("u1", "Rahma", CONSULTANT)));
    expect(await screen.findByText(/tidak ada yang disimpan/)).toBeTruthy();
    await formClosed();
    server.write = null;
    await openForm();
    expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe("Rahma");
    expect(writes()).toHaveLength(1);
  });

  it("sakelar yang ditolak tidak diulang dan tidak berubah", async () => {
    const { server } = start("/app");
    server.write = mismatch;
    await userEvent.click(await toggle());
    expect(await screen.findByText(/tidak ada yang disimpan/)).toBeTruthy();
    await waitFor(async () => expect((await toggle()).getAttribute("aria-checked")).toBe("true"));
    expect(writes()).toHaveLength(1);
  });

  it("pengguna lain yang diketahui dari /me: formulir dan data lama hilang", async () => {
    const { client, server } = start();
    await openForm();
    server.me = () => json(meData("u2", "Budi", CONSULTANT));
    server.current = { ...profile, name: "Budi Contoh", email: "budi@contoh.test" };
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await formClosed();
    expect(await screen.findByRole("heading", { name: "Budi Contoh" })).toBeTruthy();
    expect(document.body.textContent).not.toContain("rahma@contoh.test");
    const cached = client
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data);
    expect(JSON.stringify(cached)).not.toContain("rahma@contoh.test");
  });

  it("jawaban simpan yang terlambat tidak mengubah layar pengguna baru", async () => {
    const { client, server } = start();
    await openForm();
    const late = later();
    server.write = () => late.promise;
    await retype("Nama panggilan", "Punyaku");
    await save();
    await waitFor(() => expect(writes()).toHaveLength(1));
    server.me = () => json(meData("u2", "Budi", CONSULTANT));
    server.current = { ...profile, name: "Budi Contoh" };
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await screen.findByRole("heading", { name: "Budi Contoh" });
    await late.answer(json({ id: "c1", version: 5 }));
    expect(screen.queryByText("Profil disimpan.")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
