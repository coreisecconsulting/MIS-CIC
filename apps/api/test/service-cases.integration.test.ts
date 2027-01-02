import {
  pipelinesResponseSchema,
  type ServiceCaseDetail,
  serviceCaseMovedResponseSchema,
  serviceCaseOpenedResponseSchema,
  serviceCaseResponseSchema,
  serviceCasesResponseSchema,
} from "@cic/contracts";
import { beforeEach, describe, expect, it } from "vitest";
import {
  basic,
  created,
  customRole,
  errorOf,
  prepareClients,
  type Role,
  request,
} from "./client-api";
import { addClient as insertClient, sql } from "./client-fixtures";
import { addUser } from "./fixtures";

/** Klien, kasus, dan pipeline tidak bisa dihapus, jadi setiap test membuat miliknya sendiri. */
let sequence = 0;
const next = (prefix: string) => {
  sequence += 1;
  return `${prefix}-${sequence}`;
};
const ADMIN: Role = "super-admin";

type Stage = [name: string, kind: string];
const WITH_AGREEMENT: Stage[] = [
  ["baru", "open"],
  ["akad", "agreement"],
  ["jalan", "running"],
  ["selesai", "completed"],
  ["gagal", "lost"],
];
const SHORT: Stage[] = [
  ["baru", "open"],
  ["sesi", "open"],
  ["selesai", "completed"],
  ["gagal", "lost"],
];
async function addService(stages: Stage[]) {
  const id = next("layanan");
  await sql(
    "INSERT INTO programs (id, key, name, sort_order) VALUES (?, ?, ?, 90)",
    id,
    id.replace("-", "_"),
    `Contoh ${id}`,
  ).run();
  await sql(
    "INSERT INTO pipelines (id, kind, program_id, label) VALUES (?, 'service', ?, ?)",
    `p-${id}`,
    id,
    `Pipeline ${id}`,
  ).run();
  for (const [index, [name, kind]] of stages.entries())
    await sql(
      "INSERT INTO pipeline_stages (id, pipeline_id, label, kind, sort_order) VALUES (?, ?, ?, ?, ?)",
      `${id}-${name}`,
      `p-${id}`,
      `Tahap ${name}`,
      kind,
      index,
    ).run();
  return id;
}
async function addMember() {
  const id = next("anggota");
  await addUser({ id, realm: "member", roles: ["role-member"] });
  await sql(
    "INSERT INTO members (id, user_id, created_at, updated_at) VALUES (?, ?, 5, 5)",
    id,
    id,
  ).run();
  return id;
}
/** Klien sah di Lead masuk. Kodenya jauh dari nomor urut yang dipakai aplikasi. */
async function addClient(columns: Record<string, unknown> = {}) {
  sequence += 1;
  const id = await insertClient({
    code: `CIC-C-${90_000 + sequence}`,
    created_by: ADMIN,
    ...columns,
  });
  await sql(
    `INSERT INTO client_stage_history (id, client_id, to_stage_id, changed_by, changed_at)
     VALUES (?, ?, 'stage-lead-in', ?, 1)`,
    `awal-${id}`,
    id,
    ADMIN,
  ).run();
  return id;
}
const clientOf = (member: string) => addClient({ member_id: member });

const open = async (clientId: string, programId: string, role: Role = ADMIN) => {
  const response = await request(role, "POST", "/service-cases", { clientId, programId });
  expect(response.status, await response.clone().text()).toBe(201);
  return serviceCaseOpenedResponseSchema.parse(await response.json()).data.id;
};
const read = async (id: string, role: Role = ADMIN): Promise<ServiceCaseDetail> => {
  const response = await request(role, "GET", `/service-cases/${id}`);
  expect(response.status, await response.clone().text()).toBe(200);
  return serviceCaseResponseSchema.parse(await response.json()).data;
};
const send = (
  id: string,
  toStageId: string,
  version: number,
  reason?: string,
  role: Role = ADMIN,
) =>
  request(role, "POST", `/service-cases/${id}/stage`, {
    toStageId,
    version,
    ...(reason ? { reason } : {}),
  });
const move = async (id: string, toStageId: string, reason?: string) => {
  const { version } = await read(id);
  const response = await send(id, toStageId, version, reason);
  expect(response.status, await response.clone().text()).toBe(200);
  expect(serviceCaseMovedResponseSchema.parse(await response.json()).data.version).toBe(
    version + 1,
  );
};
const casesOf = async (query: string, role: Role = ADMIN) => {
  const response = await request(role, "GET", `/service-cases?${query}`);
  expect(response.status, await response.clone().text()).toBe(200);
  return serviceCasesResponseSchema.parse(await response.json()).data;
};
const stagesOf = async (query: string, role?: Role) =>
  (await casesOf(query, role)).map(({ stage }) => stage.id).sort();

beforeEach(prepareClients);

describe("satu member, beberapa layanan", () => {
  it("setiap layanan berjalan di pipeline-nya sendiri tanpa memengaruhi yang lain", async () => {
    const member = await addMember();
    const client = await clientOf(member);
    const [long, short] = [await addService(WITH_AGREEMENT), await addService(SHORT)];
    const [first, second] = [await open(client, long), await open(client, short)];

    await move(first, `${long}-akad`);
    await move(first, `${long}-jalan`);
    await move(second, `${short}-sesi`);
    await move(second, `${short}-selesai`);

    expect((await read(first)).closedAt).toBeNull();
    expect((await read(second)).closedAt).not.toBeNull();
    // Member-nya melihat semuanya lewat satu alamat: Follow-up, Umum, dan dua layanan.
    expect(await stagesOf(`memberId=${member}`)).toEqual(
      ["follow-up-converted", "general-stage-lead-in", `${long}-jalan`, `${short}-selesai`].sort(),
    );
    // Akad di layanan tidak memindahkan tahap klien, yang dipakai delegasi dan portal.
    expect(
      await sql("SELECT crm_stage_id FROM clients WHERE id = ?", client).first("crm_stage_id"),
    ).toBe("stage-lead-in");
  });

  it("satu kasus aktif per layanan; sesudah ditutup boleh dibuka yang baru", async () => {
    const [client, service] = [await addClient(), await addService(SHORT)];
    const attempts = await Promise.all(
      [1, 2].map(() =>
        request(ADMIN, "POST", "/service-cases", { clientId: client, programId: service }),
      ),
    );
    const statuses = attempts.map(({ status }) => status).sort();
    expect(statuses[0]).toBe(201);
    expect([409, 422]).toContain(statuses[1]);
    const [active] = (await casesOf(`clientId=${client}`)).filter(
      ({ pipeline }) => pipeline.kind === "service",
    );
    await move(String(active?.id), `${service}-gagal`, "Belum siap");
    const second = await open(client, service);
    // Yang lama tidak bisa hidup lagi selagi yang baru aktif.
    const response = await send(String(active?.id), `${service}-baru`, 2, "Jadi lanjut");
    expect(response.status).toBe(409);
    expect((await read(second)).stage.id).toBe(`${service}-baru`);
  });
});

describe("perpindahan", () => {
  it("menyimpan riwayat, pelaku, alasan, dan auditnya bersama", async () => {
    const service = await addService(WITH_AGREEMENT);
    const id = await open(await addClient(), service);
    await move(id, `${service}-gagal`, "RAHASIA-ALASAN");
    const found = await read(id);
    expect(found).toMatchObject({ stage: { kind: "lost" }, version: 2 });
    expect(found.history).toMatchObject([
      {
        from: "Tahap baru",
        to: "Tahap gagal",
        changedBy: `Nama ${ADMIN}`,
        reason: "RAHASIA-ALASAN",
      },
      { from: null, to: "Tahap baru", reason: null },
    ]);
    const { results } = await sql(
      "SELECT action, metadata_json FROM audit_logs WHERE entity_id = ? ORDER BY id",
      id,
    ).all();
    expect(results.map(({ action }) => action)).toEqual([
      "service-case.opened",
      "service-case.stage-changed",
    ]);
    expect(JSON.stringify(results)).not.toContain("RAHASIA");
  });

  it("dua perpindahan bersamaan: satu tersimpan, satu basi", async () => {
    const service = await addService(SHORT);
    const id = await open(await addClient(), service);
    const results = await Promise.all([1, 2].map(() => send(id, `${service}-sesi`, 1)));
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await read(id)).history).toHaveLength(2);
  });

  it("akad wajib sebelum berjalan, dan diulang sesudah gagal", async () => {
    const service = await addService(WITH_AGREEMENT);
    const id = await open(await addClient(), service);
    await move(id, `${service}-akad`);
    await move(id, `${service}-gagal`, "Batal");
    await move(id, `${service}-baru`, "Kembali");
    expect((await read(id)).moves.map(({ id: to }) => to)).not.toContain(`${service}-jalan`);
    await expect(
      sql(
        `INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, changed_at)
         VALUES ('langsung', ?, ?, ?, 1)`,
        id,
        `${service}-baru`,
        `${service}-jalan`,
      ).run(),
    ).rejects.toThrow(/agreement_required/);
  });

  it("pipeline Umum, tahap pipeline lain, dan klien terarsip ditolak", async () => {
    const [mine, other] = [await addService(SHORT), await addService(SHORT)];
    const client = (await created(ADMIN, basic())).id;
    const id = await open(client, mine);
    expect((await send(`general-${client}`, "general-stage-qualification", 1)).status).toBe(422);
    expect((await send(id, `${other}-sesi`, 1)).status).toBe(422);
    await sql("UPDATE clients SET archived_at = 9 WHERE id = ?", client).run();
    expect((await send(id, `${mine}-sesi`, 1)).status).toBe(422);
    expect((await read(id)).moves).toEqual([]);
    const again = await request(ADMIN, "POST", "/service-cases", {
      clientId: client,
      programId: other,
    });
    expect(again.status).toBe(422);
  });

  it("layanan tanpa pipeline, atau yang dinonaktifkan, tidak bisa dibuka", async () => {
    const [client, service] = [await addClient(), await addService(SHORT)];
    const attempt = (programId: string) =>
      request(ADMIN, "POST", "/service-cases", { clientId: client, programId });
    expect((await errorOf(await attempt("program-ibc"))).fields).toHaveProperty("programId");
    await sql("UPDATE programs SET is_active = 0 WHERE id = ?", service).run();
    expect((await attempt(service)).status).toBe(400);
    const missing = await request(ADMIN, "POST", "/service-cases", {
      clientId: "tidak-ada",
      programId: service,
    });
    expect(missing.status).toBe(404);
  });
});

describe("salinan tahap klien", () => {
  it("mengikuti klien yang dibuat dan dipindahkan lewat layar yang sudah ada", async () => {
    const { id } = await created(ADMIN, basic());
    const moved = await request(ADMIN, "POST", `/clients/${id}/stage`, {
      version: 1,
      to: "lost",
      reason: "Tidak jadi",
    });
    expect(moved.status, await moved.clone().text()).toBe(200);
    const mirror = await read(`general-${id}`);
    expect(mirror).toMatchObject({ clientId: id, stage: { id: "general-stage-lost" }, moves: [] });
    expect(mirror.closedAt).not.toBeNull();
    const pair = async (query: string) => (await sql(query, id).all()).results;
    expect(
      await pair(`SELECT h.id, substr(h.to_stage_id, 9) AS stage, h.reason FROM service_case_history h
        WHERE h.case_id = 'general-' || ? ORDER BY h.rowid`),
    ).toEqual(
      await pair(
        "SELECT id, to_stage_id AS stage, reason FROM client_stage_history WHERE client_id = ? ORDER BY rowid",
      ),
    );
  });

  it("nama tahapnya ikut berubah", async () => {
    await sql("UPDATE crm_stages SET label = 'Nama Baru' WHERE id = 'stage-assessment'").run();
    const label = "SELECT label FROM pipeline_stages WHERE id = 'general-stage-assessment'";
    expect(await sql(label).first("label")).toBe("Nama Baru");
    await sql(
      "UPDATE crm_stages SET label = 'IBC / Pre-Assessment' WHERE id = 'stage-assessment'",
    ).run();
    expect(await sql(label).first("label")).toBe("IBC / Pre-Assessment");
  });
});

describe("Follow-up member baru", () => {
  it("dibuat saat member masuk, bisa dipindah, dan selesai saat ia menjadi klien", async () => {
    const member = await addMember();
    const id = `follow-up-${member}`;
    await move(id, "follow-up-contacting");
    expect((await send(id, "follow-up-converted", 2)).status).toBe(422);
    await clientOf(member);
    expect(await read(id)).toMatchObject({ stage: { id: "follow-up-converted" }, moves: [] });
  });

  it("juga selesai saat klien yang sudah ada ditautkan ke member itu", async () => {
    const [member, client] = [await addMember(), await addClient()];
    await sql("UPDATE clients SET member_id = ? WHERE id = ?", member, client).run();
    expect((await read(`follow-up-${member}`)).closedAt).not.toBeNull();
  });
});

describe("hak akses", () => {
  it("konsultan dan tamu tidak bisa membaca apa pun", async () => {
    const client = await addClient();
    for (const path of ["/pipelines", `?clientId=${client}`, `/general-${client}`]) {
      expect((await request("consultant", "GET", `/service-cases${path}`)).status).toBe(403);
      expect((await request(null, "GET", `/service-cases${path}`)).status).toBe(401);
    }
  });

  it("izin klien tidak membuka kasus member, dan sebaliknya", async () => {
    const member = await addMember();
    const client = await clientOf(member);
    const [clients, members] = [
      await customRole({ "clients.read": "all", "clients.crm.manage": "all" }),
      await customRole({ "members.read": "all", "clients.crm.manage": "all" }),
    ];
    const followUp = `follow-up-${member}`;
    expect((await request(clients, "GET", `/service-cases/${followUp}`)).status).toBe(404);
    expect((await request(clients, "GET", `/service-cases?memberId=${member}`)).status).toBe(403);
    expect((await request(members, "GET", `/service-cases/general-${client}`)).status).toBe(404);
    expect((await request(members, "GET", `/service-cases?clientId=${client}`)).status).toBe(403);
    expect(await stagesOf(`memberId=${member}`, members)).toEqual(["follow-up-converted"]);
    const kinds = async (role: Role) =>
      pipelinesResponseSchema
        .parse(await (await request(role, "GET", "/service-cases/pipelines")).json())
        .data.map(({ kind }) => kind);
    expect(await kinds(members)).toEqual(["follow_up"]);
    expect(await kinds(clients)).not.toContain("follow_up");
  });

  it("yang hanya boleh melihat tidak bisa membuka atau memindahkan, dan tidak melihat alasan", async () => {
    const service = await addService(SHORT);
    const client = await addClient();
    const id = await open(client, service);
    await move(id, `${service}-gagal`, "RAHASIA");
    const reader = await customRole({ "clients.read": "all" });
    const body = { clientId: client, programId: service };
    expect((await request(reader, "POST", "/service-cases", body)).status).toBe(403);
    expect((await send(id, `${service}-baru`, 2, "x", reader)).status).toBe(403);
    expect(JSON.stringify(await read(id, reader))).not.toContain("RAHASIA");
    // QA melihat klien, tetapi tidak pernah memindahkan.
    expect((await send(id, `${service}-baru`, 2, "x", "qa")).status).toBe(403);
  });

  it("isi yang salah ditolak", async () => {
    for (const query of ["", "clientId=a&memberId=b"])
      expect((await request(ADMIN, "GET", `/service-cases?${query}`)).status).toBe(400);
    const extra = { clientId: "a", programId: "b", stageId: "c" };
    expect((await request(ADMIN, "POST", "/service-cases", extra)).status).toBe(400);
  });
});

describe("penjaga database", () => {
  it("kasus klien dan riwayatnya tidak bisa diubah, ditimpa, atau dihapus di luar jalurnya", async () => {
    const service = await addService(SHORT);
    const client = await addClient();
    const id = await open(client, service);
    for (const [query, ...values] of [
      ["UPDATE service_cases SET stage_id = ? WHERE id = ?", `${service}-sesi`, id],
      ["UPDATE service_cases SET closed_at = 1 WHERE id = ?", id],
      ["UPDATE service_cases SET client_id = ? WHERE id = ?", await addClient(), id],
      ["DELETE FROM service_cases WHERE id = ?", id],
      ["DELETE FROM service_case_history WHERE case_id = ?", id],
      ["UPDATE service_case_history SET changed_at = 1 WHERE case_id = ?", id],
      ["DELETE FROM pipelines WHERE program_id = ?", service],
      ["UPDATE pipeline_stages SET kind = 'lost' WHERE id = ?", `${service}-baru`],
      ["UPDATE pipeline_stages SET label = 'Lain' WHERE id = 'general-stage-lost'"],
      [
        `INSERT INTO service_case_history (id, case_id, from_stage_id, to_stage_id, changed_at)
         VALUES ('palsu', 'general-' || ?, 'general-stage-lead-in', 'general-stage-follow-up', 1)`,
        client,
      ],
      [
        `INSERT OR REPLACE INTO service_cases (id, pipeline_id, stage_id, client_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 1)`,
        "pengganti",
        `p-${service}`,
        `${service}-baru`,
        client,
      ],
    ] as [string, ...string[]][])
      await expect(sql(query, ...values).run(), query).rejects.toThrow(/ABORT|SQLITE_CONSTRAINT/);
  });

  it("pengajuan hanya bisa menunjuk kasus milik kliennya", async () => {
    const member = await addMember();
    const client = await clientOf(member);
    const other = await addClient();
    const add = (caseId: string) =>
      sql(
        `INSERT INTO consultation_requests (id, member_id, client_id, program_id, form_version,
           idempotency_key, case_id, created_at, updated_at)
         VALUES (?, ?, ?, 'program-ibc', 'v1', ?, ?, 1, 1)`,
        next("ajuan"),
        member,
        client,
        next("kunci"),
        caseId,
      ).run();
    await expect(add(`general-${other}`)).rejects.toThrow(/request_case_mismatch/);
    await add(`general-${client}`);
  });
});
