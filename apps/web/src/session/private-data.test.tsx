import { EXPECTED_ACTOR_HEADER, type MeResponse } from "@cic/contracts";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/app/query-client";
import { ApiError } from "@/lib/api-client";
import { meData } from "../../test/render-app";
import {
  PRIVATE_DATA,
  useAuthorizationKey,
  useGuardedWrite,
  usePrivateRead,
  useRecoveryKey,
} from "./private-data";

/** Fitur rekaan, supaya perlindungannya terbukti tanpa bergantung pada modul konsultan. */
const NOTES = ["catatan"];
const PERMISSIONS = ["consultants.read"];
const me = (id: string, permissions = PERMISSIONS) =>
  ({ data: meData(id, `Akun ${id}`, permissions) }) as MeResponse;
const refused = (status: number, code: string) => new ApiError("Ditolak.", status, code);

/** Janji yang dijawab saat test memintanya, supaya urutan jawabannya pasti. */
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
/** Pengguna menurut cookie, yang bisa berganti dari tab lain tanpa diketahui tab ini. */
let cookie: MeResponse;
const signIn = (next: MeResponse) => {
  cookie = next;
  act(() => client.setQueryData(["me"], next));
};
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  client = createQueryClient();
  // Pembaca `/me`, seperti AppLayout, supaya pemuatan ulang benar-benar terjadi.
  renderHook(() => useQuery({ queryKey: ["me"], queryFn: async () => cookie }), { wrapper });
  signIn(me("a"));
});

describe("pergantian akun dan izin", () => {
  it("kuncinya berbeda untuk akun lain walau izinnya sama, dan null setelah keluar", () => {
    const { result } = renderHook(useAuthorizationKey, { wrapper });
    const first = result.current;
    signIn(me("b"));
    expect(result.current).not.toBe(first);
    signIn(me("a"));
    expect(result.current).toBe(first);
    act(() => client.clear());
    expect(result.current).toBeNull();
  });

  it("kuncinya berganti saat izin atau cakupannya berubah", () => {
    const { result } = renderHook(useAuthorizationKey, { wrapper });
    const first = result.current;
    signIn(me("a", ["consultants.read:own"]));
    const own = result.current;
    signIn(me("a", []));
    expect(new Set([first, own, result.current]).size).toBe(3);
  });

  it("data pribadi akun lama dibuang, dan jawabannya yang terlambat tidak masuk lagi", async () => {
    const slow = later<string>();
    const { result } = renderHook(
      () => {
        const authorization = useAuthorizationKey();
        return useQuery({
          ...PRIVATE_DATA,
          queryKey: [...NOTES, authorization],
          queryFn: () => slow.promise,
          enabled: client.getQueryData<MeResponse>(["me"])?.data.id === "a",
        });
      },
      { wrapper },
    );
    signIn(me("b"));
    await act(async () => slow.resolve("rahasia akun a"));
    expect(result.current.data).toBeUndefined();
    const kept = client.getQueryCache().getAll();
    expect(JSON.stringify(kept.map(({ state }) => state.data))).not.toContain("rahasia");
  });
});

describe("membaca", () => {
  const cached = () => client.getQueryData([...NOTES, "x"]);
  const read = async (error: Error) => {
    client.setQueryDefaults(NOTES, { gcTime: 60_000 });
    client.setQueryData([...NOTES, "x"], "rahasia");
    const { result } = renderHook(usePrivateRead, { wrapper });
    await act(() =>
      expect(
        result.current([...NOTES, "x"], async () => {
          throw error;
        }),
      ).rejects.toBe(error),
    );
  };

  it.each([401, 403, 404])(
    "ditolak %i: data lama dibuang dan izin diperiksa ulang",
    async (status) => {
      const refresh = vi.spyOn(client, "invalidateQueries");
      await read(refused(status, "FORBIDDEN"));
      expect(cached()).toBeUndefined();
      expect(refresh).toHaveBeenCalledWith({ queryKey: ["me"], exact: true });
    },
  );

  it("gangguan server tidak membuang data yang masih sah", async () => {
    await read(refused(503, "INTERNAL"));
    expect(cached()).toBe("rahasia");
  });
});

describe("menulis", () => {
  type Sent = { input: string; headers: Record<string, string> };
  function writer(answer: (input: string) => Promise<string>) {
    const sent: Sent[] = [];
    const onSuccess = vi.fn(async () => {});
    const onSettled = vi.fn();
    const hook = renderHook(
      () => ({
        recovery: useRecoveryKey(),
        write: useGuardedWrite({
          send: (input: string, headers) => {
            sent.push({ input, headers });
            return answer(input);
          },
          onSuccess,
          onSettled,
        }),
      }),
      { wrapper },
    );
    const start = (input: string) => {
      let done: Promise<unknown> = Promise.resolve();
      act(() => {
        done = hook.result.current.write.mutateAsync(input).catch((error: unknown) => error);
      });
      return done;
    };
    return { ...hook, sent, onSuccess, onSettled, start };
  }

  it("menyebut pengguna yang membuka layar, bukan pengguna menurut cookie", async () => {
    const { sent, start, onSuccess } = writer(async () => "ok");
    cookie = me("b"); // Berganti di tab lain; tab ini belum tahu.
    await act(() => start("isi"));
    expect(sent).toEqual([{ input: "isi", headers: { [EXPECTED_ACTOR_HEADER]: "a" } }]);
    expect(onSuccess).toHaveBeenCalledOnce();
  });

  it("ditolak karena akun berganti di tab lain: data pribadi dibuang, lalu identitas dimuat", async () => {
    client.setQueryDefaults(["wilayah"], { gcTime: 60_000 });
    client.setQueryData(["wilayah"], "umum");
    const secret = renderHook(
      () => useQuery({ ...PRIVATE_DATA, queryKey: NOTES, queryFn: async () => "rahasia" }),
      { wrapper },
    );
    await waitFor(() => expect(secret.result.current.data).toBe("rahasia"));
    secret.unmount();
    client.setQueryDefaults(NOTES, { ...PRIVATE_DATA, gcTime: 60_000 });
    client.setQueryData(NOTES, "rahasia");

    const { result, start, sent, onSettled } = writer(async () => {
      throw refused(409, "ACTOR_MISMATCH");
    });
    const before = result.current.recovery;
    cookie = me("b");
    await act(() => start("isi"));
    expect(client.getQueryData(NOTES)).toBeUndefined();
    expect(client.getQueryData(["wilayah"])).toBe("umum");
    expect(result.current.recovery).not.toBe(before);
    expect(onSettled).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
    await waitFor(() => expect(client.getQueryData<MeResponse>(["me"])?.data.id).toBe("b"));
  });

  it("layar lama tetap batal walau pengguna yang sama kembali masuk", async () => {
    const { result, start } = writer(async () => {
      throw refused(409, "ACTOR_MISMATCH");
    });
    const old = result.current.write;
    await act(() => start("isi"));
    await waitFor(() => expect(client.getQueryData<MeResponse>(["me"])?.data.id).toBe("a"));
    expect(old.isCurrent()).toBe(false);
    expect(result.current.write.isCurrent()).toBe(true);
  });

  it("versi lama (409 lain) bukan pergantian akun: data dan layar dipertahankan", async () => {
    const { result, start, onSettled } = writer(async () => {
      throw refused(409, "STALE_VERSION");
    });
    const before = result.current.recovery;
    await act(() => start("isi"));
    expect(result.current.recovery).toBe(before);
    expect(onSettled).toHaveBeenCalledOnce();
  });

  it("jawaban yang datang setelah akun berganti tidak menjalankan apa pun", async () => {
    const slow = later<string>();
    const { result, start, onSuccess, onSettled } = writer(() => slow.promise);
    const old = result.current.write;
    const done = start("isi");
    signIn(me("b"));
    await act(async () => {
      slow.resolve("ok");
      await done;
    });
    expect(old.isCurrent()).toBe(false);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onSettled).not.toHaveBeenCalled();
  });

  it("dua penulisan bersamaan: yang satu ditolak, keberhasilan yang lain ikut diabaikan", async () => {
    const one = later<string>();
    const two = later<string>();
    const { start, onSuccess } = writer((input) => (input === "1" ? one : two).promise);
    const first = start("1");
    const second = start("2");
    await act(async () => {
      one.reject(refused(409, "ACTOR_MISMATCH"));
      await first;
      two.resolve("ok");
      await second;
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it.each([0, 500, 503])("gangguan %i tidak mengirim ulang sendiri", async (status) => {
    const { sent, start } = writer(async () => {
      throw refused(status, "INTERNAL");
    });
    await act(() => start("isi"));
    expect(sent).toHaveLength(1);
  });

  it("izin dicabut saat menulis: izin diperiksa ulang", async () => {
    const refresh = vi.spyOn(client, "invalidateQueries");
    const { start } = writer(async () => {
      throw refused(403, "FORBIDDEN");
    });
    await act(() => start("isi"));
    expect(refresh).toHaveBeenCalledWith({ queryKey: ["me"], exact: true });
  });
});
