import { describe, expect, it } from "vitest";
import { BusinessRuleError, ValidationError } from "../../../kernel/app-error";
import { assertEditable, assertLinkable, assertRestorable, isActiveConsultant } from "./consultant";
import { consultantCode } from "./consultant-code";
import { type ConsultantReferences, validateSelection } from "./selection";

describe("kode konsultan", () => {
  it("memberi empat digit minimum tanpa memotong nomor berikutnya", () => {
    expect(consultantCode(1)).toBe("CIC-K-0001");
    expect(consultantCode(10000)).toBe("CIC-K-10000");
  });
  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])("menolak nomor %s", (n) => {
    expect(() => consultantCode(n)).toThrow(RangeError);
  });
});

describe("arsip dan ketersediaan", () => {
  it("profil aktif tetap bisa diubah saat tidak bersedia", () => {
    const active = { archivedAt: null, isAvailable: false };
    expect(isActiveConsultant(active)).toBe(true);
    expect(() => assertEditable(active)).not.toThrow();
    expect(() => assertRestorable(active)).toThrow(BusinessRuleError);
  });
  it("profil terarsip hanya bisa dipulihkan meskipun bersedia", () => {
    const archived = { archivedAt: 0, isAvailable: true };
    expect(isActiveConsultant(archived)).toBe(false);
    expect(() => assertEditable(archived)).toThrow(BusinessRuleError);
    expect(() => assertRestorable(archived)).not.toThrow();
  });
});

const selection = {
  cityCode: "3201",
  classOriginOptionId: "origin",
  cohortOptionId: "batch1",
  expertiseIds: ["skill"],
  businessSectorIds: [],
  serviceProvinceCodes: ["31"],
};
const refs: ConsultantReferences = {
  cityCode: "3201",
  provinces: new Set(["31", "32"]),
  options: new Map([
    ["origin", { set: "class_origin", isActive: true }],
    ["batch1", { set: "batch", isActive: true }],
    ["skill", { set: "expertise", isActive: true }],
    ["old", { set: "expertise", isActive: false }],
    ["sector", { set: "business_sector", isActive: true }],
  ]),
};
describe("pilihan dan wilayah tugas", () => {
  it("tidak mewajibkan sektor atau provinsi domisili sebagai wilayah tugas", () => {
    expect(() => validateSelection(selection, refs)).not.toThrow();
    expect(() =>
      validateSelection({ ...selection, businessSectorIds: ["sector"] }, refs),
    ).not.toThrow();
  });
  it.each([
    { expertiseIds: [] },
    { expertiseIds: ["skill", "skill"] },
    { serviceProvinceCodes: [] },
    { serviceProvinceCodes: ["31", "31"] },
    { serviceProvinceCodes: ["00"] },
    { cityCode: "0000" },
    { classOriginOptionId: "batch1" },
    { cohortOptionId: "unknown" },
    { expertiseIds: ["sector"] },
    { businessSectorIds: ["skill"] },
  ])("menolak rujukan yang tidak sah %o", (change) => {
    expect(() => validateSelection({ ...selection, ...change }, refs)).toThrow(ValidationError);
  });
  it("pilihan nonaktif hanya boleh dipertahankan dari profil lama", () => {
    const old = { ...selection, expertiseIds: ["old"] };
    expect(() => validateSelection(old, refs)).toThrow(ValidationError);
    expect(() => validateSelection(old, refs, selection)).toThrow(ValidationError);
    expect(() => validateSelection(old, refs, old)).not.toThrow();
    expect(() => validateSelection(selection, refs, old)).not.toThrow();
  });
});

describe("kepemilikan akun profil", () => {
  it("hanya menerima akun internal yang belum bertaut", () => {
    const account = { realm: "internal", hasProfile: false, version: 1 } as const;
    expect(() => assertLinkable(account)).not.toThrow();
    expect(() => assertLinkable({ ...account, realm: "member" })).toThrow(BusinessRuleError);
    expect(() => assertLinkable({ ...account, hasProfile: true })).toThrow(BusinessRuleError);
  });
});
