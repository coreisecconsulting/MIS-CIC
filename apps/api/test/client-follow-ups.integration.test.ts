import { env } from "cloudflare:workers";
import {
  type ClientFollowUps,
  clientFollowUpsResponseSchema,
  clientPageSchema,
  crmBoardResponseSchema,
  crmColumnResponseSchema,
  followUpSavedResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { type StageKey, stageId } from "../src/modules/clients/domain/stages";
import { dateInWib } from "../src/modules/clients/domain/week";
import {
  auditOf,
  basic,
  created,
  customRole,
  errorOf,
  move,
  prepareClients,
  type Role,
  request,
  requestRacing,
  rowOf,
  setArchived,
} from "./client-api";

beforeEach(prepareClients);

const DAY = 86_400_000;
const day = (offset: number) => dateInWib(Date.now() + offset * DAY);
const SECRET = "Isi rahasia";
const client = async (changes = {}) => (await created("operations", basic(changes))).id;
const path = (id: string, followUp?: string) =>
  `/clients/${id}/followups${followUp ? `/${followUp}/complete` : ""}`;
const schedule = (id: string, body: object = {}, role: Role | null = "operations") =>
  request(role, "POST", path(id), { dueOn: day(3), picUserId: "marketing", ...body });
const complete = (id: string, followUp: string, body: object, role: Role | null = "operations") =>
  request(role, "POST", path(id, followUp), { channel: "whatsapp", summary: SECRET, ...body });
const idOf = async (response: Response) => {
  expect(response.status, await response.clone().text()).toBeLessThan(300);
  return followUpSavedResponseSchema.parse(await response.json()).data.id;
};
const read = async (id: string, role: Role = "operations"): Promise<ClientFollowUps> =>
  clientFollowUpsResponseSchema.parse(await (await request(role, "GET", path(id))).json()).data;
const next = { dueOn: day(7), picUserId: "operations" };
const rows = async (id: string) =>
  (
    await env.DB.prepare("SELECT * FROM client_followups WHERE client_id = ? ORDER BY rowid")
      .bind(id)
      .all<Record<string, unknown>>()
  ).results;
/** Menulis langsung, untuk jatuh tempo yang sudah lewat. */
const overdue = (id: string, dueOn = day(-1)) =>
  env.DB.prepare(
    `INSERT INTO client_followups (id, client_id, pic_user_id, due_on, created_by, created_at)
     VALUES (?, ?, 'marketing', ?, 'operations', 1)`,
  )
    .bind(crypto.randomUUID(), id, dueOn)
    .run();
/** Keadaan yang tidak boleh berubah saat permintaannya ditolak. */
const untouched = async (id: string, attempt: () => Promise<Response>) => {
  const before = [await rows(id), await auditOf(id)];
  const response = await attempt();
  expect([await rows(id), await auditOf(id)]).toEqual(before);
  return response;
};

describe("menjadwalkan", () => {
  it("tersimpan dengan pembuat dari sesi, tampil sebagai yang aktif, dan tercatat tanpa isinya", async () => {
    const id = await client({ picUserId: "marketing" });
    expect(await read(id)).toMatchObject({
      marker: { status: "never", dueOn: null },
      active: null,
      history: [],
      form: { defaultPicId: "marketing" },
    });
    await idOf(await schedule(id));
    const found = await read(id);
    expect(found).toMatchObject({
      marker: { status: "scheduled", dueOn: day(3) },
      active: { state: "active", pic: { id: "marketing" }, channel: null, closedAt: null },
    });
    expect(found.active?.createdBy).toBe("Nama operations");
    expect(
      (await auditOf(id)).map(({ action, actor, metadata }) => [action, actor, metadata]),
    ).toEqual([["client.followup-created", "operations", null]]);
  });

  it.each([
    [{ dueOn: day(-1) }, "dueOn"],
    [{ picUserId: "consultant" }, "picUserId"],
    [{ picUserId: "pusat-nonaktif" }, "picUserId"],
    [{ picUserId: "tidak-ada" }, "picUserId"],
    [{ dueOn: "2027-02-30" }, "dueOn"],
    [{ createdBy: "qa" }, "createdBy"],
  ])("%o ditolak di isiannya", async (body, field) => {
    const id = await client();
    const response = await untouched(id, () => schedule(id, body));
    expect(response.status).toBe(400);
    expect(Object.keys((await errorOf(response)).fields ?? {})).toEqual([field]);
  });

  it("hari ini boleh, dan sudah berarti jatuh tempo hari ini", async () => {
    const id = await client();
    await idOf(await schedule(id, { dueOn: day(0) }));
    expect((await read(id)).marker).toEqual({ status: "today", dueOn: day(0) });
  });

  it("satu aktif per klien, juga dari banyak permintaan bersamaan", async () => {
    const id = await client();
    const results = await Promise.all(Array.from({ length: 8 }, () => schedule(id)));
    expect(results.map(({ status }) => status).sort()).toEqual([201, ...Array(7).fill(409)]);
    expect(await rows(id)).toHaveLength(1);
    expect(await auditOf(id)).toHaveLength(1);
    const again = await untouched(id, () => schedule(id));
    expect([again.status, (await errorOf(again)).code]).toEqual([409, "CONFLICT"]);
  });

  it.each([
    [
      "follow up lain",
      `INSERT INTO client_followups (id, client_id, pic_user_id, due_on, created_by, created_at)
       SELECT 'rival-' || id, id, 'marketing', '2030-01-01', 'marketing', 1 FROM clients WHERE id = ?`,
      409,
    ],
    ["klien diarsipkan", "UPDATE clients SET archived_at = 5, updated_at = 5 WHERE id = ?", 422],
    [
      "PIC dinonaktifkan",
      "UPDATE users SET status = 'disabled' WHERE id = 'marketing' AND ? IS NOT NULL",
      400,
    ],
  ])("didahului %s sesudah diperiksa: ditolak dengan alasan yang tepat", async (_, sql, status) => {
    const id = await client();
    try {
      const response = await requestRacing(env.DB.prepare(sql).bind(id), "POST", path(id), {
        dueOn: day(3),
        picUserId: "marketing",
      });
      expect(response.status, await response.clone().text()).toBe(status);
      expect((await rows(id)).filter((row) => !String(row.id).startsWith("rival"))).toEqual([]);
      expect(await auditOf(id)).toEqual([]);
    } finally {
      await env.DB.prepare("UPDATE users SET status = 'active' WHERE id = 'marketing'").run();
    }
  });
});

describe("menyelesaikan", () => {
  it("dengan jadwal berikutnya: keduanya tersimpan bersama", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    await idOf(await complete(id, first, { next: { ...next, action: "Kirim proposal" } }));
    const found = await read(id);
    expect(found.marker).toEqual({ status: "scheduled", dueOn: next.dueOn });
    expect(found.active).toMatchObject({ dueOn: next.dueOn, pic: { id: "operations" } });
    expect(found.history).toMatchObject([
      {
        id: first,
        state: "done",
        channel: "whatsapp",
        summary: SECRET,
        nextAction: "Kirim proposal",
        noNextReason: null,
      },
    ]);
    const audit = await auditOf(id);
    expect(audit.map(({ action }) => action)).toEqual([
      "client.followup-created",
      "client.followup-completed",
      "client.followup-created",
    ]);
    expect(JSON.stringify(audit)).not.toMatch(/rahasia|proposal/i);
  });

  it("tanpa jadwal berikutnya: alasannya tersimpan, dan penandanya bukan belum di-follow up", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    await idOf(await complete(id, first, { noNextReason: "Menunggu klien" }));
    const found = await read(id);
    expect(found).toMatchObject({
      marker: { status: "unscheduled", dueOn: null },
      active: null,
      history: [{ state: "done", noNextReason: "Menunggu klien" }],
    });
    await idOf(await schedule(id));
    expect((await read(id)).marker?.status).toBe("scheduled");
  });

  it.each([
    [{}, "next"],
    [{ next, noNextReason: "Dua-duanya" }, "next"],
    [{ noNextReason: "  " }, "noNextReason"],
    [{ next: { ...next, dueOn: day(-1) } }, "next.dueOn"],
    [{ next: { ...next, picUserId: "consultant" } }, "next.picUserId"],
    [{ next, channel: "fax" }, "channel"],
  ])("%o ditolak, dan yang lama tetap aktif", async (body, field) => {
    const id = await client();
    const first = await idOf(await schedule(id));
    const response = await untouched(id, () => complete(id, first, body));
    expect(response.status).toBe(400);
    expect(Object.keys((await errorOf(response)).fields ?? {})).toEqual([field]);
  });

  it("dua penyelesaian bersamaan: satu berhasil, dan hanya satu jadwal berikutnya", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    const results = await Promise.all([
      complete(id, first, { next }),
      complete(id, first, { next }, "marketing"),
      complete(id, first, { noNextReason: "Lain" }),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
    expect((await rows(id)).filter((row) => row.done_at !== null)).toHaveLength(1);
    expect((await rows(id)).length).toBeLessThanOrEqual(2);
    const late = await untouched(id, () => complete(id, first, { next }));
    expect((await errorOf(late)).code).toBe("STALE_VERSION");
  });

  it.each([
    ["klien diarsipkan", "UPDATE clients SET archived_at = 5, updated_at = 5 WHERE id = ?", 409, 0],
    [
      "PIC berikutnya dinonaktifkan",
      "UPDATE users SET status = 'disabled' WHERE id = 'marketing' AND ? IS NOT NULL",
      400,
      1,
    ],
  ])("didahului %s: penyelesaiannya ikut batal", async (_, sql, status, active) => {
    const id = await client();
    const first = await idOf(await schedule(id));
    try {
      const response = await requestRacing(
        env.DB.prepare(sql).bind(id),
        "POST",
        path(id, first),
        { channel: "phone", next: { dueOn: day(5), picUserId: "marketing" } },
        { size: 6 },
      );
      expect(response.status, await response.clone().text()).toBe(status);
      const [only, ...more] = await rows(id);
      expect(more).toEqual([]);
      expect(only).toMatchObject({ done_at: null, channel: null, summary: null });
      expect(only?.stopped_at === null ? 1 : 0).toBe(active);
      expect((await auditOf(id)).map(({ action }) => action)).toEqual(["client.followup-created"]);
    } finally {
      await env.DB.prepare("UPDATE users SET status = 'active' WHERE id = 'marketing'").run();
    }
  });

  it("follow up klien lain dan yang tidak ada: 404", async () => {
    const [mine, other] = [await client(), await client()];
    const theirs = await idOf(await schedule(other));
    expect((await untouched(other, () => complete(mine, theirs, { next }))).status).toBe(404);
    expect((await complete(mine, "tidak-ada", { next })).status).toBe(404);
    expect((await schedule("tidak-ada")).status).toBe(404);
    expect((await request("operations", "GET", path("tidak-ada"))).status).toBe(404);
  });
});

describe("klien berhenti dan dibuka lagi", () => {
  const stageMove = async (id: string, to: StageKey, reason?: string) =>
    request("operations", "POST", `/clients/${id}/stage`, {
      version: (await rowOf(id)).version,
      to,
      ...(reason && { reason }),
    });

  it("tidak lanjut: dihentikan pada waktu perpindahannya; dibuka lagi: tidak hidup sendiri", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    expect((await stageMove(id, "lost", "Batal")).status).toBe(200);
    const closed = await read(id);
    expect(closed).toMatchObject({ marker: null, active: null });
    expect(closed.history).toMatchObject([{ id: first, state: "stopped", channel: null }]);
    expect((await rows(id))[0]?.stopped_at).toBe((await rowOf(id)).updated_at);
    expect((await untouched(id, () => schedule(id))).status).toBe(422);
    expect((await untouched(id, () => complete(id, first, { next }))).status).toBe(409);

    expect((await stageMove(id, "lead_in", "Lanjut lagi")).status).toBe(200);
    expect(await read(id)).toMatchObject({
      marker: { status: "unscheduled" },
      active: null,
      history: [{ id: first, state: "stopped" }],
    });
    await idOf(await schedule(id));
    expect((await read(id)).history).toHaveLength(1);
  });

  it("arsip dan pulihkan: sama", async () => {
    const id = await client();
    await idOf(await schedule(id));
    expect((await setArchived("operations", id, "archive")).status).toBe(200);
    expect(await read(id)).toMatchObject({ marker: null, history: [{ state: "stopped" }] });
    expect((await schedule(id)).status).toBe(422);
    expect((await setArchived("operations", id, "restore", 2)).status).toBe(200);
    expect(await read(id)).toMatchObject({ marker: { status: "unscheduled" }, active: null });
  });

  it("selesai: dihentikan. Pindah tahap biasa: tidak", async () => {
    const id = await client();
    await idOf(await schedule(id));
    const stages: StageKey[] = [
      "lead_in",
      "qualification",
      "follow_up",
      "initial_consultation",
      "assessment",
      "result_presentation",
      "agreement",
      "engagement",
    ];
    for (const [index, to] of stages.entries())
      if (index > 0) await move(id, stageId(stages[index - 1] as StageKey), stageId(to));
    expect((await read(id)).active).not.toBeNull();
    await move(id, "stage-engagement", "stage-completed");
    expect(await read(id)).toMatchObject({ marker: null, active: null });
  });
});

describe("hak akses", () => {
  it("QA tidak menerima isi, penanda, atau angkanya lewat jalan mana pun", async () => {
    const id = await client({ businessName: "Usaha Tanpa Bocoran" });
    const first = await idOf(await schedule(id));
    await idOf(await complete(id, first, { next: { ...next, action: SECRET } }));
    expect((await request("qa", "GET", path(id))).status).toBe(403);
    for (const response of [
      await request("qa", "GET", `/clients/${id}`),
      await request("qa", "GET", `/crm/board?keep=${id}`),
      await request("qa", "GET", `/crm/board/columns/new?limit=5&keep=${id}`),
      await request("qa", "POST", "/clients/search", { q: "Tanpa Bocoran" }),
    ]) {
      const text = await response.text();
      expect(response.status).toBe(200);
      expect(text).toContain(id);
      expect(text).not.toMatch(/followUp|[dD]ueOn|Isi rahasia/);
      expect(text).not.toContain(next.dueOn);
    }
  });

  it("Manajemen melihat tanpa bisa mengubah; Marketing bisa", async () => {
    const id = await client();
    const first = await idOf(await schedule(id, {}, "marketing"));
    const seen = await read(id, "management");
    expect(seen.active?.id).toBe(first);
    expect(seen.form).toBeUndefined();
    expect((await untouched(id, () => schedule(id, {}, "management"))).status).toBe(403);
    expect((await untouched(id, () => complete(id, first, { next }, "management"))).status).toBe(
      403,
    );
  });

  it("konsultan, tanpa login, cakupan lain, dan izin yang tidak lengkap", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    const attempts = (role: Role | null) => [
      () => request(role, "GET", path(id)),
      () => schedule(id, {}, role),
      () => complete(id, first, { next }, role),
    ];
    for (const attempt of attempts("consultant"))
      expect((await untouched(id, attempt)).status).toBe(403);
    for (const attempt of attempts(null)) expect((await untouched(id, attempt)).status).toBe(401);
    const ALL = {
      "clients.read": "all",
      "clients.notes.read": "all",
      "clients.notes.manage": "all",
      "clients.crm.manage": "all",
    } as const;
    for (const name of Object.keys(ALL)) {
      const role = await customRole({ ...ALL, [name]: "assigned" });
      const [see, plan, finish] = attempts(role) as [
        () => Promise<Response>,
        ...(() => Promise<Response>)[],
      ];
      const reads = name === "clients.read" || name === "clients.notes.read";
      expect((await see()).status, name).toBe(reads ? 403 : 200);
      for (const attempt of [plan, finish])
        expect((await untouched(id, attempt as () => Promise<Response>)).status, name).toBe(403);
    }
  });

  it("pengirim lain daripada yang masuk ditolak", async () => {
    const id = await client();
    const response = await untouched(id, () =>
      request(
        "operations",
        "POST",
        path(id),
        { dueOn: day(3), picUserId: "marketing" },
        {
          "X-Expected-Actor": "marketing",
        },
      ),
    );
    expect((await errorOf(response)).code).toBe("ACTOR_MISMATCH");
  });
});

describe("papan dan daftar", () => {
  it("penanda yang sama di papan, satu kolom, kartu yang dipertahankan, dan daftar", async () => {
    const label = `Seragam ${crypto.randomUUID().slice(0, 8)}`;
    const ids = {
      never: await client({ businessName: `${label} a` }),
      overdue: await client({ businessName: `${label} b` }),
      today: await client({ businessName: `${label} c` }),
      scheduled: await client({ businessName: `${label} d` }),
      unscheduled: await client({ businessName: `${label} e` }),
    };
    await overdue(ids.overdue);
    await idOf(await schedule(ids.today, { dueOn: day(0) }));
    await idOf(await schedule(ids.scheduled));
    const done = await idOf(await schedule(ids.unscheduled));
    await idOf(await complete(ids.unscheduled, done, { noNextReason: "Cukup" }));
    const keep = Object.values(ids).join();

    const board = crmBoardResponseSchema.parse(
      await (await request("management", "GET", `/crm/board?keep=${keep}`)).json(),
    ).data;
    const column = crmColumnResponseSchema.parse(
      await (
        await request("management", "GET", `/crm/board/columns/new?limit=1&keep=${keep}`)
      ).json(),
    ).data;
    const page = clientPageSchema.parse(
      await (await request("management", "POST", "/clients/search", { q: label })).json(),
    );
    for (const [status, id] of Object.entries(ids)) {
      const onBoard = board.columns.flatMap(({ cards, kept }) => [...cards, ...kept]);
      const markers = [
        onBoard.filter((card) => card.id === id),
        [...column.cards, ...column.kept].filter((card) => card.id === id),
        page.data.filter((row) => row.id === id),
      ].map((found) => found.map(({ followUp }) => followUp?.status));
      expect(markers, status).toEqual([[status], [status], [status]]);
    }
  });

  it("angkanya hanya menghitung klien di papan", async () => {
    const figures = async () =>
      crmBoardResponseSchema.parse(await (await request("operations", "GET", "/crm/board")).json())
        .data.figures.followUps as { never: number; overdue: number };
    const before = await figures();
    const [never, late, lost, archived] = [
      await client(),
      await client(),
      await client(),
      await client(),
    ];
    for (const id of [late, lost, archived]) await overdue(id);
    expect(await figures()).toEqual({ never: before.never + 1, overdue: before.overdue + 3 });
    await move(lost, "stage-lead-in", "stage-lost", "Batal");
    await setArchived("operations", archived, "archive");
    await setArchived("operations", never, "archive");
    expect(await figures()).toEqual({ never: before.never, overdue: before.overdue + 1 });
    const search = clientPageSchema.parse(
      await (
        await request("operations", "POST", "/clients/search", { archive: "archived" })
      ).json(),
    );
    expect(search.data.find(({ id }) => id === archived)?.followUp).toBeNull();
  });
});

describe("yang dijaga database sendiri (migration 0010)", () => {
  const run = (sql: string, ...args: unknown[]) =>
    env.DB.prepare(sql)
      .bind(...args)
      .run();

  it("riwayat tidak bisa diubah, dihidupkan, atau dihapus", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    await expect(run("DELETE FROM client_followups WHERE id = ?", first)).rejects.toThrow(
      /followup_is_kept/,
    );
    await idOf(await complete(id, first, { noNextReason: "Cukup" }));
    for (const change of [
      "done_at = NULL, no_next_reason = NULL",
      "summary = 'lain'",
      "due_on = '2030-01-01'",
    ])
      await expect(
        run(`UPDATE client_followups SET ${change} WHERE id = ?`, first),
      ).rejects.toThrow(/followup_is_closed/);
    await setArchived("operations", id, "archive");
    const second = await client();
    await idOf(await schedule(second));
    await setArchived("operations", second, "archive");
    await expect(
      run("UPDATE client_followups SET stopped_at = NULL WHERE client_id = ?", second),
    ).rejects.toThrow(/followup_is_closed/);
  });

  it("alasan hanya untuk yang sudah dilakukan, dan tidak boleh kosong", async () => {
    const id = await client();
    const first = await idOf(await schedule(id));
    for (const change of [
      "no_next_reason = 'Belum dilakukan'",
      "done_at = 5, channel = 'phone', no_next_reason = '  '",
      "done_at = 5, channel = 'phone', stopped_at = 5",
      "done_at = 5",
    ])
      await expect(
        run(`UPDATE client_followups SET ${change} WHERE id = ?`, first),
        change,
      ).rejects.toThrow(/CHECK/);
  });

  it("klien yang berhenti tidak menerima follow up, dan yang aktif dibaca lewat index", async () => {
    const id = await client();
    await setArchived("operations", id, "archive");
    await expect(overdue(id)).rejects.toThrow(/followup_client_closed/);
    const plan = async (sql: string) =>
      JSON.stringify((await env.DB.prepare(`EXPLAIN QUERY PLAN ${sql}`).all()).results);
    const active = "done_at IS NULL AND stopped_at IS NULL";
    expect(
      await plan(`SELECT due_on FROM client_followups WHERE client_id = 'x' AND ${active}`),
    ).toMatch(/ux_followups_active/);
    expect(
      await plan(`SELECT COUNT(*) FROM client_followups WHERE ${active} AND due_on < '2027-01-01'`),
    ).toMatch(/ix_followups_due/);
  });
});
