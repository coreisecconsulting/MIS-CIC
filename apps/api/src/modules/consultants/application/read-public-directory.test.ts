import { auditActionSchema } from "@cic/contracts";
import { expect, it, vi } from "vitest";
import { createReadPublicDirectory, DIRECTORY_CHANGES } from "./read-public-directory";

/** Tidak mengubah nama, domisili, pilihan, atau arsip konsultan yang tercatat. */
const UNRELATED =
  /^(session|client|consultation-request|member|project|crm-stage|crm-column|consultant-schedule|date-exception|shift|scheduling-settings|closed-date)\.|\.import-checked$|^consultant\.export/;
/** Ditulis bersama kejadian lain yang sudah dipantau, atau belum bisa terlihat di direktori. */
const COVERED = [
  "consultant.imported",
  "master-option.created",
  "master-option.imported",
  "user.created",
  "user.imported",
];

it("setiap kejadian audit sudah digolongkan: mengubah direktori atau tidak", () => {
  const known = (action: string) =>
    [
      DIRECTORY_CHANGES.some((change) => change === action),
      UNRELATED.test(action),
      COVERED.includes(action),
    ].filter(Boolean).length;
  for (const action of auditActionSchema.options)
    expect([action, known(action)]).toEqual([action, 1]);
});

function setup(saved: (string | null)[], mayList: boolean) {
  const cache = { read: vi.fn(async () => saved.shift() ?? null), write: vi.fn(async () => {}) };
  const list = vi.fn(async () => ({ profiles: [], nextPage: null }));
  const read = createReadPublicDirectory({
    list,
    dataVersion: async () => "v",
    mayList: async () => mayList,
    pause: async () => {},
    cache,
  });
  return { read, list, cache };
}

it("menunggu jawaban permintaan lain bila jatahnya habis", async () => {
  const { read, list, cache } = setup([null, null, "siap"], false);
  expect(await read(1)).toBe("siap");
  expect(list).not.toHaveBeenCalled();
  expect(cache.write).not.toHaveBeenCalled();
});

it("menyerah tanpa membaca database bila jawabannya tidak kunjung ada", async () => {
  const { read, list } = setup([], false);
  expect(await read(1)).toBeNull();
  expect(list).not.toHaveBeenCalled();
});
