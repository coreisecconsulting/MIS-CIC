import {
  consultantAvailabilitySchema,
  consultantDetailSchema,
  consultantListQuerySchema,
  consultantSummarySchema,
  createConsultantSchema,
  linkConsultantSchema,
  ownConsultantSchema,
  privateConsultantSchema,
  updateConsultantSchema,
  updateOwnConsultantSchema,
} from "@cic/contracts";
import { describe, expect, it } from "vitest";

const profile = {
  nickname: "Contoh",
  gender: "female",
  cityCode: "3201",
  classOriginOptionId: "origin",
  cohortOptionId: "batch1",
  joinedOn: "2024-02-29",
  expertiseIds: ["skill"],
  serviceProvinceCodes: ["32"],
};
const contact = { email: "contoh@example.test", phoneE164: "+6281200000000" };
const input = { ...profile, ...contact, name: "Nama Contoh" };

describe("kontrak profil konsultan", () => {
  it("memisahkan pembuatan akun dan penautan eksplisit", () => {
    expect(createConsultantSchema.parse(input)).toEqual(input);
    const link = { ...profile, userId: "account", userVersion: 1 };
    expect(linkConsultantSchema.parse(link)).toEqual(link);
    expect(linkConsultantSchema.safeParse({ ...link, email: input.email }).success).toBe(false);
    expect(linkConsultantSchema.safeParse({ ...link, userVersion: 0 }).success).toBe(false);
    expect(createConsultantSchema.safeParse({ ...input, userId: "account" }).success).toBe(false);
  });
  it.each([
    { joinedOn: "2025-02-29" },
    { joinedOn: "2024-2-01" },
    { gender: "other" },
    { nickname: " " },
    { cityCode: "32.01" },
    { serviceProvinceCodes: ["3201"] },
    { serviceProvinceCodes: [] },
    { expertiseIds: [] },
    { expertiseIds: ["skill", "skill"] },
    { classOriginOptionId: " " },
    { cohortOptionId: "" },
    { email: "bukan-email" },
    { phoneE164: "08123" },
    { personalMeetingUrl: "http://example.test" },
    { personalMeetingUrl: "javascript:void(0)" },
    { provinceCode: "32" },
    { code: "CIC-K-0001" },
    { roleIds: ["admin"] },
    { status: "active" },
  ])("menolak masukan %o", (change) => {
    expect(createConsultantSchema.safeParse({ ...input, ...change }).success).toBe(false);
  });
  it("perubahan sebagian tidak menghapus pilihan yang tidak dikirim", () => {
    const change = { version: 2, personalMeetingUrl: "https://example.test/meet" };
    expect(updateConsultantSchema.parse(change)).toEqual(change);
    expect(updateOwnConsultantSchema.parse(change)).toEqual(change);
    expect(updateConsultantSchema.safeParse({ version: 2 }).success).toBe(false);
    expect(updateConsultantSchema.safeParse({ nickname: "Baru" }).success).toBe(false);
    expect(consultantAvailabilitySchema.safeParse({ version: 0, isAvailable: true }).success).toBe(
      false,
    );
  });
  it.each([
    "internalNotes",
    "name",
    "email",
    "userId",
    "code",
    "expertiseIds",
    "isHiddenOnLanding",
    "isAvailable",
  ])("menolak %s pada perubahan profil sendiri", (field) => {
    expect(
      updateOwnConsultantSchema.safeParse({ version: 1, nickname: "Baru", [field]: "x" }).success,
    ).toBe(false);
  });
  it("filter bawaan hanya aktif dan bersedia, tanpa parameter izin dari klien", () => {
    expect(consultantListQuerySchema.parse({})).toMatchObject({
      availability: "available",
      status: "active",
      sort: "name:asc",
      page: 1,
      pageSize: 25,
    });
    for (const invalid of [
      { searchContacts: true },
      { sort: "email:asc" },
      { pageSize: 100 },
      { province: "3201" },
    ])
      expect(consultantListQuerySchema.safeParse(invalid).success).toBe(false);
  });
  it("memisahkan kontak sendiri, daftar dan catatan internal", () => {
    const summary = {
      id: "id",
      code: "CIC-K-0001",
      name: input.name,
      nickname: input.nickname,
      cityCode: "3201",
      cityName: "Bogor",
      provinceCode: "32",
      provinceName: "Jawa Barat",
      cohortLabel: "Angkatan 1",
      expertise: ["Skill"],
      isAvailable: true,
      archivedAt: null,
      version: 1,
    };
    const detail = {
      ...summary,
      ...profile,
      classOriginLabel: "AKBS",
      businessSectorIds: [],
      businessSectors: [],
      serviceProvinces: ["Jawa Barat"],
      currentActivity: null,
    };
    const own = { ...detail, ...contact, personalMeetingUrl: null };
    const privateData = { ...own, internalNotes: "Catatan", isHiddenOnLanding: false };
    expect(consultantSummarySchema.parse(summary)).toEqual(summary);
    expect(consultantSummarySchema.safeParse({ ...summary, ...contact }).success).toBe(false);
    expect(consultantDetailSchema.parse(detail)).toEqual(detail);
    expect(consultantDetailSchema.safeParse({ ...detail, email: contact.email }).success).toBe(
      false,
    );
    expect(ownConsultantSchema.parse(own)).toEqual(own);
    expect(ownConsultantSchema.safeParse({ ...own, internalNotes: "Catatan" }).success).toBe(false);
    expect(privateConsultantSchema.parse(privateData)).toEqual(privateData);
  });
});
