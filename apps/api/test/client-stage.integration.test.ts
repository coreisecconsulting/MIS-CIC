import { env } from "cloudflare:workers";
import {
  auditLogPageSchema,
  type ClientStageKey,
  type ClientStages,
  clientStageKeySchema,
  clientStagesResponseSchema,
  clientVersionResponseSchema,
  EXPECTED_ACTOR_HEADER,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import { STAGES, stageId } from "../src/modules/clients/domain/stages";
import { D1ClientStages } from "../src/modules/clients/infrastructure/d1-client-stages";
import {
  auditOf,
  basic,
  changesNothing,
  created,
  customRole,
  errorOf,
  move as insertMove,
  prepareClients,
  type Role,
  read,
  request,
  requestRacing,
  rowOf,
  setArchived,
  stateOf,
} from "./client-api";

beforeEach(prepareClients);

const KEYS = STAGES.map(({ key }) => key);
/**
 * Ditulis tangan dari PHASE_4_PLAN 2A. Baris tahap asal, kolom tahap tujuan. m maju, l lompat,
 * b mundur, s selesai, x tidak lanjut, k buka kembali, titik ditolak.
 */
const PLAN = [
  ". m l l l l l . . . x",
  "b . m l l l l . . . x",
  "b b . m l l l . . . x",
  "b b b . m l l . . . x",
  "b b b b . m l . . . x",
  "b b b b b . m . . . x",
  "b b b b b b . m . . x",
  "b b b b b b b . m s x",
  "b b b b b b b b . s x",
  ". . . . . . . . k . .",
  "k k k . . . . . . . .",
].map((row) => row.split(" "));
const planned = (from: number, to: number) => PLAN[from]?.[to] ?? ".";
/** Marketing hanya di antara tahap 1–7 dan dari sana ke Tidak lanjut, tanpa membuka kembali. */
const forMarketing = (from: number, to: number) => from < 7 && (to < 7 || to === 10);

const REASON = "Alasan sangat rahasia";
/** Klien di tahap itu, dengan riwayat yang sah. Versinya tetap 1, karena ditulis lewat SQL. */
async function clientAt(key: ClientStageKey): Promise<string> {
  const { id } = await created("operations", basic());
  const path =
    key === "lost"
      ? ["lead_in", "lost"]
      : key === "completed"
        ? [...KEYS.slice(0, 8), key]
        : KEYS.slice(0, KEYS.indexOf(key) + 1);
  for (const [index, to] of path.entries())
    if (index > 0)
      await insertMove(
        id,
        stageId(path[index - 1] as ClientStageKey),
        stageId(to as ClientStageKey),
        to === "lost" ? REASON : null,
      );
  return id;
}
const move = (role: Role | null, id: string, to: string, changes: Record<string, unknown> = {}) =>
  request(role, "POST", `/clients/${id}/stage`, { version: 1, to, ...changes });
const stagesOf = async (role: Role, id: string): Promise<ClientStages> => {
  const response = await request(role, "GET", `/clients/${id}/stages`);
  expect(response.status).toBe(200);
  return clientStagesResponseSchema.parse(await response.json()).data;
};
/** Tahap di klien selalu sama dengan riwayat terakhirnya. */
async function expectConsistent(id: string) {
  const { row, history } = await stateOf(id);
  const last = history.at(-1);
  expect(row.crm_stage_id).toBe(last?.to_stage_id);
  expect(row.lost_reason).toBe(last?.to_stage_id === "stage-lost" ? last?.reason : null);
}

it("kunci tahap di kontrak sama dengan di domain", () => {
  expect(clientStageKeySchema.options).toEqual(KEYS);
});

describe("semua pasangan tahap lewat API", () => {
  it.each(KEYS.map((key, index) => [key, index] as const))(
    "dari %s: yang boleh berhasil, yang lain ditolak tanpa bekas",
    async (from, row) => {
      for (const role of ["operations", "marketing"] as const) {
        const still = await clientAt(from);
        const offered = (await stagesOf(role, still)).moves;
        const expected = KEYS.flatMap((key, column) => {
          const kind = planned(row, column);
          if (kind === "." || (role === "marketing" && !forMarketing(row, column))) return [];
          return [[key, !["m", "s"].includes(kind)]];
        });
        // Yang ditawarkan ke layar persis yang diterima.
        expect(offered.map(({ key, needsReason }) => [key, needsReason])).toEqual(expected);

        for (const [column, to] of KEYS.entries()) {
          const isAllowed = expected.some(([key]) => key === to);
          if (!isAllowed) {
            const response = await changesNothing(still, () =>
              move(role, still, to, { reason: REASON }),
            );
            expect([403, 422], `${role} ${from} ke ${to}`).toContain(response.status);
            if (planned(row, column) === ".") expect(response.status).toBe(422);
            continue;
          }
          const id = await clientAt(from);
          const needsReason = !["m", "s"].includes(planned(row, column));
          if (needsReason) {
            for (const reason of [undefined, "   "]) {
              const response = await changesNothing(id, () => move(role, id, to, { reason }));
              expect(response.status).toBe(422);
            }
          }
          const response = await move(role, id, to, needsReason ? { reason: REASON } : {});
          expect(response.status, `${role} ${from} ke ${to}`).toBe(200);
          expect((await rowOf(id)).crm_stage_id).toBe(stageId(to));
          await expectConsistent(id);
        }
      }
    },
  );
});

describe("memindahkan tahap", () => {
  it("menulis versi, riwayat, dan audit bersama-sama, tanpa menyentuh yang lain", async () => {
    const { id } = await created("operations", basic());
    const before = await stateOf(id);
    const response = await move("marketing", id, "assessment", { reason: `  ${REASON}  ` });
    expect(clientVersionResponseSchema.parse(await response.json()).data).toEqual({ version: 2 });
    const after = await stateOf(id);
    expect(after.row).toEqual({
      ...before.row,
      crm_stage_id: "stage-assessment",
      version: 2,
      updated_at: after.row.updated_at,
    });
    expect(after.history).toHaveLength(2);
    expect(after.history[0]).toEqual(before.history[0]);
    expect(after.history[1]).toMatchObject({
      from_stage_id: "stage-lead-in",
      to_stage_id: "stage-assessment",
      reason: REASON,
      changed_by: "marketing",
      changed_at: after.row.updated_at,
    });
    expect(after.audit).toEqual([
      {
        action: "client.stage-changed",
        actor: "marketing",
        metadata: JSON.stringify({ from: "lead_in", to: "assessment" }),
      },
    ]);
  });

  it("Akad harus diulang sesudah dibuka kembali dari Tidak lanjut", async () => {
    const id = await clientAt("engagement");
    let version = 1;
    const go = async (to: string, reason?: string) => {
      const response = await move("operations", id, to, { version, ...(reason && { reason }) });
      if (response.status === 200) version += 1;
      return response.status;
    };
    expect(await go("lost", REASON)).toBe(200);
    expect((await rowOf(id)).lost_reason).toBe(REASON);
    for (const to of ["engagement", "completed", "extended_engagement", "agreement"])
      expect(await go(to, REASON)).toBe(422);
    expect(await go("lead_in", REASON)).toBe(200);
    expect((await rowOf(id)).lost_reason).toBeNull();
    expect(await go("agreement", REASON)).toBe(200);
    expect(await go("engagement")).toBe(200);
    expect(await go("completed")).toBe(200);
    expect(await go("extended_engagement", REASON)).toBe(200);
    await expectConsistent(id);
    expect(await auditOf(id)).toHaveLength(6);
  });

  it("arsip bukan tahap akhir: klien terarsip tidak bisa dipindahkan, dan tahapnya tetap", async () => {
    const id = await clientAt("follow_up");
    await setArchived("operations", id, "archive");
    expect((await stagesOf("operations", id)).moves).toEqual([]);
    const response = await changesNothing(id, () =>
      move("operations", id, "lost", { version: 2, reason: REASON }),
    );
    expect(response.status).toBe(422);
    await setArchived("operations", id, "restore", 2);
    expect((await move("operations", id, "initial_consultation", { version: 3 })).status).toBe(200);
    // Tidak lanjut tetap ada di daftar aktif.
    expect((await move("operations", id, "lost", { version: 4, reason: REASON })).status).toBe(200);
    expect((await rowOf(id)).archived_at).toBeNull();
  });
});

describe("yang ditolak", () => {
  it.each(["management", "qa", "consultant"] as const)("%s memindahkan tahap", async (role) => {
    const { id } = await created("operations", basic());
    for (const body of [{ to: "qualification" }, { to: "completed" }, { to: "lost", version: 9 }])
      expect((await changesNothing(id, () => move(role, id, body.to, body))).status).toBe(403);
    expect((await move(role, "tidak-ada", "qualification")).status).toBe(403);
  });

  it("tanpa login, dari situs lain, akun berganti, dan klien yang tidak ada", async () => {
    const { id } = await created("operations", basic());
    const send = (headers: Record<string, string>) =>
      request(
        "operations",
        "POST",
        `/clients/${id}/stage`,
        { version: 1, to: "qualification" },
        headers,
      );
    const attempts = [
      [401, () => move(null, id, "qualification")],
      [401, () => request(null, "GET", `/clients/${id}/stages`)],
      [403, () => request("consultant", "GET", `/clients/${id}/stages`)],
      [403, () => send({ "Sec-Fetch-Site": "cross-site" })],
      [409, () => send({ [EXPECTED_ACTOR_HEADER]: "marketing" })],
      [404, () => move("operations", "tidak-ada", "qualification")],
      [404, () => request("operations", "GET", "/clients/tidak-ada/stages")],
    ] as const;
    for (const [status, attempt] of attempts)
      expect((await changesNothing(id, attempt)).status).toBe(status);
  });

  it.each([
    ["tahap asal", { from: "agreement" }, "from"],
    ["pelaku", { changedBy: "qa" }, "changedBy"],
    ["waktu", { changedAt: 1 }, "changedAt"],
    ["tahap yang tidak dikenal", { to: "stage-lost" }, "to"],
    ["alasan terlalu panjang", { reason: "x".repeat(501) }, "reason"],
    ["alasan berisi karakter kendali", { reason: "a\u0000b" }, "reason"],
    ["alasan hanya karakter tak terlihat", { to: "lost", reason: "\u200b\u200d\u2060" }, "reason"],
    ["alasan hanya penanda gabungan", { to: "lost", reason: "\ufe0f\u034f\u17b4" }, "reason"],
    ["alasan hanya huruf kosong", { to: "lost", reason: "\u3164\u3164" }, "reason"],
    ["alasan dengan pembalik arah tulisan", { to: "lost", reason: "\u202eAlasan" }, "reason"],
    ["versi berupa teks", { version: "1" }, "version"],
  ])("%s dari luar", async (_, change, field) => {
    const { id } = await created("operations", basic());
    const response = await changesNothing(id, () =>
      move("operations", id, "qualification", change),
    );
    expect(response.status).toBe(400);
    expect((await errorOf(response)).fields).toHaveProperty(field);
  });

  it.each([
    ["pindah bercakupan own", { "clients.read": "all", "clients.crm.manage": "own" }, 403],
    ["pindah tanpa melihat klien", { "clients.crm.manage": "all" }, 403],
    [
      "pendampingan saja, di tahap awal",
      { "clients.read": "all", "clients.engagement.manage": "all" },
      403,
    ],
  ] as [string, Record<string, "all" | "own">, number][])("%s", async (_, grants, status) => {
    const role = await customRole(grants);
    const { id } = await created("operations", basic());
    expect((await changesNothing(id, () => move(role, id, "qualification"))).status).toBe(status);
  });

  it("tanpa izin catatan, yang butuh alasan tidak ditawarkan dan ditolak", async () => {
    const role = await customRole({ "clients.read": "all", "clients.crm.manage": "all" });
    const { id } = await created("operations", basic());
    const { moves, history } = await stagesOf(role, id);
    expect(moves.map(({ key }) => key)).toEqual(["qualification"]);
    expect(history[0]).not.toHaveProperty("reason");
    expect(
      (await changesNothing(id, () => move(role, id, "lost", { reason: REASON }))).status,
    ).toBe(403);
    expect((await move(role, id, "qualification")).status).toBe(200);
  });
});

describe("bersamaan dan keutuhan", () => {
  it("versi usang ditolak, dan kiriman ulang tidak memindahkan dua kali", async () => {
    const { id } = await created("operations", basic());
    expect((await move("operations", id, "qualification")).status).toBe(200);
    const again = await changesNothing(id, () => move("operations", id, "qualification"));
    expect(again.status).toBe(409);
    expect((await errorOf(again)).code).toBe("STALE_VERSION");
  });

  it("dari beberapa perubahan bersamaan, tepat satu yang berhasil", async () => {
    const { id } = await created("operations", basic());
    const responses = await Promise.all([
      move("operations", id, "qualification"),
      move("marketing", id, "qualification"),
      move("super-admin", id, "lost", { reason: REASON }),
      setArchived("operations", id, "archive"),
      request("marketing", "PATCH", `/clients/${id}`, { version: 1, businessName: "Lain" }),
    ]);
    expect(responses.filter(({ status }) => status === 200)).toHaveLength(1);
    expect((await rowOf(id)).version).toBe(2);
    expect(await auditOf(id)).toHaveLength(1);
    await expectConsistent(id);
  });

  it.each([
    [
      "data diubah",
      "UPDATE clients SET owner_position = 'Menang', version = version + 1 WHERE id = ?",
    ],
    ["diarsipkan", "UPDATE clients SET archived_at = 1 WHERE id = ?"],
    [
      "tahap dipindahkan tanpa menaikkan versi",
      `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at)
       SELECT 'lawan-' || id, id, 'stage-lead-in', 'stage-assessment', NULL, 1 FROM clients WHERE id = ?`,
    ],
  ])(
    "%s orang lain tepat sebelum tersimpan: ditolak, perubahan orang lain tetap",
    async (_, rival) => {
      const { id } = await created("operations", basic());
      const statement = env.DB.prepare(rival).bind(id);
      const response = await requestRacing(
        statement,
        "POST",
        `/clients/${id}/stage`,
        { version: 1, to: "qualification" },
        { size: 4 },
      );
      expect(response.status).toBe(409);
      expect((await rowOf(id)).crm_stage_id).not.toBe("stage-qualification");
      expect(await auditOf(id)).toEqual([]);
      await expectConsistent(id);
    },
  );

  it.each([0, 1, 2, 3, 4])(
    "kegagalan di langkah %i tidak meninggalkan apa pun",
    async (position) => {
      const { id } = await created("operations", basic());
      const before = await stateOf(id);
      const broken = env.DB.prepare("INSERT INTO client_stage_history (id) VALUES (NULL)");
      const response = await requestRacing(
        broken,
        "POST",
        `/clients/${id}/stage`,
        { version: 1, to: "qualification" },
        { size: 4, position },
      );
      expect(response.status).toBe(500);
      expect(await stateOf(id)).toEqual(before);
    },
  );
});

describe("penjagaan lapis kedua", () => {
  it.each([
    ["Akad dilompati", "lead_in", "engagement", null, /melewati Akad/],
    ["dibuka kembali terlalu jauh", "lost", "assessment", REASON, /tahap awal/],
  ] as [string, ClientStageKey, ClientStageKey, string | null, RegExp][])(
    "%s ditolak database dengan pesan yang bisa dibaca, tanpa bekas",
    async (_, from, to, reason, message) => {
      const id = await clientAt(from);
      const before = await stateOf(id);
      const entry = {
        id: crypto.randomUUID(),
        clientId: id,
        from,
        to,
        reason,
        changedBy: "operations",
        changedAt: 1,
      };
      const actor = { userId: "operations", name: "Uji", permissions: new Map() };
      const attempt = new D1ClientStages(env.DB).move({ entry, version: 1 }, actor);
      await expect(attempt).rejects.toThrow(message);
      expect(await stateOf(id)).toEqual(before);
    },
  );
});

it("alasan dengan baris baru dan emoji tersimpan apa adanya", async () => {
  const { id } = await created("operations", basic());
  const reason = "Baris satu\nBaris dua 👨‍👩‍👧";
  expect((await move("operations", id, "lost", { reason })).status).toBe(200);
  expect((await rowOf(id)).lost_reason).toBe(reason);
});

describe("melihat riwayat", () => {
  it("urut menurut kejadiannya walau waktunya sama, dan paling banyak 100", async () => {
    const { id } = await created("operations", basic());
    for (let index = 0; index < 105; index += 1) {
      const isForward = index % 2 === 0;
      // Waktunya sengaja mundur: yang menentukan urutan adalah kejadiannya.
      await env.DB.prepare(
        `INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason, changed_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          `urut-${String(index).padStart(3, "0")}-${id}`,
          id,
          isForward ? "stage-lead-in" : "stage-qualification",
          isForward ? "stage-qualification" : "stage-lead-in",
          "Uji",
          1000 - index,
        )
        .run();
    }
    const { history } = await stagesOf("operations", id);
    expect(history.map((item) => item.id.slice(0, 8))).toEqual(
      Array.from({ length: 100 }, (_, index) => `urut-${String(104 - index).padStart(3, "0")}`),
    );
  });

  it("izin melihat bercakupan own tidak membuka riwayat", async () => {
    const role = await customRole({ "clients.read": "own", "clients.notes.read": "all" });
    const { id } = await created("operations", basic());
    const response = await request(role, "GET", `/clients/${id}/stages`);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("history");
  });

  it("terbaru lebih dulu, dengan alasan hanya bagi yang berhak", async () => {
    const { id } = await created("operations", basic());
    await move("marketing", id, "follow_up", { reason: REASON });
    for (const role of ["super-admin", "management", "operations", "marketing"] as const) {
      const { history, version } = await stagesOf(role, id);
      expect(version).toBe(2);
      expect(history).toMatchObject([
        {
          from: { key: "lead_in" },
          to: { key: "follow_up" },
          changedBy: "Nama marketing",
          reason: REASON,
        },
        { from: null, to: { key: "lead_in", label: "Lead masuk" }, reason: null },
      ]);
    }
    const response = await request("qa", "GET", `/clients/${id}/stages`);
    const text = await response.text();
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(text).not.toMatch(/reason":|rahasia/);
    expect(clientStagesResponseSchema.parse(JSON.parse(text)).data).toMatchObject({
      moves: [],
      version: 2,
    });
    expect((await stagesOf("management", id)).moves).toEqual([]);
  });

  it("alasan tidak ada di Riwayat Aktivitas, dan QA tetap melihat rinciannya tanpa alasan", async () => {
    const { id } = await created("operations", basic());
    await move("operations", id, "lost", { reason: REASON });
    const response = await request(
      "super-admin",
      "GET",
      "/admin/audit-logs?action=client.stage-changed&pageSize=10",
    );
    const text = await response.text();
    expect(auditLogPageSchema.parse(JSON.parse(text)).data[0]?.details).toEqual([
      { label: "Dari", value: "Lead masuk" },
      { label: "Ke", value: "Tidak lanjut" },
    ]);
    expect(text).not.toContain("rahasia");
    expect(JSON.stringify(await read("qa", id))).not.toContain("rahasia");
  });
});
