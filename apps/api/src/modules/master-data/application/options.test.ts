import type { Option } from "@cic/contracts";
import { describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError, StaleVersionError } from "../../../kernel/app-error";
import { createCreateOption } from "./create-option";
import { createMoveOption } from "./move-option";
import type { OptionRepository } from "./ports";
import { createUpdateOption } from "./update-option";

const actor = { userId: "u1", name: "Admin", permissions: new Map() };

const existing: Option = {
  id: "o1",
  set: "expertise",
  code: "sdm",
  label: "SDM",
  isActive: true,
  version: 3,
};

function fakeOptions(found: Option | null = existing) {
  return {
    findPair: vi.fn<OptionRepository["findPair"]>(),
    swap: vi.fn<OptionRepository["swap"]>(),
    list: vi.fn<OptionRepository["list"]>(),
    findById: vi.fn<OptionRepository["findById"]>(async () => found),
    insert: vi.fn<OptionRepository["insert"]>(async () => {}),
    update: vi.fn<OptionRepository["update"]>(async () => {}),
  };
}

describe("createOption", () => {
  it("membuat kode dari nama dan langsung aktif", async () => {
    const options = fakeOptions();
    const create = createCreateOption({ options, newId: () => "o2", now: () => 100 });
    expect(await create(actor, { set: "expertise", label: "Legal & Akad" })).toEqual({
      id: "o2",
      set: "expertise",
      code: "legal-akad",
      label: "Legal & Akad",
      isActive: true,
      version: 1,
    });
    expect(options.insert).toHaveBeenCalledOnce();
  });
});

describe("updateOption", () => {
  it("mempertahankan kode dan bagian yang tidak dikirim", async () => {
    const options = fakeOptions();
    const update = createUpdateOption({ options, now: () => 200 });
    expect(await update(actor, "o1", { label: "Sumber Daya Manusia", version: 3 })).toMatchObject({
      code: "sdm",
      label: "Sumber Daya Manusia",
      isActive: true,
      version: 4,
    });
    expect(options.update).toHaveBeenCalledWith(
      {
        id: "o1",
        label: "Sumber Daya Manusia",
        isActive: true,
        expectedVersion: 3,
        updatedAt: 200,
      },
      actor,
    );
  });

  it("menolak pilihan yang tidak ada", async () => {
    const update = createUpdateOption({ options: fakeOptions(null), now: () => 200 });
    await expect(update(actor, "x", { version: 1 })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("moveOption", () => {
  it("menolak batas, versi usang, tetangga berubah dan urutan kembar tanpa menulis", async () => {
    const options = fakeOptions();
    const move = createMoveOption({ options, now: () => 200 });
    const input = { direction: "up", version: 3 } as const;
    const pair = { current: existing, sortOrder: 2, neighbor: null };
    options.findPair.mockResolvedValue(pair);
    await expect(move(actor, "o1", input)).rejects.toBeInstanceOf(ConflictError);
    await expect(move(actor, "o1", { ...input, version: 2 })).rejects.toBeInstanceOf(
      StaleVersionError,
    );
    options.findPair.mockResolvedValue({
      ...pair,
      neighbor: { id: "o2", version: 2, sortOrder: 2 },
    });
    await expect(
      move(actor, "o1", { ...input, neighbor: { id: "o2", version: 1 } }),
    ).rejects.toBeInstanceOf(StaleVersionError);
    await expect(move(actor, "o1", input)).rejects.toBeInstanceOf(ConflictError);
    expect(options.swap).not.toHaveBeenCalled();
  });
});
