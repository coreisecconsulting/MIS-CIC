import { env } from "cloudflare:workers";
import {
  dateExceptionResponseSchema,
  EXPECTED_ACTOR_HEADER,
  type MyAvailabilityResponse,
  myAvailabilityResponseSchema,
} from "@cic/contracts";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_EXCEPTIONS } from "../src/modules/scheduling/application/my-availability";
import { customRole, errorOf, prepareClients, ROLES, type Role, request } from "./client-api";
import { sql } from "./client-fixtures";

const PATH = "/me/availability";
const DAY = 86_400_000;
/** Tanggal WIB, `days` hari dari sekarang. Server memakai jam sungguhan. */
const day = (days: number) =>
  new Date(Date.now() + 7 * 3_600_000 + days * DAY).toISOString().slice(0, 10);

let sequence = 7000;
/** Tidak ada peran bawaan yang punya izinnya (T11), jadi test membuat perannya sendiri. */
async function addConsultant(cityCode = "3201") {
  const role = await customRole({ "scheduling.respond": "own" });
  sequence += 1;
  await sql(
    `INSERT INTO consultants (id, code, user_id, nickname, gender, city_code, class_origin_option_id,
       cohort_option_id, joined_on, availability_confirmed_at, created_at, updated_at)
     VALUES (?, ?, ?, 'Contoh', 'male', ?, 'jadwal-asal', 'jadwal-angkatan', '2026-01-01', 1, 1, 1)`,
    `k-${role}`,
    `CIC-K-${String(sequence).padStart(4, "0")}`,
    role,
    cityCode,
  ).run();
  return role;
}
const read = async (role: Role): Promise<MyAvailabilityResponse["data"]> => {
  const response = await request(role, "GET", PATH);
  expect(response.status, await response.clone().text()).toBe(200);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  return myAvailabilityResponseSchema.parse(await response.json()).data;
};
const save = (role: Role, version: number, cells: unknown) =>
  request(role, "PUT", `${PATH}/weekly`, { version, cells });
const add = (role: Role, body: Record<string, unknown>) =>
  request(role, "POST", `${PATH}/exceptions`, {
    kind: "unavailable",
    startsOn: day(1),
    endsOn: day(3),
    ...body,
  });
const added = async (role: Role, body: Record<string, unknown> = {}) => {
  const response = await add(role, body);
  expect(response.status, await response.clone().text()).toBe(201);
  return dateExceptionResponseSchema.parse(await response.json()).data;
};
const audits = async (role: Role) =>
  (
    await sql(
      "SELECT action, entity_id, metadata_json FROM audit_logs WHERE actor_user_id = ? ORDER BY id",
      role,
    ).all<{ action: string; entity_id: string; metadata_json: string }>()
  ).results;
const TUESDAY = [{ weekday: 2, shiftId: "shift-2" }];

let mine: Role;
beforeAll(async () => {
  await prepareClients();
  await env.DB.batch([
    sql(`INSERT OR IGNORE INTO master_options (id, set_key, code, label, created_at, updated_at)
      VALUES ('jadwal-asal', 'class_origin', 'jadwal-asal', 'Asal jadwal', 1, 1),
             ('jadwal-angkatan', 'batch', 'jadwal-angkatan', 'Angkatan jadwal', 1, 1)`),
  ]);
});
beforeEach(async () => {
  await sql("UPDATE consultation_shifts SET is_active = 1, weekday_mask = 127").run();
  mine = await addConsultant();
});

describe("akses", () => {
  it.each(ROLES)("%s ditolak di semua alamat sebelum izinnya dibagikan", async (role) => {
    for (const response of [
      await request(role, "GET", PATH),
      await save(role, 0, TUESDAY),
      await add(role, {}),
      await request(role, "DELETE", `${PATH}/exceptions/x`),
    ])
      expect(response.status).toBe(403);
  });

  it("tanpa profil, atau profilnya diarsipkan, dijawab 404 dan tidak menyimpan apa pun", async () => {
    const without = await customRole({ "scheduling.respond": "own" });
    await sql("UPDATE consultants SET archived_at = 1 WHERE user_id = ?", mine).run();
    for (const role of [without, mine]) {
      expect((await request(role, "GET", PATH)).status).toBe(404);
      expect((await save(role, 0, TUESDAY)).status).toBe(404);
      expect((await add(role, {})).status).toBe(404);
      expect(await audits(role)).toEqual([]);
    }
  });

  it("jadwal orang lain tidak terbaca, tidak berubah, dan cutinya dijawab 404", async () => {
    const other = await addConsultant();
    await save(other, 0, TUESDAY);
    const leave = await added(other);
    expect(await read(mine)).toMatchObject({ version: 0, weekly: [], exceptions: [] });
    expect((await request(mine, "DELETE", `${PATH}/exceptions/${leave.id}`)).status).toBe(404);
    expect((await save(mine, 0, [])).status).toBe(200);
    // ID konsultan tidak diterima sebagai isian.
    const body = { version: 1, cells: [], consultantId: `k-${other}` };
    expect((await request(mine, "PUT", `${PATH}/weekly`, body)).status).toBe(400);
    expect(await read(other)).toMatchObject({ version: 1, weekly: TUESDAY, exceptions: [leave] });
  });

  it("layar yang dibuka akun lain ditolak", async () => {
    const response = await request(
      mine,
      "PUT",
      `${PATH}/weekly`,
      { version: 0, cells: [] },
      {
        [EXPECTED_ACTOR_HEADER]: "orang-lain",
      },
    );
    expect(response.status).toBe(409);
    expect((await read(mine)).version).toBe(0);
  });
});

describe("jadwal mingguan", () => {
  it("awalnya kosong dengan semua shift, lalu setiap simpan mengganti seluruhnya", async () => {
    const empty = await read(mine);
    expect(empty).toMatchObject({ version: 0, timeZone: "WIB", weekly: [], exceptions: [] });
    expect(empty.shifts.map(({ id }) => id).slice(0, 2)).toEqual(["shift-1", "shift-2"]);
    const first = await save(mine, 0, [...TUESDAY, { weekday: 4, shiftId: "shift-4" }]);
    expect(await first.json()).toEqual({ data: { version: 1 } });
    await save(mine, 1, [{ weekday: 7, shiftId: "shift-1" }]);
    expect(await read(mine)).toMatchObject({
      version: 2,
      weekly: [{ weekday: 7, shiftId: "shift-1" }],
    });
    expect((await save(mine, 2, [])).status).toBe(200);
    expect((await read(mine)).weekly).toEqual([]);
    expect((await audits(mine)).map(({ action }) => action)).toEqual(
      Array(3).fill("consultant-schedule.updated"),
    );
  });

  it.each([
    ["5171", "WITA"],
    ["9171", "WIT"],
  ])("zona tampilan mengikuti kota %s", async (city, zone) => {
    expect((await read(await addConsultant(city))).timeZone).toBe(zone);
  });

  it.each([0, 1])(
    "dua simpanan bersamaan di versi %i: tepat satu yang tersimpan",
    async (version) => {
      if (version === 1) await save(mine, 0, []);
      const choices = [1, 2, 3, 4, 5].map((weekday) => [{ weekday, shiftId: "shift-1" }]);
      const responses = await Promise.all(choices.map((cells) => save(mine, version, cells)));
      const winners = responses.flatMap(({ status }, index) => (status === 200 ? [index] : []));
      expect(winners).toHaveLength(1);
      for (const response of responses.filter(({ status }) => status !== 200))
        expect(await errorOf(response)).toMatchObject({ code: "STALE_VERSION" });
      expect(await read(mine)).toMatchObject({
        version: version + 1,
        weekly: choices[winners[0] ?? -1],
      });
      expect(await audits(mine)).toHaveLength(version + 1);
    },
  );

  it("menolak versi yang tidak pernah ada tanpa mengubah isinya", async () => {
    await save(mine, 0, TUESDAY);
    for (const version of [0, 5]) expect((await save(mine, version, [])).status).toBe(409);
    expect((await read(mine)).weekly).toEqual(TUESDAY);
  });

  it("menolak shift asing, nonaktif, tidak berlaku di hari itu, atau kotak berulang", async () => {
    await sql("UPDATE consultation_shifts SET is_active = 0 WHERE id = 'shift-5'").run();
    await sql("UPDATE consultation_shifts SET weekday_mask = 15 WHERE id = 'shift-3'").run();
    for (const cells of [
      [{ weekday: 1, shiftId: "asing" }],
      [{ weekday: 1, shiftId: "shift-5" }],
      [{ weekday: 5, shiftId: "shift-3" }],
      [{ weekday: 8, shiftId: "shift-1" }],
      [...TUESDAY, ...TUESDAY],
    ])
      expect((await save(mine, 0, cells)).status).toBe(400);
    expect((await read(mine)).version).toBe(0);
  });

  it("kotak yang shift-nya kemudian ditutup tidak tampil, jadi sisanya tetap bisa disimpan", async () => {
    await save(mine, 0, [...TUESDAY, { weekday: 5, shiftId: "shift-3" }]);
    await sql("UPDATE consultation_shifts SET weekday_mask = 15 WHERE id = 'shift-3'").run();
    const { version, weekly } = await read(mine);
    expect(weekly).toEqual(TUESDAY);
    expect((await save(mine, version, weekly)).status).toBe(200);
  });
});

describe("cuti dan buka khusus", () => {
  it("tersimpan, terurut menurut tanggal, lalu hilang sesudah dicabut", async () => {
    const later = await added(mine, { startsOn: day(20), endsOn: day(22) });
    const open = await added(mine, {
      kind: "available",
      startsOn: day(0),
      endsOn: day(6),
      shiftId: "shift-4",
    });
    expect((await read(mine)).exceptions).toEqual([open, later]);
    expect(later.shiftId).toBeNull();
    const revoke = () => request(mine, "DELETE", `${PATH}/exceptions/${later.id}`);
    expect((await revoke()).status).toBe(204);
    expect((await revoke()).status).toBe(404);
    expect((await read(mine)).exceptions).toEqual([open]);
    expect((await audits(mine)).map(({ action }) => action)).toEqual([
      "date-exception.created",
      "date-exception.created",
      "date-exception.revoked",
    ]);
  });

  it("tidak mengubah versi jadwal mingguan", async () => {
    await save(mine, 0, TUESDAY);
    await added(mine);
    expect((await read(mine)).version).toBe(1);
  });

  it("dicabut bersamaan: satu yang berhasil dan tercatat sekali", async () => {
    const { id } = await added(mine);
    const statuses = (
      await Promise.all([1, 2, 3].map(() => request(mine, "DELETE", `${PATH}/exceptions/${id}`)))
    ).map(({ status }) => status);
    expect(statuses.filter((status) => status === 204)).toHaveLength(1);
    expect(await audits(mine)).toHaveLength(2);
  });

  it.each([
    ["mulai kemarin", { startsOn: day(-1) }, "startsOn"],
    ["selesai sebelum mulai", { startsOn: day(4) }, "endsOn"],
    ["lebih dari setahun", { endsOn: day(400) }, "endsOn"],
    ["tanggal yang tidak ada", { startsOn: "2027-02-30", endsOn: "2027-03-02" }, "startsOn"],
    ["shift asing", { shiftId: "asing" }, "shiftId"],
  ])("menolak %s", async (_, body, field) => {
    const response = await add(mine, body);
    expect(response.status).toBe(400);
    expect(Object.keys((await errorOf(response)).fields ?? {})).toContain(field);
    expect((await read(mine)).exceptions).toEqual([]);
  });

  it("menolak shift yang tidak berlaku di tanggalnya, dan alasan cuti tidak diterima", async () => {
    const weekday = new Date(day(1)).getUTCDay() || 7;
    const mask = 127 & ~(1 << (weekday - 1));
    await sql("UPDATE consultation_shifts SET weekday_mask = ? WHERE id = 'shift-3'", mask).run();
    const body = { kind: "available", endsOn: day(1), shiftId: "shift-3" };
    expect((await add(mine, body)).status).toBe(400);
    expect((await add(mine, { reason: "sakit" })).status).toBe(400);
  });

  it("menolak catatan yang persis sama dan yang melewati batas", async () => {
    await added(mine);
    expect((await add(mine, {})).status).toBe(400);
    await sql(
      `WITH RECURSIVE n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
       INSERT INTO consultant_date_exceptions (id, consultant_id, kind, starts_on, ends_on, created_by, created_at)
       SELECT ? || i, ?, 'unavailable', ?, ?, ?, 1 FROM n`,
      MAX_EXCEPTIONS,
      `${mine}-`,
      `k-${mine}`,
      day(5),
      day(5),
      mine,
    ).run();
    expect((await errorOf(await add(mine, { endsOn: day(9) }))).code).toBe("BUSINESS_RULE");
  });

  it("yang sudah lewat tidak tampil dan tidak bisa dicabut", async () => {
    await sql(
      `INSERT INTO consultant_date_exceptions (id, consultant_id, kind, starts_on, ends_on, created_by, created_at)
       VALUES (?, ?, 'unavailable', '2026-01-01', ?, ?, 1)`,
      `lama-${mine}`,
      `k-${mine}`,
      day(-1),
      mine,
    ).run();
    expect((await read(mine)).exceptions).toEqual([]);
    expect((await request(mine, "DELETE", `${PATH}/exceptions/lama-${mine}`)).status).toBe(404);
  });
});
