import { describe, expect, it } from "vitest";
import { applyChanges, changesSelection } from "./changes";
import type { Consultant } from "./consultant";

const current: Consultant = {
  id: "c1",
  code: "CIC-K-0001",
  userId: "u1",
  nickname: "Lama",
  gender: "male",
  cityCode: "3201",
  classOriginOptionId: "o",
  cohortOptionId: "b",
  expertiseIds: ["e1", "e2"],
  businessSectorIds: [],
  serviceProvinceCodes: ["32"],
  currentActivity: null,
  joinedOn: "2026-01-01",
  isAvailable: true,
  availabilityConfirmedAt: 0,
  availabilityPromptedAt: null,
  isHiddenOnLanding: false,
  personalMeetingUrl: null,
  internalNotes: "Catatan",
  archivedAt: null,
  createdAt: 0,
  updatedAt: 0,
  version: 1,
};

describe("perubahan sebagian", () => {
  it("mengabaikan kolom yang tidak dikirim, sama nilainya, atau hanya beda urutan", () => {
    const { next, fields } = applyChanges(current, {
      nickname: "Lama",
      gender: undefined,
      expertiseIds: ["e2", "e1"],
    });
    expect(fields).toEqual([]);
    expect(next).toEqual(current);
  });

  it("menerapkan yang berbeda, termasuk mengosongkan, tanpa mengubah kolom lain", () => {
    const { next, fields } = applyChanges(current, { internalNotes: null, isAvailable: false });
    expect(fields).toEqual(["internalNotes", "isAvailable"]);
    expect(next).toEqual({ ...current, internalNotes: null, isAvailable: false });
  });

  it("mengenali perubahan yang butuh pemeriksaan pilihan dan wilayah", () => {
    expect(changesSelection(["nickname", "isAvailable"])).toBe(false);
    expect(changesSelection(["nickname", "serviceProvinceCodes"])).toBe(true);
  });
});
