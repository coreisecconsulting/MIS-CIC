import { completeFollowUpSchema, scheduleFollowUpSchema } from "@cic/contracts";
import { describe, expect, it } from "vitest";
import type { Actor } from "../../../kernel/actor";
import { assertSeesFollowUps, defaultPicOf, markerOf } from "./follow-ups";
import { assertManagesFollowUps } from "./notes";
import { dateInWib } from "./week";

const at = (time: string) => dateInWib(Date.parse(time));
const actor = (...permissions: string[]): Actor => ({
  userId: "saya",
  name: "Saya",
  permissions: new Map(
    permissions.map((item) => {
      const [name, scope = "all"] = item.split(":");
      return [name, scope] as never;
    }),
  ),
});

describe("tanggal WIB", () => {
  it.each([
    ["2027-01-04T16:59:59.999Z", "2027-01-04"],
    ["2027-01-04T17:00:00.000Z", "2027-01-05"],
    ["2026-12-31T17:00:00.000Z", "2027-01-01"],
    ["2028-02-28T17:00:00.000Z", "2028-02-29"],
  ])("%s adalah %s", (time, day) => expect(at(time)).toBe(day));
});

describe("penanda", () => {
  const due = (activeDueOn: string | null, time: string, hasAny = true) =>
    markerOf({ activeDueOn, hasAny }, at(time)).status;

  it("jatuh tempo hari ini baru terlambat sesudah pukul 00.00 WIB berikutnya", () => {
    expect(due("2027-01-05", "2027-01-04T16:59:59.999Z")).toBe("scheduled");
    expect(due("2027-01-05", "2027-01-04T17:00:00.000Z")).toBe("today");
    expect(due("2027-01-05", "2027-01-05T16:59:59.999Z")).toBe("today");
    expect(due("2027-01-05", "2027-01-05T17:00:00.000Z")).toBe("overdue");
  });

  it("tanpa yang aktif: belum pernah dibedakan dari tanpa jadwal", () => {
    expect(markerOf({ activeDueOn: null, hasAny: false }, "2027-01-05")).toEqual({
      status: "never",
      dueOn: null,
    });
    expect(markerOf({ activeDueOn: null, hasAny: true }, "2027-01-05").status).toBe("unscheduled");
  });
});

describe("izin", () => {
  const READ = ["clients.read", "clients.notes.read"];
  it("melihat butuh izin catatan bercakupan all", () => {
    expect(() => assertSeesFollowUps(actor(...READ))).not.toThrow();
    for (const grants of [
      ["clients.read"],
      ["clients.notes.read"],
      ["clients.read", "clients.crm.manage"],
      ["clients.read", "clients.notes.read:assigned"],
      ["clients.read:assigned", "clients.notes.read"],
    ])
      expect(() => assertSeesFollowUps(actor(...grants))).toThrow(/izin/);
  });

  it("mengelola butuh izin CRM dan menulis catatan", () => {
    const all = [...READ, "clients.notes.manage", "clients.crm.manage"];
    expect(() => assertManagesFollowUps(actor(...all))).not.toThrow();
    for (const missing of all)
      expect(() =>
        assertManagesFollowUps(
          actor(...all.map((name) => (name === missing ? `${name}:own` : name))),
        ),
      ).toThrow(/izin/);
  });
});

it("PIC yang diusulkan: PIC klien, lalu pengguna, hanya bila masih sah", () => {
  const pics = [
    { id: "eka", label: "Eka" },
    { id: "saya", label: "Saya" },
  ];
  expect(defaultPicOf(pics, "eka", actor())).toBe("eka");
  expect(defaultPicOf(pics, "nonaktif", actor())).toBe("saya");
  expect(defaultPicOf(pics, null, actor())).toBe("saya");
  expect(defaultPicOf([], "eka", actor())).toBeNull();
});

describe("isian dari luar", () => {
  const next = { dueOn: "2027-01-05", picUserId: "eka" };
  const done = { channel: "phone" };

  it("jadwal berikutnya atau alasan, tepat salah satu", () => {
    expect(completeFollowUpSchema.parse({ ...done, next })).toEqual({
      channel: "phone",
      summary: null,
      next: { ...next, action: null },
    });
    expect(completeFollowUpSchema.safeParse({ ...done, noNextReason: "Menunggu" }).success).toBe(
      true,
    );
    for (const wrong of [
      done,
      { ...done, next, noNextReason: "Menunggu" },
      { ...done, noNextReason: "   " },
      { ...done, noNextReason: "\u200b" },
      { ...done, noNextReason: "a".repeat(501) },
      { next },
      { channel: "fax", next },
      { ...done, next, doneAt: 1 },
      { ...done, next: { ...next, dueOn: "2027-02-30" } },
    ])
      expect(completeFollowUpSchema.safeParse(wrong).success, JSON.stringify(wrong)).toBe(false);
  });

  it("jadwal menolak pembuat, waktu, dan status dari luar", () => {
    expect(scheduleFollowUpSchema.safeParse(next).success).toBe(true);
    for (const extra of [{ createdBy: "x" }, { stoppedAt: 1 }, { doneAt: 1 }, { dueOn: "5/1/27" }])
      expect(scheduleFollowUpSchema.safeParse({ ...next, ...extra }).success).toBe(false);
  });
});
