import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, expect, it } from "vitest";

// Database seperti production sekarang (0010) dinaikkan ke yang terakhir di D1, bukan dipasang dari nol.
const db = env.UPGRADE_DB;
const production = env.TEST_MIGRATIONS.slice(0, 10);
const rowsOf = async (sql: string) =>
  (await db.prepare(sql).all<Record<string, unknown>>()).results;
const numberOf = async (sql: string) => Number(Object.values((await rowsOf(sql))[0] ?? {})[0]);

const OBJECTS = `SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'
  AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations' ORDER BY type, name`;

async function empty() {
  // Trigger lebih dulu, karena sebagian melarang penghapusan.
  for (const type of ["trigger", "table"]) {
    const found = (await rowsOf(OBJECTS)).filter((item) => item.type === type);
    if (found.length > 0)
      await db.batch([
        db.prepare("PRAGMA defer_foreign_keys = ON"),
        ...found.map(({ name }) => db.prepare(`DROP ${type} "${name}"`)),
      ]);
  }
  await db.exec("DROP TABLE IF EXISTS d1_migrations");
}

beforeEach(async () => {
  await empty();
  await applyD1Migrations(db, production);
  const user = (id: string, sub: string | null, status: string) =>
    db
      .prepare(
        `INSERT INTO users (id, realm, email, email_normalized, google_sub, full_name, status,
           created_at, updated_at) VALUES (?, 'internal', ?, ?, ?, 'Contoh', ?, 1, 1)`,
      )
      .bind(id, `${id}@contoh.test`, `${id}@contoh.test`, sub, status);
  const role = (id: string, roleId: string) =>
    db
      .prepare("INSERT INTO user_roles (user_id, role_id, granted_at) VALUES (?, ?, 1)")
      .bind(id, roleId);
  await db.batch([
    user("admin", "g-admin", "active"),
    user("qa", "g-qa", "disabled"),
    user("konsultan", null, "active"),
    role("admin", "role-super-admin"),
    role("qa", "role-qa"),
    role("konsultan", "role-consultant"),
    role("konsultan", "role-qa"),
    db.prepare(`INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at, revoked_at)
      VALUES ('hidup', 'admin', 1, 2, 9, NULL), ('dicabut', 'qa', 1, 2, 9, 3)`),
    db.prepare(`INSERT INTO master_options (id, set_key, code, label, created_at, updated_at)
      VALUES ('asal', 'class_origin', 'asal', 'Asal', 1, 1), ('angkatan', 'batch', 'angkatan', 'Angkatan', 1, 1)`),
    db.prepare(`INSERT INTO consultants (id, code, user_id, nickname, gender, city_code,
        class_origin_option_id, cohort_option_id, joined_on, is_available,
        availability_confirmed_at, created_at, updated_at)
      VALUES ('profil', 'CIC-K-9001', 'konsultan', 'Contoh', 'male', '3201', 'asal', 'angkatan',
        '2026-01-01', 1, 1, 1, 1)`),
    db.prepare(`INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164,
        created_by, created_at, updated_at)
      VALUES ('klien', 'CIC-C-9001', 'Usaha Contoh', 'Pemilik Contoh', '+628111111111', 'admin', 1, 1)`),
  ]);
});

it("0011 sampai yang terakhir mempertahankan semua baris, sesi, tautan Google, dan Super Admin", async () => {
  const columns: Record<string, string> = {};
  for (const { type, name } of await rowsOf(OBJECTS)) {
    if (type !== "table") continue;
    const list = await rowsOf(`SELECT name FROM pragma_table_info('${name}')`);
    columns[String(name)] = list.map((column) => `"${column.name}"`).join(", ");
  }
  const read = async () => {
    const found: Record<string, string[]> = {};
    for (const [table, list] of Object.entries(columns))
      found[table] = (await rowsOf(`SELECT ${list} FROM "${table}"`)).map((row) =>
        JSON.stringify(row),
      );
    return found;
  };
  const before = await read();
  expect(before.sessions).toHaveLength(2);
  expect(before.clients).toHaveLength(1);

  await applyD1Migrations(db, env.TEST_MIGRATIONS);

  const { roles, role_permissions: grants, ...rest } = await read();
  const { roles: oldRoles, role_permissions: oldGrants, ...oldRest } = before;
  expect(rest).toEqual(oldRest);
  expect(roles).toEqual(expect.arrayContaining(oldRoles ?? []));
  expect(roles).toHaveLength((oldRoles ?? []).length + 1);
  expect(grants).toEqual(expect.arrayContaining(oldGrants ?? []));
  expect(await rowsOf("PRAGMA foreign_key_check")).toEqual([]);
  expect(await numberOf("SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger'")).toBe(82);
  expect(await numberOf("SELECT is_open FROM member_registration WHERE id = 1")).toBe(0);
  expect(await numberOf("SELECT COUNT(*) FROM roles WHERE realm <> 'internal'")).toBe(1);
});

it("0018 mempertahankan tiga layanan dan semua pengajuan, lalu hanya menambah delapan", async () => {
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 17));
  await db.batch([
    db.prepare(`INSERT INTO users (id, realm, email, email_normalized, full_name, status, created_at,
      updated_at) VALUES ('anggota', 'member', 'a@contoh.test', 'a@contoh.test', 'Contoh', 'active', 1, 1)`),
    db.prepare(
      "INSERT INTO members (id, user_id, created_at, updated_at) VALUES ('member', 'anggota', 1, 1)",
    ),
    db.prepare("UPDATE clients SET member_id = 'member' WHERE id = 'klien'"),
    db.prepare(`INSERT INTO consultation_requests (id, member_id, client_id, program_id, form_version,
      idempotency_key, created_at, updated_at)
      SELECT 'ajuan-' || key, 'member', 'klien', id, 'v1', key, 1, 1 FROM programs`),
  ]);
  const OLD = `SELECT id, key, name, is_requestable, is_active, sort_order FROM programs
    WHERE sort_order <= 3 ORDER BY sort_order`;
  const REQUESTS = "SELECT * FROM consultation_requests ORDER BY id";
  const before = [await rowsOf(OLD), await rowsOf(REQUESTS)];
  expect(before.map((rows) => rows.length)).toEqual([3, 3]);

  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 18));

  expect([await rowsOf(OLD), await rowsOf(REQUESTS)]).toEqual(before);
  expect(
    await rowsOf(`SELECT is_public, is_requestable, COUNT(*) AS n FROM programs
      GROUP BY is_public, is_requestable ORDER BY is_public`),
  ).toEqual([
    { is_public: 0, is_requestable: 1, n: 3 },
    { is_public: 1, is_requestable: 0, n: 8 },
  ]);
  expect(await rowsOf("PRAGMA foreign_key_check")).toEqual([]);
});

it("0019 menyalin tahap dan riwayat setiap klien, memberi kasus Follow-up, dan tidak mengubah data lama", async () => {
  await applyD1Migrations(db, env.TEST_MIGRATIONS.slice(0, 18));
  const run = (sql: string) => db.prepare(sql).run();
  for (const [id, member] of [
    ["a", "member-a"],
    ["b", "member-b"],
  ]) {
    await run(`INSERT INTO users (id, realm, email, email_normalized, full_name, status, created_at,
      updated_at) VALUES ('${id}', 'member', '${id}@contoh.test', '${id}@contoh.test', 'Contoh', 'active', 1, 1)`);
    await run(
      `INSERT INTO members (id, user_id, created_at, updated_at) VALUES ('${member}', '${id}', 3, 3)`,
    );
  }
  for (const [id, member] of [
    ["gagal", "'member-a'"],
    ["jalan", "NULL"],
  ])
    await run(`INSERT INTO clients (id, code, business_name, owner_name, owner_phone_e164, member_id,
      created_by, created_at, updated_at) VALUES ('${id}', 'CIC-C-${id === "gagal" ? 9002 : 9003}',
      'Usaha', 'Pemilik', '+628111111111', ${member}, 'admin', 2, 2)`);
  const moves = [
    ["gagal", null, "lead-in"],
    ["gagal", "lead-in", "lost"],
    ["jalan", null, "lead-in"],
    ["jalan", "lead-in", "agreement"],
    ["jalan", "agreement", "engagement"],
  ] as const;
  for (const [index, [client, from, to]] of moves.entries())
    await run(`INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason,
      changed_by, changed_at) VALUES ('r${index}', '${client}', ${from ? `'stage-${from}'` : "NULL"},
      'stage-${to}', 'alasan', 'admin', ${10 + index})`);
  const OLD = ["clients", "members", "client_stage_history", "crm_stages", "programs", "users"];
  const old = () =>
    Promise.all(OLD.map((table) => rowsOf(`SELECT * FROM ${table} ORDER BY rowid`)));
  const before = await old();

  await applyD1Migrations(db, env.TEST_MIGRATIONS);

  expect(await old()).toEqual(before);
  expect(
    await rowsOf(
      "SELECT id, stage_id, client_id, member_id, closed_at FROM service_cases ORDER BY id",
    ),
  ).toEqual([
    {
      id: "follow-up-member-b",
      stage_id: "follow-up-new",
      client_id: null,
      member_id: "member-b",
      closed_at: null,
    },
    {
      id: "general-gagal",
      stage_id: "general-stage-lost",
      client_id: "gagal",
      member_id: null,
      closed_at: 11,
    },
    {
      id: "general-jalan",
      stage_id: "general-stage-engagement",
      client_id: "jalan",
      member_id: null,
      closed_at: null,
    },
    {
      id: "general-klien",
      stage_id: "general-stage-lead-in",
      client_id: "klien",
      member_id: null,
      closed_at: null,
    },
  ]);
  expect(
    await rowsOf(`SELECT id, substr(case_id, 9) AS client_id, substr(from_stage_id, 9) AS from_stage_id,
      substr(to_stage_id, 9) AS to_stage_id, reason, changed_by, changed_at FROM service_case_history
      WHERE case_id LIKE 'general-%' ORDER BY rowid`),
  ).toEqual(before[2]);
  expect(await rowsOf("PRAGMA foreign_key_check")).toEqual([]);

  // Yang ditulis sesudahnya, juga oleh Worker lama, tetap tersalin dari keadaan hasil pengisian.
  await run(`INSERT INTO client_stage_history (id, client_id, from_stage_id, to_stage_id, reason,
    changed_by, changed_at) VALUES ('r9', 'gagal', 'stage-lost', 'stage-follow-up', 'x', 'admin', 20)`);
  await run(`INSERT INTO client_stage_history (id, client_id, to_stage_id, changed_by, changed_at)
    VALUES ('r10', 'klien', 'stage-lead-in', 'admin', 21)`);
  expect(
    await rowsOf("SELECT stage_id, closed_at FROM service_cases WHERE id = 'general-gagal'"),
  ).toEqual([{ stage_id: "general-stage-follow-up", closed_at: null }]);
});

it("skema hasil kenaikan sama persis dengan pemasangan dari nol", async () => {
  await applyD1Migrations(db, env.TEST_MIGRATIONS);
  const fresh = await env.DB.prepare(OBJECTS).all();
  expect(await rowsOf(OBJECTS)).toEqual(fresh.results);
});

it("migration yang bertabrakan dengan isi lama batal utuh, tanpa memasang yang berikutnya", async () => {
  await db.exec(
    "INSERT INTO roles (id, key, name, is_central, is_system, created_at) VALUES ('lain', 'member', 'Lain', 0, 0, 1)",
  );
  const objects = await rowsOf(OBJECTS);
  await expect(applyD1Migrations(db, env.TEST_MIGRATIONS)).rejects.toThrow();
  expect(await rowsOf(OBJECTS)).toEqual(objects);
  expect(await numberOf("SELECT COUNT(*) FROM d1_migrations")).toBe(10);
});
