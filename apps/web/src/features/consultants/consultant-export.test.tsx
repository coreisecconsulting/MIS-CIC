import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { denied, meData, openApp } from "../../../test/render-app";

const EXPORTER = ["consultants.read", "consultants.export", "consultants.private.read"];
type Answer = Response | Promise<Response>;
const row = (n: number, change = {}) => ({
  code: `CIC-K-000${n}`,
  name: `Orang ${n}`,
  nickname: "O",
  gender: "male",
  cityCode: "3201",
  classOriginCode: "akbs",
  cohortCode: "a3",
  joinedOn: "2026-01-01",
  expertiseCodes: "sdm",
  businessSectorCodes: "",
  serviceProvinceCodes: "32",
  currentActivity: null,
  email: `rahasia${n}@contoh.test`,
  phoneE164: "+6281200000001",
  ...change,
});
const cursor = (code: string) => ({
  code,
  exportId: "019b0000-0000-7000-8000-000000000001",
  proof: "k".repeat(43),
});
const page = (n: number, more: boolean, change = {}) =>
  Response.json({
    data: [row(n, change)],
    includesContacts: true,
    nextCursor: more ? cursor(`CIC-K-000${n}`) : null,
  });
const later = () => {
  let answer: (response: Response) => void = () => {};
  const promise = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  return { promise, answer: (response: Response) => act(async () => answer(response)) };
};
const posts = () =>
  vi.mocked(fetch).mock.calls.filter(([url]) => String(url) === "/api/v1/consultants/export");

function open(pages: (n: number) => Answer) {
  const server = { me: () => Response.json({ data: meData("a", "Akun A", EXPORTER) }) };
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
      "POST /api/v1/consultants/export": () => pages(posts().length),
    },
    client,
  );
  return { client, server };
}
const start = async () =>
  userEvent.click(await screen.findByRole("button", { name: "Ekspor CSV" }));
const preview = () => screen.findByLabelText("Pratinjau CSV") as Promise<HTMLTextAreaElement>;
const expectNothingKept = (client: ReturnType<typeof createQueryClient>) => {
  expect(document.body.innerHTML).not.toContain("rahasia");
  expect(screen.queryByRole("button", { name: "Unduh CSV" })).toBeNull();
  const kept = [
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data),
    client
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state),
  ];
  expect(JSON.stringify(kept)).not.toContain("rahasia");
};

it("pratinjau, salinan, dan unduhan berasal dari teks yang sama dan terlindungi", async () => {
  const formula = `${String.fromCodePoint(0xff1d)}SUM(1)`;
  const blobs: Blob[] = [];
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override createObjectURL = (blob: Blob) => {
        blobs.push(blob);
        return "blob:csv";
      };
      static override revokeObjectURL = () => {};
    },
  );
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  open(() => page(1, false, { currentActivity: formula, nickname: "=1+1" }));
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Ekspor CSV" }));
  // Isian teks di browser menormalkan CRLF menjadi LF; selain itu isinya harus sama.
  const shown = (await preview()).value;
  await user.click(screen.getByRole("button", { name: "Salin CSV" }));
  const copied = await navigator.clipboard.readText();
  await user.click(screen.getByRole("button", { name: "Unduh CSV" }));
  const bytes = new Uint8Array((await blobs[0]?.arrayBuffer()) ?? new ArrayBuffer(0));
  click.mockRestore();

  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const downloaded = new TextDecoder().decode(bytes);
  expect(copied).toBe(downloaded);
  expect(shown).toBe(downloaded.replaceAll("\r\n", "\n"));
  expect(downloaded).toContain(`"'${formula}"`);
  expect(downloaded).toContain(`"'=1+1"`);
});

describe("data terkumpul dibuang", () => {
  it.each([
    [400, "VALIDATION_FAILED"],
    [401, "UNAUTHENTICATED"],
    [403, "FORBIDDEN"],
    [409, "CONFLICT"],
    [409, "ACTOR_MISMATCH"],
    [500, "INTERNAL"],
  ])("bila halaman kedua dijawab %i, tanpa mengulang sendiri", async (status, code) => {
    const { client } = open((n) => (n === 1 ? page(1, true) : denied(status, code, "Ditolak.")));
    await start();
    await waitFor(() => expect(posts()).toHaveLength(2));
    await waitFor(() => expect(screen.queryByText("Mengekspor…")).toBeNull());
    expectNothingKept(client);
    expect(posts()).toHaveLength(2);
  });

  it("bila akun berganti selagi halaman kedua berjalan", async () => {
    const late = later();
    const { client, server } = open((n) => (n === 1 ? page(1, true) : late.promise));
    await start();
    await waitFor(() => expect(posts()).toHaveLength(2));
    server.me = () => Response.json({ data: meData("b", "Akun B", EXPORTER) });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await screen.findByRole("button", { name: "Menu akun Akun B" });
    await late.answer(page(2, true));
    expectNothingKept(client);
    expect(posts()).toHaveLength(2);
  });

  it("bila izin dicabut setelah CSV siap", async () => {
    const { client, server } = open(() => page(1, false));
    await start();
    await preview();
    server.me = () => Response.json({ data: meData("a", "Akun A", ["consultants.read"]) });
    await act(() => client.invalidateQueries({ queryKey: ["me"] }));
    await waitFor(() => expect(screen.queryByLabelText("Pratinjau CSV")).toBeNull());
    expectNothingKept(client);
  });

  it("bila ditutup di tengah; ekspor berikutnya mulai dari awal tanpa posisi lama", async () => {
    const late = later();
    const { client } = open((n) => (n === 1 ? late.promise : page(9, false)));
    await start();
    await userEvent.click(await screen.findByRole("button", { name: "Tutup" }));
    await late.answer(page(1, true));
    expect(posts()).toHaveLength(1);
    expectNothingKept(client);
    await start();
    expect((await preview()).value).not.toContain("rahasia1@");
    expect(JSON.parse(String(posts()[1]?.[1]?.body))).not.toHaveProperty("cursor");
  });
});

it("alasan ekspor kedaluwarsa dari server ditampilkan", async () => {
  open((n) =>
    n === 1
      ? page(1, true)
      : denied(400, "VALIDATION_FAILED", "Ekspor ini sudah kedaluwarsa.", { cursor: "x" }),
  );
  await start();
  expect((await screen.findByRole("alert")).textContent).toBe("Ekspor ini sudah kedaluwarsa.");
});
