import { EXPECTED_ACTOR_HEADER, type MeResponse } from "@cic/contracts";
import { focusManager, onlineManager, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { ApiError, apiDelete, apiSend } from "@/lib/api-client";
import { meData } from "../../test/render-app";
import { PRIVATE_DATA, useAuthorizationKey, useGuardedWrite, usePrivateRead } from "./private-data";

/**
 * Kasus serangan dari tinjauan PR #64, ditambah penggantinya. Aturannya: penulisan akun A tidak
 * pernah terkirim atas nama B, dan jawabannya tidak pernah berpengaruh pada layar B. Setiap kasus
 * dijalankan untuk layar yang dibuat ulang lewat `key` dan yang tidak.
 */
const me = (id: string, permissions = ["x"]) =>
  ({ data: meData(id, id, permissions) }) as MeResponse;
const refused = (status: number, code: string) => new ApiError("Ditolak.", status, code);
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
function later<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

let client: ReturnType<typeof createQueryClient>;
const signIn = (next: MeResponse) => client.setQueryData(["me"], next);
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

let write: ReturnType<typeof useGuardedWrite<string, string>>;
let sent: [input: string, actor: string, record: string][];
let events: string[];
let answer: () => Promise<string>;
/** `record` meniru halaman yang berpindah ke data lain tanpa dibuat ulang. */
function Writer({ record = "r1" }: { record?: string }) {
  write = useGuardedWrite<string, string>({
    send: (input, headers) => {
      sent.push([input, headers[EXPECTED_ACTOR_HEADER] ?? "tidak ada", record]);
      return answer();
    },
    onSuccess: async () => {
      events.push("berhasil");
    },
    onSettled: () => {
      events.push("selesai");
    },
  });
  return (
    <p>
      {write.data ?? "-"} {write.error?.message} {write.isPending && "menyimpan"}
    </p>
  );
}
function Reader({ keyed }: { keyed: boolean }) {
  const authorization = useAuthorizationKey();
  const read = usePrivateRead();
  const query = useQuery({
    ...PRIVATE_DATA,
    queryKey: keyed ? ["n", authorization] : ["n"],
    queryFn: ({ queryKey }) => read(queryKey, answer),
  });
  return <p>{query.data ?? "kosong"}</p>;
}
const Keyed = () => <Writer key={useAuthorizationKey()} />;
const mount = (keyed: boolean) => render(keyed ? <Keyed /> : <Writer />, { wrapper });
const text = () => document.body.textContent;

beforeEach(() => {
  client = createQueryClient();
  client.setQueryDefaults(["me"], { gcTime: Number.POSITIVE_INFINITY });
  signIn(me("a"));
  sent = [];
  events = [];
  answer = async () => "ok";
});
afterEach(() => {
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
});

describe.each([
  ["dengan key", true],
  ["tanpa key", false],
])("layar %s", (_, keyed) => {
  it("menyiapkan permintaan, akun berganti, lalu mengirim: dibatalkan", async () => {
    mount(keyed);
    const ready = later<void>();
    const mine = write;
    const handler = (async () => {
      await ready.promise;
      return mine.mutateAsync("isi A").catch((error: ApiError) => error.code);
    })();
    act(() => void signIn(me("b")));
    let result: unknown;
    await act(async () => {
      ready.resolve();
      result = await handler;
    });
    expect(sent).toEqual([]);
    expect(result).toBe("ACTOR_MISMATCH");
    expect(events).toEqual([]);
  });

  it("tertahan karena offline, akun berganti, lalu online: dibatalkan", async () => {
    mount(keyed);
    onlineManager.setOnline(false);
    await act(async () => write.mutate("isi A"));
    act(() => void signIn(me("b")));
    onlineManager.setOnline(true);
    await settle();
    expect(sent).toEqual([]);
    expect(text()).not.toContain("menyimpan");
  });

  it("tertahan karena offline, lalu online sebelum tab ini tahu akunnya berganti: tetap atas nama A", async () => {
    mount(keyed);
    onlineManager.setOnline(false);
    await act(async () => write.mutate("isi A"));
    focusManager.setFocused(false);
    onlineManager.setOnline(true);
    await settle();
    focusManager.setFocused(true);
    await settle();
    expect(sent).toEqual([["isi A", "a", "r1"]]);
  });

  it.each(["sesudah", "sebelum"])("berganti tepat %s menekan simpan: dibatalkan", async (order) => {
    mount(keyed);
    await act(async () => {
      if (order === "sebelum") signIn(me("b"));
      write.mutate("isi A");
      if (order === "sesudah") signIn(me("b"));
    });
    expect(sent).toEqual([]);
  });

  it.each([
    ["peran sama", me("b")],
    ["peran lain", me("b", ["y"])],
  ])(
    "jawaban yang datang sesudah berganti ke akun dengan %s tidak terlihat",
    async (_name, next) => {
      mount(keyed);
      const slow = later<string>();
      answer = () => slow.promise;
      await act(async () => write.mutate("isi A"));
      act(() => void signIn(next));
      expect(text()).not.toContain("menyimpan");
      await act(async () => slow.resolve("rahasia A"));
      await settle();
      expect(sent).toEqual([["isi A", "a", "r1"]]);
      expect(events).toEqual([]);
      expect(text()).not.toContain("rahasia");
    },
  );

  it("hasil dan galat yang sudah tampil hilang saat akun berganti, juga dari memori", async () => {
    mount(keyed);
    answer = async () => "rahasia A";
    await act(async () => write.mutate("isi A"));
    await settle();
    expect(text()).toContain("rahasia A");
    act(() => void signIn(me("b")));
    expect(text()).not.toContain("rahasia");
    await settle();
    signIn(me("a"));
    await settle();
    expect(text()).not.toContain("rahasia");
    expect(
      JSON.stringify(
        client
          .getMutationCache()
          .getAll()
          .map(({ state }) => state),
      ),
    ).not.toMatch(/rahasia|isi A/);
  });

  it.each(["akun lain", "keluar", "izin berubah"])(
    "penolakan untuk A yang datang sesudah %s tidak mengganggu sesi baru",
    async (kind) => {
      mount(keyed);
      const slow = later<string>();
      answer = () => slow.promise;
      await act(async () => write.mutate("isi A"));
      act(() => {
        if (kind === "keluar") client.clear();
        else signIn(kind === "akun lain" ? me("b") : me("a", ["y"]));
      });
      client.setQueryDefaults(["n"], { meta: { sensitive: true }, gcTime: 60_000 });
      client.setQueryData(["n"], "baru");
      await act(async () => slow.reject(refused(409, "ACTOR_MISMATCH")));
      await settle();
      expect(client.getQueryData(["n"])).toBe("baru");
      expect(events).toEqual([]);
    },
  );

  it("sesudah berganti, akun baru bisa menyimpan atas namanya sendiri", async () => {
    mount(keyed);
    act(() => void signIn(me("b")));
    await act(async () => write.mutate("isi B"));
    expect(sent).toEqual([["isi B", "b", "r1"]]);
    expect(events).toEqual(["berhasil", "selesai"]);
  });

  it.each([
    [
      "sesi berakhir",
      async () => {
        const error = refused(401, "UNAUTHENTICATED");
        client
          .getQueryCache()
          .find({ queryKey: ["me"] })
          ?.setState({ status: "error", error });
      },
      "UNAUTHENTICATED",
    ],
    // Cache dikosongkan, jadi penulisannya hilang tanpa jawaban; halamannya pindah ke layar masuk.
    ["keluar", async () => client.clear(), ""],
  ])("%s sebelum terkirim: dibatalkan", async (_name, end, expected) => {
    mount(keyed);
    onlineManager.setOnline(false);
    let code = "";
    await act(async () => {
      write.mutateAsync("isi A").catch((error: ApiError) => {
        code = error.code;
      });
    });
    await act(end);
    onlineManager.setOnline(true);
    await settle();
    expect(sent).toEqual([]);
    expect(code).toBe(expected);
  });
});

/** `/me` menjawab 401, sedangkan TanStack Query masih menyimpan jawaban lamanya. */
async function expireSession() {
  await client
    .fetchQuery({
      queryKey: ["me"],
      queryFn: async () => {
        throw refused(401, "UNAUTHENTICATED");
      },
      retry: false,
      staleTime: 0,
    })
    .catch(() => {});
}

it.each(["sesudah", "sebelum"])(
  "berganti %s menyimpan tanpa bantuan act() React: tetap dibatalkan",
  async (order) => {
    mount(false);
    const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    environment.IS_REACT_ACT_ENVIRONMENT = false;
    if (order === "sebelum") signIn(me("b"));
    write.mutate("isi A");
    if (order === "sesudah") signIn(me("b"));
    await new Promise((resolve) => setTimeout(resolve, 30));
    environment.IS_REACT_ACT_ENVIRONMENT = true;
    expect(sent).toEqual([]);
  },
);

it("penulisan yang tertahan tetap menuju data yang dibuka saat menekan simpan", async () => {
  const view = render(<Writer record="r1" />, { wrapper });
  onlineManager.setOnline(false);
  await act(async () => write.mutate("isi"));
  view.rerender(<Writer record="r2" />);
  onlineManager.setOnline(true);
  await settle();
  expect(sent).toEqual([["isi", "a", "r1"]]);
});

it("layar ditutup saat menunggu, akun sama: tindak lanjutnya tetap berjalan sekali", async () => {
  const view = mount(true);
  const slow = later<string>();
  answer = () => slow.promise;
  await act(async () => write.mutate("isi"));
  view.unmount();
  await act(async () => slow.resolve("ok"));
  await settle();
  expect(events).toEqual(["berhasil", "selesai"]);
  expect(client.getMutationCache().getAll()).toEqual([]);
});

it("tiga penulisan bersamaan dengan jawaban terbalik: masing-masing sekali, atas nama yang benar", async () => {
  mount(true);
  const answers = [later<string>(), later<string>(), later<string>()];
  let next = 0;
  answer = () => answers[next++]?.promise ?? Promise.resolve("");
  await act(async () => {
    for (const input of ["1", "2", "3"]) write.mutate(input);
  });
  await act(async () => {
    for (const each of answers.toReversed()) each.resolve("ok");
  });
  await settle();
  expect(sent.map(([input, actor]) => input + actor)).toEqual(["1a", "2a", "3a"]);
  expect(events.filter((event) => event === "berhasil")).toHaveLength(3);
});

it("konflik biasa bukan pergantian akun: layar dan data pribadi dipertahankan", async () => {
  mount(true);
  const { result } = renderHook(useAuthorizationKey, { wrapper });
  const before = result.current;
  client.setQueryDefaults(["n"], { meta: { sensitive: true }, gcTime: 60_000 });
  client.setQueryData(["n"], "tetap");
  answer = async () => {
    throw refused(409, "CONFLICT");
  };
  await act(async () => write.mutate("isi"));
  await settle();
  expect(client.getQueryData(["n"])).toBe("tetap");
  expect(result.current).toBe(before);
  expect(text()).toContain("Ditolak.");
  expect(events).toEqual(["selesai"]);
});

it("callback per panggilan tidak didukung, karena akan lolos dari penjagaan", async () => {
  mount(false);
  const onSuccess = vi.fn();
  // @ts-expect-error Pakai `onSuccess` di opsinya, yang hanya berjalan untuk akun yang sama.
  await act(async () => write.mutate("isi", { onSuccess }));
  await settle();
  expect(onSuccess).not.toHaveBeenCalled();
});

it("kunci pengguna menjadi null saat sesi berakhir, dan kembali setelah masuk lagi", async () => {
  const { result } = renderHook(useAuthorizationKey, { wrapper });
  const before = result.current;
  await act(expireSession);
  expect(result.current).toBeNull();
  act(() => void signIn(me("a")));
  expect(result.current).toBe(before);
});

describe("membaca", () => {
  it.each([true, false])("data A hilang dari layar (akun di kunci cache: %s)", async (keyed) => {
    answer = async () => "rahasia A";
    render(<Reader keyed={keyed} />, { wrapper });
    await screen.findByText("rahasia A");
    answer = () => new Promise(() => {});
    act(() => void signIn(me("b")));
    await settle();
    expect(text()).not.toContain("rahasia");
  });

  it("penolakan terlambat untuk A tidak menghapus data B", async () => {
    const slow = later<string>();
    answer = () => slow.promise;
    render(<Reader keyed />, { wrapper });
    answer = async () => "data B";
    act(() => void signIn(me("b")));
    await screen.findByText("data B");
    await act(async () => slow.reject(refused(403, "FORBIDDEN")));
    expect(text()).toContain("data B");
  });
});

describe("permintaan tanpa isi", () => {
  const headers = () => vi.mocked(fetch).mock.calls.at(-1)?.[1]?.headers;

  it.each(["POST", "PUT", "PATCH"] as const)(
    "%s tetap membawa penanda pengguna",
    async (method) => {
      vi.mocked(fetch).mockImplementation(async () => Response.json({}));
      const schema = { parse: (value: unknown) => value };
      await apiSend(method, "/x", undefined, schema, { [EXPECTED_ACTOR_HEADER]: "a" });
      expect(headers()).toEqual({ [EXPECTED_ACTOR_HEADER]: "a" });
    },
  );

  it("DELETE tetap membawa penanda pengguna", async () => {
    vi.mocked(fetch).mockImplementation(async () => new Response(null, { status: 204 }));
    await apiDelete("/x", { [EXPECTED_ACTOR_HEADER]: "a" });
    expect(headers()).toEqual({ [EXPECTED_ACTOR_HEADER]: "a" });
  });
});
