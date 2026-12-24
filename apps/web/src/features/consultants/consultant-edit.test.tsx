import { EXPECTED_ACTOR_HEADER } from "@cic/contracts";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../test/render-app";

const MANAGER = ["consultants.read", "consultants.manage", "consultants.private.read"];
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
  expertiseIds: ["e1", "e-off"],
  expertise: ["Pemasaran", "Strategi"],
  businessSectorIds: [],
  businessSectors: [],
  serviceProvinceCodes: ["32"],
  serviceProvinces: ["Jawa Barat"],
  currentActivity: null,
  joinedOn: "2026-01-15",
  isAvailable: true,
  archivedAt: null as string | null,
  version: 4,
};
const contact = {
  email: "rahma@contoh.test",
  phoneE164: "+6281200000001",
  personalMeetingUrl: null,
  internalNotes: "Catatan rahasia",
  isHiddenOnLanding: false,
};
type Answer = Response | Promise<Response>;
const json = (data: unknown) => Response.json({ data });

/** Server kecil: penulisan mengubah `current`, dan rincian selalu membacanya. */
async function open(permissions = MANAGER, search = "") {
  const server = {
    current: { ...profile },
    user: "u1",
    permissions,
    write: null as null | (() => Answer),
    detail: null as null | (() => Answer),
  };
  const saved = (change: object) => {
    if (server.write) return server.write();
    server.current = { ...server.current, ...change, version: server.current.version + 1 };
    return json({ id: "c1", version: server.current.version });
  };
  const lastBody = () => JSON.parse(String(vi.mocked(fetch).mock.calls.at(-1)?.[1]?.body));
  const client = createQueryClient();
  const router = openApp(
    `/app/konsultan/c1${search}`,
    {
      "GET /api/v1/me": () => json(meData(server.user, "Alya", server.permissions)),
      "GET /api/v1/consultants": () =>
        Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
      "GET /api/v1/consultants/filter-options": () => json([]),
      "GET /api/v1/consultants/form-options": () =>
        json([
          { id: "o1", set: "class_origin", label: "AKBS" },
          { id: "b1", set: "batch", label: "AKBS Angkatan 3" },
          { id: "e1", set: "expertise", label: "Pemasaran" },
          { id: "e2", set: "expertise", label: "SDM" },
        ]),
      "GET /api/v1/regions/provinces": () => json([{ code: "32", name: "Jawa Barat" }]),
      "GET /api/v1/regions/cities": () =>
        json([
          { code: "3201", provinceCode: "32", name: "Kabupaten Bogor" },
          { code: "3273", provinceCode: "32", name: "Kota Bandung" },
        ]),
      "GET /api/v1/consultants/c1": () =>
        server.detail?.() ??
        json(
          server.permissions.includes("consultants.private.read")
            ? { ...server.current, ...contact }
            : server.current,
        ),
      "PATCH /api/v1/consultants/c1": () => {
        const { version: _, ...change } = lastBody();
        return saved(change);
      },
      "POST /api/v1/consultants/c1/archive": () => saved({ archivedAt: "2026-12-23T00:00:00Z" }),
      "POST /api/v1/consultants/c1/restore": () => saved({ archivedAt: null }),
    },
    client,
  );
  await screen.findByRole("heading", { name: "Rahma Contoh" });
  return { client, router, server };
}
const writes = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "PATCH" || init?.method === "POST")
    .map(([url, init]) => ({
      url: String(url).replace("/api/v1/consultants/c1", ""),
      body: JSON.parse(String(init?.body)),
      actor: new Headers(init?.headers).get(EXPECTED_ACTOR_HEADER),
    }));
const click = (name: string, scope: HTMLElement = document.body) =>
  userEvent.click(within(scope).getByRole("button", { name }));
const form = () => screen.findByRole("dialog", { name: "Ubah konsultan" });
async function openForm() {
  await click("Ubah");
  await screen.findByLabelText("Nama panggilan");
  return form();
}
async function retype(label: string, text: string) {
  await userEvent.clear(screen.getByLabelText(label));
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
}

describe("mengubah konsultan", () => {
  it("terisi data tersimpan, dan hanya mengirim kolom yang diubah beserta versinya", async () => {
    await open();
    await openForm();
    expect((screen.getByLabelText("Email") as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByLabelText("Domisili") as HTMLSelectElement).value).toBe("3201");
    await screen.findByRole("option", { name: "Kota Bandung" });
    expect((screen.getByLabelText("Domisili") as HTMLSelectElement).value).toBe("3201");
    expect((screen.getByLabelText("Strategi (nonaktif)") as HTMLInputElement).checked).toBe(true);

    await retype("Nama panggilan", "Ama");
    await userEvent.clear(screen.getByLabelText("Catatan internal"));
    await userEvent.selectOptions(screen.getByLabelText("Domisili"), "3273");
    await userEvent.click(screen.getByLabelText("SDM"));
    await click("Simpan");
    expect(await screen.findByText("Perubahan disimpan.")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Ubah konsultan" })).toBeNull();
    expect(writes()).toEqual([
      {
        url: "",
        actor: "u1",
        body: {
          version: 4,
          nickname: "Ama",
          cityCode: "3273",
          expertiseIds: expect.arrayContaining(["e1", "e2", "e-off"]),
          internalNotes: null,
        },
      },
    ]);
    expect(screen.getByText("Ama")).toBeTruthy();
  });

  it("tanpa perubahan atau dengan isian salah tidak memanggil server", async () => {
    await open();
    await openForm();
    await click("Simpan");
    expect(await screen.findByText("Belum ada yang diubah.")).toBeTruthy();
    await userEvent.clear(screen.getByLabelText("Nama panggilan"));
    await click("Simpan");
    expect(await screen.findByText("Isi nama panggilan.")).toBeTruthy();
    expect(writes()).toEqual([]);
  });

  it("menampilkan nomor WA ganda di isiannya", async () => {
    const { server } = await open();
    await openForm();
    server.write = () =>
      denied(400, "VALIDATION_FAILED", "Periksa", { phoneE164: "Nomor WA ini sudah dipakai." });
    await retype("Nomor WA", "+6281200000002");
    await click("Simpan");
    expect(await screen.findByText("Nomor WA ini sudah dipakai.")).toBeTruthy();
  });

  it("versi usang: tidak menimpa, lalu memuat data terbaru", async () => {
    const { server } = await open();
    await openForm();
    await retype("Nama panggilan", "Punyaku");
    server.current = { ...server.current, nickname: "Punya orang lain", version: 9 };
    server.write = () => denied(409, "STALE_VERSION", "Data ini sudah diubah.");
    await click("Simpan");
    expect((await screen.findByRole("alert")).textContent).toContain("diubah orang lain");
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    server.write = null;
    await click("Muat data terbaru");
    await waitFor(() =>
      expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe(
        "Punya orang lain",
      ),
    );
    await retype("Nama panggilan", "Punyaku");
    await click("Simpan");
    await screen.findByText("Perubahan disimpan.");
    expect(writes().at(-1)?.body).toEqual({ version: 9, nickname: "Punyaku" });
  });
});

describe("ketersediaan, arsip, dan pulihkan", () => {
  it("ketersediaan langsung disimpan dengan versi terbaru", async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText("Ubah ketersediaan"), "no");
    expect(await screen.findByText("Ketersediaan disimpan.")).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Ubah ketersediaan"), "yes");
    await waitFor(() => expect(writes()).toHaveLength(2));
    expect(writes().map((write) => write.body)).toEqual([
      { version: 4, isAvailable: false },
      { version: 5, isAvailable: true },
    ]);
  });

  it("arsip lewat konfirmasi, lalu hanya bisa dipulihkan; filter daftar tetap", async () => {
    const { router } = await open(MANAGER, "?q=rahma&page=2");
    await click("Arsipkan");
    const confirm = await screen.findByRole("dialog", { name: "Arsipkan Rahma Contoh?" });
    expect(confirm.textContent).toContain("akun masuknya tidak dinonaktifkan");
    await click("Batal", confirm);
    expect(writes()).toEqual([]);

    await click("Arsipkan");
    await click("Arsipkan", await screen.findByRole("dialog", { name: "Arsipkan Rahma Contoh?" }));
    expect(await screen.findByText("Profil diarsipkan.")).toBeTruthy();
    expect(screen.getByText("Terarsip", { selector: "dialog *" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
    expect(screen.queryByLabelText("Ubah ketersediaan")).toBeNull();
    expect(screen.queryByRole("dialog", { name: /Pulihkan/ })).toBeNull();

    await click("Pulihkan");
    await click("Pulihkan", await screen.findByRole("dialog", { name: "Pulihkan Rahma Contoh?" }));
    expect(await screen.findByText("Profil dipulihkan.")).toBeTruthy();
    expect(writes()).toEqual([
      { url: "/archive", body: { version: 4 }, actor: "u1" },
      { url: "/restore", body: { version: 5 }, actor: "u1" },
    ]);
    await click("Tutup");
    expect(router.state.location.search).toBe("?q=rahma&page=2");
  });

  it("konflik pengguna membuang konfirmasi tanpa mengulang arsip", async () => {
    const { server } = await open();
    server.write = () => denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti.");
    await click("Arsipkan");
    await click("Arsipkan", await screen.findByRole("dialog", { name: "Arsipkan Rahma Contoh?" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Arsipkan/ })).toBeNull());
    expect(await screen.findByRole("button", { name: "Arsipkan" })).toBeTruthy();
    expect(writes()).toHaveLength(1);
  });

  it("arsip dengan versi usang menampilkan alasannya dan memuat versi terbaru", async () => {
    const { server } = await open();
    server.current = { ...server.current, nickname: "Terbaru", version: 8 };
    server.write = () => denied(409, "STALE_VERSION", "Data ini sudah diubah.");
    await click("Arsipkan");
    await click("Arsipkan", await screen.findByRole("dialog", { name: "Arsipkan Rahma Contoh?" }));
    expect((await screen.findByRole("alert")).textContent).toContain("diubah orang lain");
    expect(await screen.findByText("Terbaru")).toBeTruthy();
  });

  it("tindakan mengikuti izin", async () => {
    await open(["consultants.read"]);
    for (const name of ["Ubah", "Arsipkan"])
      expect(screen.queryByRole("button", { name })).toBeNull();
    expect(screen.queryByLabelText("Ubah ketersediaan")).toBeNull();
  });

  it("pengelola tanpa izin kolom bisa mengarsipkan, tetapi tidak membuka formulir kontak", async () => {
    await open(["consultants.read", "consultants.manage"]);
    expect(screen.getByRole("button", { name: "Arsipkan" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
  });
});

describe("isian pribadi tidak bertahan saat pengguna atau aksesnya berubah", () => {
  const gone = async () => {
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Ubah konsultan" })).toBeNull(),
    );
    expect(screen.queryByDisplayValue("Catatan rahasia")).toBeNull();
  };

  it.each([
    ["pengguna lain dengan izin sama", "u2", MANAGER],
    ["izin kolom dicabut", "u1", ["consultants.read", "consultants.manage"]],
  ])("%s: formulir ubah ditutup, juga setelah kembali", async (_, user, permissions) => {
    const { client, server } = await open();
    await openForm();
    Object.assign(server, { user, permissions });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await gone();
    Object.assign(server, { user: "u1", permissions: MANAGER });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await gone();
  });

  it("server menolak karena akun berganti di tab lain: isian dibuang", async () => {
    const { server } = await open();
    await openForm();
    await retype("Nama panggilan", "Punyaku");
    server.user = "u2";
    server.write = () => denied(409, "ACTOR_MISMATCH", "Akun yang masuk sudah berganti.");
    await click("Simpan");
    await gone();
    expect(writes()[0]?.actor).toBe("u1");
  });

  it("rincian ditolak 403: formulir dibuang; gangguan 500: isian dipertahankan", async () => {
    const { client, server } = await open();
    await openForm();
    await retype("Nama panggilan", "Punyaku");
    server.detail = () => denied(500, "INTERNAL", "Gangguan.");
    await act(() => client.invalidateQueries({ queryKey: ["consultants", "detail"] }));
    expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe("Punyaku");
    server.detail = () => denied(403, "FORBIDDEN", "Ditolak.");
    await act(() => client.invalidateQueries({ queryKey: ["consultants", "detail"] }));
    await gone();
    server.detail = null;
    await act(() => client.invalidateQueries({ queryKey: ["consultants", "detail"] }));
    await gone();
  });

  it("konfirmasi arsip ikut ditutup saat pengguna berganti", async () => {
    const { client, server } = await open();
    await click("Arsipkan");
    await screen.findByRole("dialog", { name: "Arsipkan Rahma Contoh?" });
    server.user = "u2";
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Arsipkan/ })).toBeNull());
    expect(writes()).toEqual([]);
  });
});
