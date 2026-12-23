import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { denied, openApp, type Replies, signedIn } from "../../../test/render-app";

const MANAGER = ["consultants.read", "consultants.manage", "consultants.private.read"];

const detail = {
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
  currentActivity: null,
  joinedOn: "2026-01-15",
  isAvailable: true,
  archivedAt: null,
  version: 1,
};
const privateDetail = {
  ...detail,
  email: "rahma@contoh.test",
  phoneE164: "+6281200000001",
  personalMeetingUrl: null,
  internalNotes: "Catatan rahasia",
  isHiddenOnLanding: false,
};
const options = [
  { id: "o1", set: "class_origin", label: "AKBS" },
  { id: "b1", set: "batch", label: "AKBS Angkatan 3" },
  { id: "e1", set: "expertise", label: "Pemasaran" },
  { id: "e2", set: "expertise", label: "SDM" },
  { id: "s1", set: "business_sector", label: "Kuliner" },
];
const accounts = [
  { id: "u9", name: "Farhan", email: "farhan@contoh.test", status: "active", version: 3 },
];

const replies = (extra: Replies = {}): Replies => ({
  ...signedIn(...MANAGER),
  "GET /api/v1/consultants": () =>
    Response.json({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
  "GET /api/v1/consultants/filter-options": () => Response.json({ data: [] }),
  "GET /api/v1/consultants/form-options": () => Response.json({ data: options }),
  "GET /api/v1/consultants/linkable-users": () => Response.json({ data: accounts }),
  "GET /api/v1/regions/provinces": () =>
    Response.json({
      data: [
        { code: "31", name: "DKI Jakarta" },
        { code: "32", name: "Jawa Barat" },
      ],
    }),
  "GET /api/v1/regions/cities": () =>
    Response.json({ data: [{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }] }),
  "GET /api/v1/consultants/c1": () => Response.json({ data: privateDetail }),
  ...extra,
});
const created = () => Response.json({ data: { id: "c1", code: "CIC-K-0001" } }, { status: 201 });
const posted = () => {
  const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "POST");
  return call && { url: String(call[0]), body: JSON.parse(String(call[1]?.body)) };
};

/** Filter daftar di belakang dialog memakai label yang sama. */
const inForm = (label: string) => screen.getByLabelText(label, { selector: "dialog *" });

/** Menempel sekaligus: mengetik per huruf merender ulang formulir panjang ini di setiap huruf. */
async function enter(label: string, text: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(text);
}
async function openForm(extra: Replies = {}) {
  const router = openApp("/app/konsultan", replies(extra));
  await userEvent.click(await screen.findByRole("button", { name: "Konsultan" }));
  await screen.findByLabelText("Nama panggilan");
  return router;
}
async function fillProfile() {
  await enter("Nama panggilan", "Rahma");
  await userEvent.selectOptions(screen.getByLabelText("Jenis kelamin"), "female");
  await userEvent.selectOptions(inForm("Provinsi"), "32");
  await screen.findByText("Kabupaten Bogor");
  await userEvent.selectOptions(screen.getByLabelText("Domisili"), "3201");
  await userEvent.selectOptions(inForm("Asal kelas"), "o1");
  await userEvent.selectOptions(screen.getByLabelText("Angkatan"), "b1");
  await userEvent.click(screen.getByLabelText("Pemasaran"));
}
async function fillAccount() {
  await enter("Nama lengkap", "Rahma Contoh");
  await enter("Nomor WA", "+62 812-0000-0001");
  await enter("Email", "rahma@contoh.test");
}
const save = () => userEvent.click(screen.getByRole("button", { name: "Simpan" }));
const box = (name: string) => screen.getByRole("checkbox", { name }) as HTMLInputElement;

describe("menambah konsultan", () => {
  it("membuat akun baru, lalu membuka rinciannya dengan keterangan akun nonaktif", async () => {
    const router = await openForm({ "POST /api/v1/consultants": created });
    await fillAccount();
    await fillProfile();
    await save();

    expect(await screen.findByText(/belum bisa dipakai masuk/)).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Rahma Contoh" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/app/konsultan/c1");
    expect(posted()?.url).toBe("/api/v1/consultants");
    expect(posted()?.body).toEqual({
      name: "Rahma Contoh",
      email: "rahma@contoh.test",
      phoneE164: "+6281200000001",
      nickname: "Rahma",
      gender: "female",
      cityCode: "3201",
      classOriginOptionId: "o1",
      cohortOptionId: "b1",
      joinedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      expertiseIds: ["e1"],
      businessSectorIds: [],
      serviceProvinceCodes: ["32"],
      currentActivity: null,
      personalMeetingUrl: null,
      internalNotes: null,
    });
  });

  it("menandai isian yang kosong atau salah tanpa memanggil server", async () => {
    await openForm();
    await enter("Nomor WA", "0812345678");
    await enter("Link rapat pribadi", "http://contoh.test");
    await save();
    for (const message of [
      "Isi nama lengkap.",
      "Isi nama panggilan.",
      "Pilih kota atau kabupaten.",
      "Pilih asal kelas.",
      "Pilih minimal satu expertise.",
      "Pilih minimal satu wilayah tugas.",
      "Gunakan tautan HTTPS.",
      /diawali \+, misalnya/,
    ])
      expect(await screen.findByText(message)).toBeTruthy();
    expect(posted()).toBeUndefined();
  });

  it("mengisi wilayah tugas dari domisili, tetapi tidak menimpa pilihan pengguna", async () => {
    await openForm();
    await userEvent.selectOptions(inForm("Provinsi"), "32");
    await waitFor(() => expect(box("Jawa Barat").checked).toBe(true));
    await userEvent.selectOptions(inForm("Provinsi"), "31");
    await waitFor(() => expect(box("DKI Jakarta").checked).toBe(true));
    expect(box("Jawa Barat").checked).toBe(false);

    await userEvent.click(box("Jawa Barat"));
    await userEvent.selectOptions(inForm("Provinsi"), "32");
    expect([box("DKI Jakarta").checked, box("Jawa Barat").checked]).toEqual([true, true]);
  });

  it("menampilkan email ganda di isiannya, dan menawarkan penautan tanpa memilihkan akun", async () => {
    await openForm({
      "POST /api/v1/consultants": () =>
        denied(400, "VALIDATION_FAILED", "Periksa", {
          email: "Email ini sudah dipakai akun lain.",
        }),
    });
    await fillAccount();
    await fillProfile();
    await save();
    expect(await screen.findByText("Email ini sudah dipakai akun lain.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Tautkan akun yang ada" }));
    const account = await screen.findByRole("radio", { name: /Farhan/ });
    expect((account as HTMLInputElement).checked).toBe(false);
    // Isian profil yang sudah diketik tidak hilang.
    expect((screen.getByLabelText("Nama panggilan") as HTMLInputElement).value).toBe("Rahma");
  });

  it("menautkan akun terpilih dengan versinya, tanpa mengirim kontak", async () => {
    await openForm({ "POST /api/v1/consultants/link": created });
    await fillAccount();
    await userEvent.selectOptions(screen.getByLabelText("Akun masuk"), "link");
    await fillProfile();
    await save();
    expect(await screen.findByText("Pilih akun yang akan ditautkan.")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: /Farhan/ }));
    await save();
    expect(await screen.findByText(/ditautkan ke akun yang dipilih/)).toBeTruthy();
    expect(posted()?.url).toBe("/api/v1/consultants/link");
    expect(posted()?.body).toMatchObject({ userId: "u9", userVersion: 3 });
    for (const field of ["name", "email", "phoneE164"])
      expect(posted()?.body).not.toHaveProperty(field);
  });

  it("melepas pilihan akun yang sudah berubah dan meminta memilih lagi", async () => {
    await openForm({
      "POST /api/v1/consultants/link": () => denied(409, "STALE_VERSION", "Data ini sudah diubah."),
    });
    await userEvent.selectOptions(screen.getByLabelText("Akun masuk"), "link");
    await userEvent.click(await screen.findByRole("radio", { name: /Farhan/ }));
    await fillProfile();
    await save();
    expect((await screen.findByRole("alert")).textContent).toContain("Pilih lagi akunnya");
    expect((screen.getByRole("radio", { name: /Farhan/ }) as HTMLInputElement).checked).toBe(false);
  });

  it("Enter di pencarian akun tidak mengirim formulir", async () => {
    await openForm();
    await userEvent.selectOptions(screen.getByLabelText("Akun masuk"), "link");
    await userEvent.type(await screen.findByLabelText("Cari nama atau email akun"), "far{Enter}");
    expect(screen.queryByText("Isi nama panggilan.")).toBeNull();
  });

  it("menjelaskan daftar pilihan yang masih kosong dan menahan penyimpanan", async () => {
    await openForm({
      "GET /api/v1/consultants/form-options": () =>
        Response.json({ data: options.filter((option) => option.set !== "class_origin") }),
    });
    expect(screen.getByRole("alert").textContent).toContain("Asal kelas");
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("menampilkan kegagalan memuat formulir dengan tombol coba lagi", async () => {
    openApp(
      "/app/konsultan",
      replies({
        "GET /api/v1/consultants/form-options": () => denied(500, "INTERNAL", "Server bermasalah."),
      }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Konsultan" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Server bermasalah.");
    expect(within(alert).getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });
});

describe("rincian konsultan", () => {
  it("menampilkan kontak dan catatan kepada yang berhak", async () => {
    openApp("/app/konsultan/c1", replies());
    expect(await screen.findByText("rahma@contoh.test")).toBeTruthy();
    expect(screen.getByText("Catatan rahasia")).toBeTruthy();
    expect(screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toBe(
      "https://wa.me/6281200000001",
    );
  });

  it("tanpa izin kolom: tidak ada baris kontak, tombol kontak, atau tombol tambah", async () => {
    openApp("/app/konsultan/c1", {
      ...replies(),
      ...signedIn("consultants.read"),
      "GET /api/v1/consultants/c1": () => Response.json({ data: detail }),
    });
    expect(await screen.findByText("Kabupaten Bogor, Jawa Barat")).toBeTruthy();
    for (const label of ["WA", "Email", "Catatan internal", "Link rapat pribadi"])
      expect(screen.queryByText(label)).toBeNull();
    expect(screen.queryByRole("link", { name: "WhatsApp" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Salin email" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Konsultan" })).toBeNull();
  });

  it("menampilkan pesan bila tidak ditemukan, lalu bisa ditutup", async () => {
    const router = openApp("/app/konsultan/c1", {
      ...replies(),
      ...signedIn("consultants.read"),
      "GET /api/v1/consultants/c1": () =>
        denied(404, "NOT_FOUND", "Konsultan ini tidak ditemukan."),
    });
    expect(await screen.findByText("Konsultan ini tidak ditemukan.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(router.state.location.pathname).toBe("/app/konsultan");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("halaman tertutup untuk yang tidak punya izin konsultan", async () => {
    openApp("/app/konsultan", signedIn("users.manage"));
    expect(await screen.findByText("Tidak punya akses")).toBeTruthy();
  });
});
