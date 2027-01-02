import {
  closedDatesResponseSchema,
  schedulingSetupResponseSchema,
  shiftResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { customRole, errorOf, prepareClients, ROLES, type Role, request } from "./client-api";
import { sql } from "./client-fixtures";

const SETTINGS = "/scheduling/settings";
const SHIFTS = "/scheduling/shifts";
const CLOSED = "/scheduling/closed-dates";
const ADMIN: Role = "super-admin";
const day = (days: number) =>
  new Date(Date.now() + 7 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

const setup = async () =>
  schedulingSetupResponseSchema.parse(await (await request(ADMIN, "GET", SETTINGS)).json()).data;
const evening = { name: "Shift malam", startMinute: 1140, endMinute: 1260, weekdays: [1, 2, 3] };
const newShift = async () =>
  shiftResponseSchema.parse(await (await request(ADMIN, "POST", SHIFTS, evening)).json()).data;
const actionsOn = async (id: string) =>
  (await sql("SELECT action FROM audit_logs WHERE entity_id = ? ORDER BY id", id).all()).results;

beforeEach(async () => {
  await prepareClients();
  await sql("DELETE FROM scheduling_closed_dates").run();
});

describe("akses", () => {
  it.each(ROLES.filter((role) => role !== ADMIN))(
    "%s tidak bisa mengatur apa pun",
    async (role) => {
      for (const [method, path, body] of [
        ["GET", SETTINGS],
        ["PATCH", SETTINGS, { offerHoldHours: 24, version: 1 }],
        ["POST", SHIFTS, evening],
        ["PATCH", `${SHIFTS}/shift-1`, { version: 1, isActive: false }],
      ] as const)
        expect((await request(role, method, path, body)).status).toBe(403);
    },
  );

  it.each(ROLES)("tanggal tutup tertutup bagi %s sebelum izinnya dibagikan", async (role) => {
    const body = { closedOn: day(1), label: "Libur contoh" };
    expect((await request(role, "GET", CLOSED)).status).toBe(403);
    expect((await request(role, "POST", CLOSED, body)).status).toBe(403);
    expect((await request(role, "DELETE", `${CLOSED}/${day(1)}`)).status).toBe(403);
  });

  it("cakupan own tidak cukup, dan membaca tidak berarti boleh mengubah", async () => {
    const own = await customRole({ "master-data.manage": "own", "scheduling.read": "own" });
    expect((await request(own, "GET", SETTINGS)).status).toBe(403);
    expect((await request(own, "GET", CLOSED)).status).toBe(403);
    const reader = await customRole({ "scheduling.read": "all" });
    expect((await request(reader, "GET", CLOSED)).status).toBe(200);
    const body = { closedOn: day(1), label: "Libur contoh" };
    expect((await request(reader, "POST", CLOSED, body)).status).toBe(403);
  });
});

describe("lama tawaran", () => {
  it("diubah dengan versi, dan hanya satu dari beberapa perubahan bersamaan yang tersimpan", async () => {
    const { version } = (await setup()).settings;
    const hours = [12, 24, 36, 72];
    const responses = await Promise.all(
      hours.map((offerHoldHours) => request(ADMIN, "PATCH", SETTINGS, { offerHoldHours, version })),
    );
    const winner = responses.findIndex(({ status }) => status === 200);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(3);
    expect((await setup()).settings).toEqual({
      offerHoldHours: hours[winner],
      version: version + 1,
    });
  });

  it.each([0, 169, 1.5])("menolak %s jam", async (offerHoldHours) => {
    const response = await request(ADMIN, "PATCH", SETTINGS, { offerHoldHours, version: 1 });
    expect(response.status).toBe(400);
  });
});

describe("shift", () => {
  it("dibuat, diubah sebagian, dan dinonaktifkan; jamnya tetap", async () => {
    const shift = await newShift();
    expect(shift).toEqual({ ...evening, id: expect.any(String), isActive: true, version: 1 });
    const path = `${SHIFTS}/${shift.id}`;
    expect((await request(ADMIN, "PATCH", path, { version: 1, weekdays: [6] })).status).toBe(200);
    expect((await request(ADMIN, "PATCH", path, { version: 2, isActive: false })).status).toBe(200);
    const saved = (await setup()).shifts.find(({ id }) => id === shift.id);
    expect(saved).toEqual({ ...shift, weekdays: [6], isActive: false, version: 3 });
    const hours = await request(ADMIN, "PATCH", path, { version: 3, startMinute: 600 });
    expect(hours.status).toBe(400);
    expect(await actionsOn(shift.id)).toEqual([
      { action: "shift.created" },
      { action: "shift.updated" },
      { action: "shift.updated" },
    ]);
  });

  it("perubahan kolom berbeda yang bersamaan tidak saling menimpa diam-diam", async () => {
    const { id } = await newShift();
    const changes = [{ name: "Nama baru" }, { weekdays: [7] }, { isActive: false }];
    const responses = await Promise.all(
      changes.map((change) =>
        request(ADMIN, "PATCH", `${SHIFTS}/${id}`, { version: 1, ...change }),
      ),
    );
    const winner = responses.findIndex(({ status }) => status === 200);
    const refused = responses.filter(({ status }) => status !== 200);
    expect(refused).toHaveLength(2);
    for (const response of refused) expect((await errorOf(response)).code).toBe("STALE_VERSION");
    const saved = (await setup()).shifts.find((shift) => shift.id === id);
    expect(saved).toEqual({ ...evening, isActive: true, ...changes[winner], id, version: 2 });
    expect(await actionsOn(id)).toHaveLength(2);
  });

  it("menolak jam terbalik, bukan kelipatan 30, tanpa hari, dan shift asing", async () => {
    for (const change of [{ endMinute: 1140 }, { startMinute: 1145 }, { weekdays: [] }])
      expect((await request(ADMIN, "POST", SHIFTS, { ...evening, ...change })).status).toBe(400);
    const missing = await request(ADMIN, "PATCH", `${SHIFTS}/asing`, {
      version: 1,
      isActive: true,
    });
    expect(missing.status).toBe(404);
  });
});

describe("tanggal tutup", () => {
  let officer: Role;
  beforeEach(async () => {
    officer = await customRole({ "scheduling.read": "all", "scheduling.needs.manage": "all" });
  });
  const close = (closedOn: string, label = "Libur contoh") =>
    request(officer, "POST", CLOSED, { closedOn, label });
  const list = async () =>
    closedDatesResponseSchema.parse(await (await request(officer, "GET", CLOSED)).json()).data;

  it("ditambah, diurutkan, lalu dihapus sekali", async () => {
    expect((await close(day(9))).status).toBe(201);
    expect((await close(day(0))).status).toBe(201);
    expect((await list()).map(({ closedOn }) => closedOn)).toEqual([day(0), day(9)]);
    const remove = () => request(officer, "DELETE", `${CLOSED}/${day(9)}`);
    expect((await remove()).status).toBe(204);
    expect((await remove()).status).toBe(404);
    expect(await list()).toHaveLength(1);
    expect((await actionsOn(day(9))).slice(-2)).toEqual([
      { action: "closed-date.created" },
      { action: "closed-date.removed" },
    ]);
  });

  it("menolak tanggal ganda, lampau, terlalu jauh, dan tanpa keterangan", async () => {
    await close(day(3));
    for (const response of [
      await close(day(3)),
      await close(day(-1)),
      await close(day(731)),
      await close(day(4), " "),
    ])
      expect(response.status).toBe(400);
    expect(await list()).toHaveLength(1);
  });
});
