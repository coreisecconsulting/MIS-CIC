import { createConsultationRequestSchema, currentConsultationForm } from "@cic/contracts";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../test/render-app";
import { consultationSteps } from "./ConsultationStepper";

const permission = ["portal.profile:own", "portal.requests:own"];
const member = meData("m1", "Contoh Member", permission, ["Member"], "member");
const version = currentConsultationForm()?.version;
const profile = {
  id: "m1",
  name: "Nama Pemilik",
  email: "pemilik@example.test",
  phoneE164: "+6281200000001",
  provinceCode: "32",
  cityCode: "3201",
  districtName: null,
  businessName: "Usaha Contoh",
  businessAddress: "Alamat yang tidak ditanya",
  version: 1,
  complete: true,
};

function replies() {
  return {
    "GET /api/v1/me": () => Response.json({ data: member }),
    "GET /api/v1/portal/profile": () => Response.json({ data: profile }),
    "GET /api/v1/regions/provinces": () =>
      Response.json({ data: [{ code: "32", name: "Jawa Barat" }] }),
    "GET /api/v1/regions/cities": () =>
      Response.json({ data: [{ code: "3201", provinceCode: "32", name: "Kabupaten Bogor" }] }),
    "GET /api/v1/portal/requests": () =>
      Response.json({
        data: {
          formVersion: version,
          step: "follow_up",
          programs: [
            { key: "initial_consultation", name: "Konsultasi Awal" },
            { key: "ibc", name: "Initial Business Check" },
            { key: "pre_assessment", name: "Pre-Assessment" },
          ],
          requests: [
            {
              id: "r1",
              programName: "Initial Business Check",
              status: "in_review",
              createdAt: "2026-12-29T09:00:00.000Z",
            },
          ],
        },
      }),
  };
}

const posts = () =>
  vi
    .mocked(fetch)
    .mock.calls.filter(
      ([url, init]) => String(url).endsWith("/portal/requests") && init?.method === "POST",
    );
const payload = (index: number) =>
  createConsultationRequestSchema.parse(JSON.parse(String(posts()[index]?.[1]?.body)));

function leavingDocumentIsBlocked() {
  return !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
}

type User = ReturnType<typeof userEvent.setup>;
async function fillService(user: User) {
  await user.selectOptions(await screen.findByLabelText("Layanan"), "initial_consultation");
  await user.click(screen.getByRole("button", { name: "Selanjutnya" }));
}
async function openForm(user: User) {
  await user.click(await screen.findByRole("button", { name: "Buat pengajuan" }));
  await fillService(user);
}

describe("pengajuan konsultasi Member", () => {
  it("mencakup 37 nomor pertanyaan di sembilan bagian, tepat sekali dan dalam urutan yang sama", () => {
    const questions = currentConsultationForm()?.questions ?? [];
    const sections = consultationSteps.flatMap((step) => step.sections);
    expect(consultationSteps).toHaveLength(5);
    expect(sections).toEqual([...new Set(questions.map(({ section }) => section))]);
    const mapped = sections.flatMap((section) =>
      questions.filter((question) => question.section === section),
    );
    expect(new Set(mapped.map(({ number }) => number)).size).toBe(37);
    expect(mapped.map(({ key }) => key)).toEqual(questions.map(({ key }) => key));
  });

  it("melindungi draf saat batal, navigasi internal, dan browser kembali", async () => {
    const user = userEvent.setup();
    const router = openApp("/portal", replies());
    await user.click(await screen.findByRole("button", { name: "Ajukan konsultasi" }));
    const cancel = () => user.click(screen.getByRole("button", { name: "Batal" }));
    await screen.findByLabelText("Layanan");
    expect(leavingDocumentIsBlocked()).toBe(false);
    await cancel();
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(router.state.location.pathname).toBe("/portal/pengajuan"));
    await openForm(user);
    await user.type(screen.getByLabelText("Jabatan di bisnis"), "Draf contoh");
    expect(leavingDocumentIsBlocked()).toBe(true);

    await cancel();
    const confirm = () => screen.findByRole("dialog", { name: "Tinggalkan formulir pengajuan?" });
    await user.click(within(await confirm()).getByRole("button", { name: "Batal" }));
    expect(screen.getByLabelText<HTMLInputElement>("Jabatan di bisnis").value).toBe("Draf contoh");
    await user.click(screen.getByText("Menu", { selector: "summary" }));
    await user.click(screen.getByRole("link", { name: "Profil" }));
    await user.click(within(await confirm()).getByRole("button", { name: "Batal" }));
    expect(router.state.location.pathname).toBe("/portal/pengajuan/baru");

    await act(async () => router.navigate(-1));
    await user.click(within(await confirm()).getByRole("button", { name: "Buang perubahan" }));
    await screen.findByRole("heading", { name: "Riwayat pengajuan" });
    expect(leavingDocumentIsBlocked()).toBe(false);
  });

  it("membolehkan Batal setelah pilihan layanan dikembalikan ke nilai awal", async () => {
    const user = userEvent.setup();
    openApp("/portal/pengajuan", replies());
    await user.click(await screen.findByRole("button", { name: "Buat pengajuan" }));
    const service = await screen.findByLabelText("Layanan");
    await user.selectOptions(service, "ibc");
    expect(leavingDocumentIsBlocked()).toBe(true);
    await user.selectOptions(service, "");
    await user.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(leavingDocumentIsBlocked()).toBe(false);
  });

  it("menyembunyikan CTA jika API menyatakan pengajuan tertutup", async () => {
    const read = vi.fn(() =>
      Response.json({
        data: {
          programs: [{ key: "ibc", name: "IBC" }],
          formVersion: null,
          step: null,
          requests: [],
        },
      }),
    );
    openApp("/portal", { ...replies(), "GET /api/v1/portal/requests": read });
    expect(await screen.findByRole("heading", { name: "Pengajuan belum dibuka" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ajukan konsultasi" })).toBeNull();
  });

  it("tidak meminta ketersediaan CTA jika Member tidak punya izin pengajuan", async () => {
    const read = vi.fn();
    openApp("/portal", {
      ...replies(),
      "GET /api/v1/me": () =>
        Response.json({
          data: meData("m1", "Contoh Member", ["portal.profile:own"], ["Member"], "member"),
        }),
      "GET /api/v1/portal/requests": read,
    });
    await screen.findByRole("heading", { name: "Selamat datang, Contoh Member" });
    expect(read).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Ajukan konsultasi" })).toBeNull();
  });

  it("menjalankan lima tahap, membuang jawaban tersembunyi, dan memakai ID kirim ulang yang sama", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    openApp("/portal/pengajuan", {
      ...replies(),
      "POST /api/v1/portal/requests": () => {
        attempts += 1;
        if (attempts === 1) return denied(503, "INTERNAL", "Coba kirim kembali.");
        if (attempts === 2)
          return denied(400, "VALIDATION_FAILED", "Periksa jawaban.", {
            currentContracts: "Periksa kembali akad.",
          });
        return Response.json({ data: { status: "existing", id: "r2" } }, { status: 200 });
      },
    });
    expect(await screen.findByText("Tahap saat ini: Tindak lanjut")).toBeTruthy();
    expect(screen.getByText("Dalam peninjauan")).toBeTruthy();
    await openForm(user);
    // Formulirnya halaman sendiri, tanpa riwayat di bawahnya.
    expect(screen.queryByRole("heading", { name: "Riwayat pengajuan" })).toBeNull();
    const next = () => user.click(screen.getByRole("button", { name: "Selanjutnya" }));
    const progress = () =>
      screen.getByRole<HTMLProgressElement>("progressbar", { name: "Posisi tahap formulir" });
    expect(progress().value).toBe(1);
    expect(progress().max).toBe(5);
    expect(
      progress().compareDocumentPosition(screen.getByLabelText("Nama lengkap pemilik usaha")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const name = screen.getByLabelText<HTMLInputElement>("Nama lengkap pemilik usaha");
    expect(name.value).toBe("Nama Pemilik");
    expect(name.required).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe(profile.email);
    expect(screen.getByLabelText<HTMLInputElement>("Nomor WhatsApp aktif").value).toBe(
      profile.phoneE164,
    );
    await screen.findByRole("option", { name: "Kabupaten Bogor" });
    expect(
      screen.getByLabelText<HTMLSelectElement>("Kota domisili/lokasi kantor pusat").value,
    ).toBe("3201");
    await user.clear(name);
    await next();
    expect(screen.getByText("Pertanyaan ini wajib diisi.")).toBeTruthy();
    await user.type(name, "Pemilik Baru");
    await next();
    expect(screen.getByLabelText<HTMLInputElement>("Nama bisnis/brand").value).toBe("Usaha Contoh");
    await user.selectOptions(screen.getByLabelText(/usaha ini dimiliki/), "shared");
    await next();
    await screen.findByRole("heading", { name: "Operasional & SDM" });
    expect(progress().value).toBe(3);
    await user.click(screen.getByLabelText("Owner"));
    // Mengisi jawaban tidak menghilangkan teks bantuannya.
    expect(screen.getByText("Boleh memilih lebih dari satu.")).toBeTruthy();
    await next();
    await screen.findByRole("heading", { name: "Keuangan dan Permodalan" });
    expect(screen.getByRole("heading", { name: "Aspek Akad dan Kepatuhan Syariah" })).toBeTruthy();
    const debt = screen.getByLabelText(/terdapat utang/);
    await user.selectOptions(debt, "yes");
    await user.type(screen.getByLabelText(/Total sisa utang/), "-1");
    await next();
    expect(screen.getByText(/bilangan bulat/)).toBeTruthy();
    expect(progress().value).toBe(4);
    await user.selectOptions(debt, "no");
    expect(screen.queryByLabelText(/Total sisa utang/)).toBeNull();
    await user.type(screen.getByLabelText(/Sebutkan akad/), "Akad contoh");
    await next();
    await screen.findByRole("heading", { name: "Kebutuhan dan Tujuan Konsultasi" });
    await screen.findByRole("heading", { name: "Preferensi Konsultasi" });
    await screen.findByRole("heading", { name: "Informasi Referral" });
    const recommended = screen.getByLabelText(/Anda direkomendasikan/);
    await user.selectOptions(recommended, "yes");
    await user.type(screen.getByLabelText(/Nama pihak/), "Nama Referral");
    await user.selectOptions(recommended, "no");
    expect(screen.getByText(/Pernyataan nomor 37/)).toBeTruthy();
    expect(progress().value).toBe(5);
    const submit = () => user.click(screen.getByRole("button", { name: "Kirim pengajuan" }));
    await submit();
    expect(posts()).toHaveLength(0);
    await user.click(screen.getByRole("checkbox", { name: /Saya memahami/ }));
    await submit();
    await screen.findByText("Coba kirim kembali.");
    expect(leavingDocumentIsBlocked()).toBe(true);
    const first = payload(0);
    expect(first).toMatchObject({
      programKey: "initial_consultation",
      formVersion: version,
      answers: {
        ownerName: "Pemilik Baru",
        email: profile.email,
        whatsapp: profile.phoneE164,
        city: "3201",
        businessName: "Usaha Contoh",
        dailyManagers: ["owner"],
        currentContracts: "Akad contoh",
        understandsInitialSession: true,
      },
    });
    expect(first.answers).not.toHaveProperty("debtRemaining");
    expect(first.answers).not.toHaveProperty("referrerName");
    expect(first.answers).not.toHaveProperty("businessAddress");
    expect(new Headers(posts()[0]?.[1]?.headers).get("X-Expected-Actor")).toBe("m1");
    expect(JSON.stringify(localStorage)).not.toContain("Akad contoh");
    expect(JSON.stringify(sessionStorage)).not.toContain("Akad contoh");
    await submit();
    await screen.findByRole("heading", { name: "Keuangan & Akad" });
    expect(screen.getByText("Periksa kembali akad.")).toBeTruthy();
    expect(progress().value).toBe(4);
    await next();
    await submit();
    await screen.findByText("Pengajuan berhasil dikirim.");
    // Pindah ke riwayat tanpa ditahan penjaga draf.
    await screen.findByRole("heading", { name: "Riwayat pengajuan" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(leavingDocumentIsBlocked()).toBe(false);
    expect(payload(1)).toEqual(first);
    expect(payload(2)).toEqual(first);
    expect(screen.queryByRole("button", { name: "Kirim pengajuan" })).toBeNull();
  }, 20_000);

  it("memblokir pembukaan form yang versinya tidak cocok", async () => {
    openApp("/portal/pengajuan/baru", {
      ...replies(),
      "GET /api/v1/portal/requests": () =>
        Response.json({
          data: {
            formVersion: "versi-lain",
            step: null,
            requests: [],
            programs: [{ key: "ibc", name: "IBC" }],
          },
        }),
    });
    await screen.findByText(/Formulir pengajuan belum tersedia/);
    expect(screen.queryByLabelText("Layanan")).toBeNull();
  });

  it.each(["/portal/pengajuan", "/portal/pengajuan/baru"])(
    "menolak akses langsung ke %s tanpa izin portal.requests",
    async (path) => {
      openApp(path, {
        "GET /api/v1/me": () =>
          Response.json({
            data: meData("m1", "Contoh Member", ["portal.profile:own"], ["Member"], "member"),
          }),
      });
      await screen.findByRole("heading", { name: "Tidak punya akses" });
      expect(
        vi.mocked(fetch).mock.calls.some(([url]) => String(url).endsWith("/portal/requests")),
      ).toBe(false);
    },
  );

  it("membuang draf ketika akun berganti", async () => {
    const user = userEvent.setup();
    const client = createQueryClient();
    openApp("/portal/pengajuan", replies(), client);
    await openForm(user);
    await user.type(screen.getByLabelText("Jabatan di bisnis"), "Draf akun pertama");
    await act(async () => {
      client.setQueryData(["me"], {
        data: meData("m2", "Member Lain", permission, ["Member"], "member"),
      });
    });
    // Akun baru dimulai dari halaman utama menunya, bukan dari formulir akun lama.
    await openForm(user);
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLInputElement>("Jabatan di bisnis").value).toBe(""),
    );
    expect(posts()).toHaveLength(0);
  });

  it("Beranda hanya menawarkan satu langkah: lengkapi profil dulu, baru pengajuan", async () => {
    const user = userEvent.setup();
    const router = openApp("/portal", {
      ...replies(),
      "GET /api/v1/portal/profile": () => Response.json({ data: { ...profile, complete: false } }),
    });
    await user.click(await screen.findByRole("button", { name: "Lengkapi profil" }));
    expect(router.state.location.pathname).toBe("/portal/profil");
  });

  it("Beranda merangkum tahap dan pengajuan terbaru dari data Member", async () => {
    openApp("/portal", replies());
    const panel = within(await screen.findByRole("region", { name: "Pengajuan Anda" }));
    expect(panel.getByText("Tahap saat ini: Tindak lanjut")).toBeTruthy();
    expect(panel.getByText("Initial Business Check")).toBeTruthy();
    expect(panel.getByText("Dalam peninjauan")).toBeTruthy();
    expect(panel.getByRole("link", { name: "Lihat semua pengajuan" }).getAttribute("href")).toBe(
      "/portal/pengajuan",
    );
    expect(screen.queryByRole("button", { name: "Lengkapi profil" })).toBeNull();
  });

  it.each(["/portal/pengajuan", "/portal/pengajuan/baru"])(
    "%s meminta profil dilengkapi dan tidak membuka formulir",
    async (path) => {
      openApp(path, {
        ...replies(),
        "GET /api/v1/portal/profile": () =>
          Response.json({ data: { ...profile, complete: false } }),
      });
      expect(
        (await screen.findByRole("link", { name: "Lengkapi profil" })).getAttribute("href"),
      ).toBe("/portal/profil");
      expect(screen.queryByRole("button", { name: "Buat pengajuan" })).toBeNull();
      expect(screen.queryByLabelText("Layanan")).toBeNull();
    },
  );

  it("memindahkan fokus ke isian yang salah, di pemilihan layanan maupun di tahap", async () => {
    const user = userEvent.setup();
    openApp("/portal/pengajuan/baru", replies());
    const next = () => user.click(screen.getByRole("button", { name: "Selanjutnya" }));
    await screen.findByLabelText("Layanan");
    await next();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Layanan")));
    await fillService(user);
    const phone = screen.getByLabelText<HTMLInputElement>(/whatsapp/i);
    await user.clear(phone);
    await next();
    await waitFor(() => expect(document.activeElement).toBe(phone));
    await user.type(phone, "+6281200000001");
    expect(phone.getAttribute("aria-invalid")).toBe("false");
  });
});
