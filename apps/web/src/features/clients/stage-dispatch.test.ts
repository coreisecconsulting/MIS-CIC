import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dispatchOnce, isNotSent, pressOnce } from "./stage-dispatch";

/** Pengawas koneksi dan konfirmasi muat ulang yang masih terpasang. */
let watching = 0;
beforeEach(() => {
  watching = 0;
  const subscribe = onlineManager.subscribe.bind(onlineManager);
  vi.spyOn(onlineManager, "subscribe").mockImplementation((listener) => {
    const stop = subscribe(listener);
    watching += 1;
    return () => {
      watching -= 1;
      stop();
    };
  });
});
afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const asks = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

it.each([
  ["berhasil", async () => "ya", "ya"],
  ["ditolak", () => Promise.reject(new Error("tidak")), "tidak"],
  [
    "gagal sebelum sempat dimulai",
    () => {
      throw new Error("batal");
    },
    "batal",
  ],
])("%s: pengawas koneksi dan konfirmasinya dilepas", async (_, send, expected) => {
  const work = pressOnce(
    () => true,
    async (press) => {
      await null;
      return dispatchOnce(press, send);
    },
  );
  expect([watching, asks()]).toEqual([1, true]);
  expect(await work.catch((error: Error) => error.message)).toBe(expected);
  expect([watching, asks()]).toEqual([0, false]);
});

it("koneksi berkedip sebelum terkirim: tidak dikirim, dan semuanya dilepas", async () => {
  const send = vi.fn(async () => "ya");
  let go = () => {};
  const ready = new Promise<void>((resolve) => {
    go = resolve;
  });
  const work = pressOnce(
    () => true,
    async (press) => {
      await ready;
      return dispatchOnce(press, send);
    },
  );
  onlineManager.setOnline(false);
  onlineManager.setOnline(true);
  go();
  expect(isNotSent(await work.catch((error: unknown) => error))).toBe(true);
  expect(send).not.toHaveBeenCalled();
  expect([watching, asks()]).toEqual([0, false]);
});

it("tanpa jawaban sampai batas waktu: bukan 'tidak dikirim', dan semuanya dilepas", async () => {
  vi.useFakeTimers();
  const work = pressOnce(
    () => true,
    (press) => dispatchOnce(press, () => new Promise<never>(() => {})),
  ).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(29_000);
  expect([watching, asks()]).toEqual([1, true]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(isNotSent(await work)).toBe(false);
  expect([watching, asks()]).toEqual([0, false]);
});
