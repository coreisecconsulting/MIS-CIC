import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { useAccountNavigate } from "@/session/private-data";
import { denied, meData, openApp } from "../../test/render-app";

/**
 * Tinjauan PR #71, R1: perpindahan halaman yang dimulai A tidak boleh selesai di layar B, secepat
 * atau selambat apa pun. Pemuatan halaman ditahan dan dilepas sendiri, tanpa menunggu waktu.
 */
const page = vi.hoisted(() => {
  const gate = { open: () => {}, opened: Promise.resolve() };
  return Object.assign(gate, {
    hold: () => {
      gate.opened = new Promise<void>((resolve) => {
        gate.open = resolve;
      });
    },
  });
});
vi.mock("../features/audit-logs/AuditLogsPage", async (original) => {
  await page.opened;
  return original();
});

const ALL = ["users.manage", "audit-logs.read", "consultants.read"];
const SECRET = "RahasiaA";
const consultant = {
  id: "c1",
  code: "CIC-K-0001",
  name: SECRET,
  nickname: SECRET,
  cityCode: "3201",
  cityName: "Kabupaten Bogor",
  provinceCode: "32",
  provinceName: "Jawa Barat",
  cohortLabel: "AKBS Angkatan 3",
  expertise: ["Pemasaran"],
  isAvailable: true,
  archivedAt: null,
  version: 1,
};
const paged = (data: unknown[]) =>
  Response.json({ data, meta: { page: 1, pageSize: 25, total: data.length } });
const me = (id: string, permissions = ALL) => ({
  data: meData(id, `Orang ${id}`, permissions),
});

function open(path: string, reading: Promise<Response> | null = null) {
  const session = {
    id: "a" as string | null,
    permissions: ALL,
    /** Menahan jawaban `/me`. */
    reading,
  };
  const client = createQueryClient();
  const router = openApp(
    path,
    {
      "GET /api/v1/me": () =>
        session.reading ??
        (session.id
          ? Response.json(me(session.id, session.permissions))
          : denied(401, "UNAUTHENTICATED", "Masuk dulu")),
      "GET /api/v1/consultants": () => paged(session.id === "a" ? [consultant] : []),
      "GET /api/v1/consultants/filter-options": () => Response.json({ data: [] }),
      "GET /api/v1/regions/provinces": () => Response.json({ data: [] }),
      "GET /api/v1/consultants/c1": () => denied(404, "NOT_FOUND", "Tidak ditemukan"),
      "GET /api/v1/me/sessions": () => paged([]),
      "GET /api/v1/admin/users": () => paged([]),
      "GET /api/v1/admin/audit-logs": () => Response.json({ data: [], meta: { nextCursor: null } }),
      "GET /auth/options": () => Response.json({ data: { google: false, localUsers: [] } }),
    },
    client,
  );
  const arrived = (id: string) => screen.findByRole("button", { name: `Menu akun Orang ${id}` });
  return {
    client,
    router,
    session,
    arrived,
    /** Berganti tanpa menunggu apa pun, supaya bisa terjadi di tengah perpindahan halaman. */
    become(id: string, permissions = ALL) {
      Object.assign(session, { id, permissions });
      client.setQueryData(["me"], me(id, permissions));
    },
    go: (to: string) => act(async () => void (await router.navigate(to))),
    back: () => act(async () => void (await router.navigate(-1))),
    address: () => router.state.location.pathname + router.state.location.search,
    /** Alamat yang diminta sejak akun itu masuk. */
    asked: () => vi.mocked(fetch).mock.calls.map(([url]) => String(url)),
  };
}
const nothingOfA = () => {
  expect(document.body.textContent).not.toContain(SECRET);
  expect(screen.queryByDisplayValue(SECRET)).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
};

beforeEach(() => {
  page.opened = Promise.resolve();
});

describe("akun berganti di tengah perpindahan halaman", () => {
  it.each(["sesudah", "sebelum"])(
    "A memilih konsultan tepat %s: rinciannya tidak dibuka",
    async (order) => {
      const app = open("/app/konsultan");
      const row = await screen.findByRole("link", { name: new RegExp(SECRET) });
      await act(async () => {
        if (order === "sebelum") app.become("b");
        fireEvent.click(row);
        if (order === "sesudah") app.become("b");
      });
      await app.arrived("b");
      await waitFor(() => expect(app.address()).toBe("/app/konsultan"));
      nothingOfA();
      expect(app.asked().filter((url) => url.endsWith("/consultants/c1"))).toEqual([]);
    },
  );

  it("halaman tujuan A masih dimuat: begitu selesai, tidak tampil di layar B", async () => {
    // Harus test pertama yang memuat halaman itu: sesudahnya `lazy` tidak memuat lagi.
    page.hold();
    const app = open("/app/perangkat");
    await app.arrived("a");
    // Satu `act`, supaya akunnya berganti selagi React masih menunggu halamannya.
    await act(async () => {
      await app.router.navigate(`/app/riwayat-aktivitas?actor=${SECRET}`);
      app.become("b");
    });
    await act(async () => page.open());
    await app.arrived("b");
    await waitFor(() => expect(app.address()).toBe("/app/perangkat"));
    nothingOfA();
    expect(app.asked().filter((url) => url.includes(SECRET))).toEqual([]);
  });

  it("alamat yang baru tercatat sesudah B tampil di router tetap dibuang", async () => {
    const app = open("/app/perangkat");
    await app.arrived("a");
    await act(async () => {
      void app.router.navigate(`/app/konsultan/c1?q=${SECRET}`);
      app.become("b");
      void app.router.navigate(`/app/pengguna?q=${SECRET}`);
    });
    await app.arrived("b");
    await waitFor(() => expect(app.address()).not.toContain("?"));
    nothingOfA();
    expect(app.asked().filter((url) => url.includes(SECRET))).toEqual([]);
  });

  it("A ke B ke C, dan kembali ke A: setiap akun mulai dari awal", async () => {
    const app = open(`/app/konsultan?q=${SECRET}`);
    await app.arrived("a");
    for (const id of ["b", "c", "a"]) {
      await act(async () => app.become(id));
      await app.arrived(id);
      await waitFor(() => expect(app.address()).toBe("/app/konsultan"));
      expect(screen.queryByDisplayValue(SECRET)).toBeNull();
    }
  });
});

/** Serangan peninjau PR #74: alamat yang tidak sempat digambar tetap ada di riwayat. */
describe("alamat A yang langsung disusul alamat lain", () => {
  const LEFT = /RahasiaA|konsultan\/c1/;
  const rows = () => screen.findAllByText("Kabupaten Bogor");
  /** Kembali dan Maju sejauh mungkin sebagai B; tidak ada milik A yang terbuka atau diminta. */
  async function walk(app: ReturnType<typeof open>, steps: number[]) {
    const before = app.asked().length;
    const seen: string[] = [];
    for (const step of steps) {
      await act(async () => void (await app.router.navigate(step)));
      seen.push(app.address());
      await app.arrived("b");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByDisplayValue(SECRET)).toBeNull();
    }
    expect(seen.join()).not.toMatch(LEFT);
    expect(app.asked().slice(before).join()).not.toMatch(/RahasiaA|consultants\/c1/);
  }

  it.each([
    ["peran sama", ALL],
    ["peran lain", ["consultants.read"]],
  ])(
    "dua klik cepat pada satu baris, lalu B (%s) menekan Kembali dan Maju",
    async (_, permissions) => {
      const app = open(`/app/konsultan?q=${SECRET}`);
      const cell = (await rows())[0] as HTMLElement;
      await act(async () => {
        fireEvent.click(cell);
        fireEvent.click(cell);
      });
      await act(async () => app.become("b", permissions));
      await app.arrived("b");
      await walk(app, [-1, -1, 1, 1, -2, 2]);
    },
  );

  it("dua tujuan berbeda berturut-turut: yang pertama tidak pernah digambar", async () => {
    const app = open("/app/konsultan");
    await rows();
    await act(async () => {
      void app.router.navigate(`/app/konsultan/c1?q=${SECRET}`);
      void app.router.navigate("/app/perangkat");
    });
    await act(async () => app.become("b"));
    await app.arrived("b");
    await walk(app, [-1, 1, -2, 1]);
  });

  it("dibuka selagi akunnya sedang dimuat ulang: tetap milik A", async () => {
    const app = open("/app/konsultan");
    await app.arrived("a");
    app.session.reading = new Promise(() => {});
    await act(async () => void app.client.resetQueries({ queryKey: ["me"] }));
    await app.go(`/app/pengguna?q=${SECRET}`);
    await app.go("/app/perangkat");
    app.session.reading = null;
    await act(async () => app.become("b"));
    await app.arrived("b");
    await walk(app, [-1, -1, 2]);
  });

  it("dibuka sebelum akunnya dikenal: menjadi milik akun pertama", async () => {
    let answer: (response: Response) => void = () => {};
    const app = open(`/app/konsultan?q=${SECRET}`, new Promise((resolve) => (answer = resolve)));
    await app.go(`/app/pengguna?q=${SECRET}`);
    await app.go("/app/perangkat");
    await act(async () => answer(Response.json(me("a"))));
    await app.arrived("a");
    app.session.reading = null;
    await act(async () => app.become("b"));
    await app.arrived("b");
    await walk(app, [-1, -1, 2]);
  });

  it("Kembali yang masih berjalan saat akunnya berganti", async () => {
    const app = open(`/app/konsultan?q=${SECRET}`);
    await app.arrived("a");
    await app.go(`/app/konsultan/c1?q=${SECRET}`);
    await app.go(`/app/pengguna?q=${SECRET}`);
    await app.go("/app/perangkat");
    await act(async () => {
      void app.router.navigate(-2);
      app.become("b");
    });
    await app.arrived("b");
    await walk(app, [-1, 1, 1, 1, -3, 2, -1]);
  });

  it("A yang kembali masuk tetap bisa membuka alamatnya sendiri", async () => {
    const app = open("/app/konsultan?availability=all");
    await app.arrived("a");
    await app.go("/app/perangkat");
    await act(async () => app.become("b"));
    await app.arrived("b");
    await act(async () => app.become("a"));
    await app.arrived("a");
    await app.back();
    expect(app.address()).toBe("/app/konsultan?availability=all");
  });
});

it("Langsung ke isi hanya memindahkan fokus: filter, alamat, dan riwayat tidak berubah", async () => {
  const app = open("/app/pengguna");
  await app.arrived("a");
  await act(async () => app.become("b"));
  await app.arrived("b");
  await app.go("/app/pengguna?status=active");
  const { key } = app.router.state.location;
  const link = screen.getByRole("link", { name: "Langsung ke isi" });
  // `false` berarti bawaannya dicegah, jadi browser tidak menambah riwayat sendiri.
  expect(fireEvent.click(link)).toBe(false);
  expect(document.activeElement?.id).toBe("konten");
  expect(app.address()).toBe("/app/pengguna?status=active");
  expect(app.router.state.location.key).toBe(key);
});

describe("tombol Kembali", () => {
  it("ke alamat A: berakhir di halaman utama menunya, dibaca ulang sebagai B", async () => {
    const app = open(`/app/konsultan?q=${SECRET}`);
    await screen.findByRole("link", { name: new RegExp(SECRET) });
    await app.go("/app/konsultan/c1");
    await app.go("/app/perangkat");
    await act(async () => app.become("b"));
    await app.arrived("b");
    const before = app.asked().length;
    for (const _ of ["rincian", "pencarian"]) {
      await app.back();
      await waitFor(() => expect(app.address()).toBe("/app/konsultan"));
      nothingOfA();
    }
    const asked = app.asked().slice(before);
    expect(asked.some((url) => url.startsWith("/api/v1/consultants?"))).toBe(true);
    expect(asked.join()).not.toMatch(/RahasiaA|consultants\/c1/);
  });

  it("juga sesudah sesi A berakhir dan B masuk lewat halaman masuk", async () => {
    const app = open(`/app/konsultan?q=${SECRET}`);
    await app.arrived("a");
    await app.go("/app/perangkat");
    app.session.id = null;
    await act(() => app.client.invalidateQueries({ queryKey: ["me"] }));
    await waitFor(() => expect(app.address()).toBe("/app/masuk"));
    await act(async () => app.become("b"));
    await app.go("/app");
    await app.arrived("b");
    await app.back();
    await app.back();
    await waitFor(() => expect(app.address()).toBe("/app/konsultan"));
    await app.arrived("b");
    nothingOfA();
  });

  it("ke alamat milik sendiri tetap memulihkan filternya", async () => {
    const app = open("/app/konsultan?availability=all");
    await app.arrived("a");
    await app.go("/app/perangkat");
    await app.back();
    expect(app.address()).toBe("/app/konsultan?availability=all");
    await act(async () => app.become("b"));
    await app.arrived("b");
    await app.go("/app/pengguna?status=active");
    await app.go("/app/perangkat");
    await app.back();
    expect(app.address()).toBe("/app/pengguna?status=active");
  });
});

it("useAccountNavigate: tindakan A yang selesai belakangan tidak memindahkan layar B", async () => {
  const client = createQueryClient();
  client.setQueryDefaults(["me"], { gcTime: Number.POSITIVE_INFINITY });
  client.setQueryData(["me"], me("a"));
  const { result } = renderHook(() => ({ go: useAccountNavigate(), at: useLocation().pathname }), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    ),
  });
  const { go } = result.current;
  act(() => go("/milik-a"));
  expect(result.current.at).toBe("/milik-a");
  act(() => void client.setQueryData(["me"], me("b")));
  act(() => go("/rahasia-a"));
  expect(result.current.at).toBe("/milik-a");
  act(() => client.clear());
  act(() => go("/rahasia-a"));
  expect(result.current.at).toBe("/milik-a");
});
