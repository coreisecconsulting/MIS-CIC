import { describe, expect, it } from "vitest";
import {
  assertArchivable,
  assertEditable,
  assertRestorable,
  type ClientDetails,
  startClient,
} from "./client";
import { clientCode } from "./client-code";

const details: ClientDetails = {
  businessName: "Usaha Contoh",
  ownerName: "Pemilik Contoh",
  ownerPhoneE164: "+6281200000001",
  ownerPosition: null,
  sectorOptionId: null,
  ownershipOptionId: null,
  legalFormOptionId: null,
  businessAgeOptionId: null,
  cityCode: null,
  employeeCount: null,
  branchCount: null,
  paySchemeOptionId: null,
  dutyClarityOptionId: null,
  dailyManagerOptionId: null,
  revenueRangeOptionId: null,
  capitalSourceOptionId: null,
  businessModel: null,
  operatingPhaseOptionId: null,
  qualification: "needs_data",
  intakeSourceId: null,
  picUserId: null,
};
const origin = {
  clientId: "c1",
  entryId: "h1",
  code: clientCode(1),
  createdBy: "u-masuk",
  now: 1000,
};

it("kode klien berurutan dan tidak terpotong setelah 9999", () => {
  expect([1, 42, 9999, 10000].map(clientCode)).toEqual([
    "CIC-C-0001",
    "CIC-C-0042",
    "CIC-C-9999",
    "CIC-C-10000",
  ]);
  for (const wrong of [0, -1, 1.5, Number.NaN]) expect(() => clientCode(wrong)).toThrow(RangeError);
});

describe("klien baru", () => {
  it("mulai di Lead masuk dengan satu catatan riwayat, atas nama yang masuk", () => {
    const { client, entry } = startClient(details, origin);
    expect(client).toMatchObject({
      stage: "lead_in",
      createdBy: "u-masuk",
      code: "CIC-C-0001",
      version: 1,
      archivedAt: null,
      lostReason: null,
    });
    expect(entry).toEqual({
      id: "h1",
      clientId: "c1",
      from: null,
      to: "lead_in",
      reason: null,
      changedBy: "u-masuk",
      changedAt: 1000,
    });
  });

  it("isian yang mencoba menentukan pembuat, kode, atau tahapnya tidak berpengaruh", () => {
    const forged = { ...details, createdBy: "orang-lain", code: "CIC-C-9999", stage: "completed" };
    expect(startClient(forged, origin).client).toMatchObject({
      createdBy: "u-masuk",
      code: "CIC-C-0001",
      stage: "lead_in",
    });
  });
});

it("arsip hanya untuk yang aktif, pulihkan hanya untuk yang terarsip", () => {
  const active = { archivedAt: null };
  const archived = { archivedAt: 5 };
  expect(() => assertEditable(active)).not.toThrow();
  expect(() => assertArchivable(active)).not.toThrow();
  expect(() => assertRestorable(active)).toThrow();
  expect(() => assertEditable(archived)).toThrow();
  expect(() => assertArchivable(archived)).toThrow();
  expect(() => assertRestorable(archived)).not.toThrow();
});
