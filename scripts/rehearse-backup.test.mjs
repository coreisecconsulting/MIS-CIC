// Data di sini seluruhnya buatan.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import {
  applyMigrations,
  loadBackup,
  MIGRATIONS,
  openDatabase,
  rehearse,
} from "./rehearse-backup.mjs";

const temporary = mkdtempSync(path.join(tmpdir(), "cic-latihan-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const user = (id, role, status = "active") => `
  INSERT INTO users (id, realm, email, email_normalized, google_sub, full_name, status, created_at, updated_at)
    VALUES ('${id}', 'internal', '${id}@contoh.test', '${id}@contoh.test', 'g-${id}', 'Nama Rahasia ${id}', '${status}', 1, 1);
  INSERT INTO user_roles (user_id, role_id, granted_at) VALUES ('${id}', '${role}', 1);
  INSERT INTO sessions (id_hash, user_id, created_at, last_seen_at, expires_at)
    VALUES ('hash-${id}', '${id}', 1, 1, 9);`;

/** Database seperti production, pada migration ke-`amount`. */
function database(amount = 10) {
  const db = openDatabase();
  applyMigrations(db, MIGRATIONS.slice(0, amount));
  db.exec(`CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);`);
  for (const { name } of MIGRATIONS.slice(0, amount))
    db.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(name);
  db.exec(user("admin", "role-super-admin") + user("qa", "role-qa", "disabled"));
  return db;
}
/** Bentuknya seperti `wrangler d1 export`: tabel dan isinya, lalu index dan trigger. */
function dump(db) {
  const objects = db
    .prepare(
      "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
    )
    .all();
  const literal = (value) =>
    value === null
      ? "NULL"
      : typeof value === "string"
        ? `'${value.replaceAll("'", "''")}'`
        : value;
  const lines = ["PRAGMA defer_foreign_keys=TRUE;"];
  for (const { type, name, sql } of objects.filter((item) => item.type === "table")) {
    lines.push(`${sql};`);
    for (const row of db.prepare(`SELECT * FROM "${name}"`).all())
      lines.push(`INSERT INTO "${name}" VALUES(${Object.values(row).map(literal).join(",")});`);
    assert.equal(type, "table");
  }
  for (const { sql } of objects.filter((item) => item.type !== "table")) lines.push(`${sql};`);
  return lines.join("\n");
}
const problemsAfter = (change, amount) => {
  const db = database(amount);
  db.exec(change);
  return rehearse(db).problems.join("\n");
};

for (const amount of [9, 10])
  test(`backup pada migration ${amount} dimuat dan dinaikkan tanpa mengubah data lama`, () => {
    const result = rehearse(loadBackup(dump(database(amount))));
    assert.deepEqual(result.problems, []);
    assert.deepEqual(
      [result.applied, result.total, result.triggers, result.superAdmins],
      [amount, 15, 54, 1],
    );
    const table = (name) => result.tables.find(({ tabel }) => tabel === name);
    assert.deepEqual(table("users"), { tabel: "users", sebelum: 2, sesudah: 2, hilang: 0 });
    assert.deepEqual(table("sessions"), { tabel: "sessions", sebelum: 2, sesudah: 2, hilang: 0 });
    assert.deepEqual([table("roles").sebelum, table("roles").sesudah], [6, 7]);
  });

const mismatches = {
  "trigger hilang": ["DROP TRIGGER client_followups_kept", /definisi skema berbeda/],
  "tabel yang tidak dikenal": ["CREATE TABLE lain (id TEXT)", /definisi skema berbeda/],
  "izin peran diubah langsung": [
    "DELETE FROM role_permissions WHERE role_id = 'role-qa'",
    /izin peran berbeda/,
  ],
  "tidak ada Super Admin aktif": [
    "UPDATE users SET status = 'disabled' WHERE id = 'admin'",
    /tidak ada Super Admin aktif/,
  ],
  "akun Member sudah ada": [
    `INSERT INTO users (id, realm, email, email_normalized, full_name, status, created_at, updated_at)
     VALUES ('m', 'member', 'm@contoh.test', 'm@contoh.test', 'M', 'active', 1, 1)`,
    /sudah ada akun Member/,
  ],
  "foreign key rusak": [
    "PRAGMA foreign_keys = OFF; DELETE FROM users WHERE id = 'qa'; PRAGMA foreign_keys = ON",
    /foreign key rusak/,
  ],
};

test("import menolak operasi file SQLite dan penggantian penyimpanan temporer", () => {
  const output = path.join(temporary, "fixture-output.sqlite").replaceAll("'", "''");
  for (const sql of [
    `ATTACH DATABASE '${output}' AS fixture;`,
    `VACUUM INTO '${output}';`,
    "PRAGMA temp_store = FILE;",
  ]) {
    assert.throws(() => loadBackup(sql), /Backup tidak bisa dimuat/);
    assert.equal(existsSync(output), false);
  }
});
for (const [name, [change, problem]] of Object.entries(mismatches))
  test(`tidak lulus: ${name}`, () => assert.match(problemsAfter(change), problem));

test("tidak lulus: migration yang mengubah, menghapus, atau menambah data lama", () => {
  const extra = (sql) =>
    rehearse(database(), [...MIGRATIONS, { name: "0099_uji.sql", sql }]).problems;
  assert.match(
    extra("UPDATE users SET full_name = 'X' WHERE id = 'qa';").join(),
    /users: 1 baris lama/,
  );
  assert.match(
    extra("DELETE FROM sessions WHERE user_id = 'qa';").join(),
    /sessions: 1 baris lama/,
  );
  assert.match(
    extra("INSERT INTO number_sequences VALUES ('uji', 1);").join(),
    /number_sequences: jumlah barisnya berubah/,
  );
});

test("berhenti: daftar migration tidak dikenal, atau migration gagal", () => {
  const db = database();
  db.exec("UPDATE d1_migrations SET name = '0010_lain.sql' WHERE id = 10");
  assert.throws(() => rehearse(db), /Daftar migration tidak dikenal/);
  const clash = database();
  clash.exec(`INSERT INTO roles (id, key, name, is_central, is_system, created_at)
    VALUES ('lain', 'member', 'Lain', 0, 0, 1)`);
  assert.throws(() => rehearse(clash), /Migration 0011_members.sql gagal/);
  // Yang gagal dibatalkan utuh.
  const table = "SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'members'";
  assert.equal(clash.prepare(table).get().n, 0);
});

test("perintahnya: memeriksa SHA-256 dan enkripsi, dan tidak pernah menampilkan isi data", () => {
  const file = path.join(temporary, "backup.sql");
  const run = (content, ...options) => {
    writeFileSync(file, content);
    const hash = createHash("sha256").update(content).digest("hex");
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [
        "--no-warnings",
        "scripts/rehearse-backup.mjs",
        file,
        ...(options.length ? options : [hash]),
        "--data-sintetis",
      ],
      { cwd: new URL("..", import.meta.url), encoding: "utf8" },
    );
    assert.doesNotMatch(stdout + stderr, /Rahasia|contoh\.test|hash-/);
    return { status, output: stdout };
  };
  const good = dump(database());
  assert.match(run(good).output, /LULUS/);
  assert.equal(run(good).status, 0);
  assert.match(run(good, "0".repeat(64)).output, /BERHENTI: SHA-256/);
  const broken = run(`${good}\nINSERT INTO users VALUES ('Nama Rahasia');`);
  assert.match(broken.output, /BERHENTI: Backup tidak bisa dimuat/);
  assert.equal(broken.status, 1);

  writeFileSync(file, good);
  const hash = createHash("sha256").update(good).digest("hex");
  const plain = spawnSync(
    process.execPath,
    ["--no-warnings", "scripts/rehearse-backup.mjs", file, hash],
    {
      cwd: new URL("..", import.meta.url),
      encoding: "utf8",
    },
  );
  assert.match(plain.stdout, /BERHENTI: Berkas tidak terenkripsi/);
  assert.doesNotMatch(run(`${good}\nCREATE TABLE "Nama Rahasia" (id TEXT);`).output, /Rahasia/);
});

test("preflight-production.sql: nilai `harus` cocok sebelum dan sesudah, dan hanya membaca", () => {
  const text = readFileSync(new URL("preflight-production.sql", import.meta.url), "utf8");
  const queries = [
    ...text.matchAll(/^-- (\w+) (.+?) \| (.+)\n((?:--.*\n)*)([^-][\s\S]*?;)$/gm),
  ].map(([, id, when, note, , sql]) => ({
    id,
    when,
    expected: note.match(/^harus: (.+)$/)?.[1],
    sql,
  }));
  assert.deepEqual(
    queries.map(({ id }) => id),
    ["S1", "S2", "U1", "U2", "U3", "T1", "T2", "R1"],
  );
  const before = database();
  const upgraded = database();
  rehearse(upgraded);
  for (const { name } of MIGRATIONS.slice(10))
    upgraded.prepare("INSERT INTO d1_migrations (name) VALUES (?)").run(name);
  for (const { id, when, expected, sql } of queries) {
    assert.match(sql, /^(SELECT|PRAGMA foreign_key_check)/, id);
    for (const [label, db] of [
      ["sebelum", before],
      ["sesudah", upgraded],
    ]) {
      if (id === "R1" ? label === "sebelum" : !when.includes(label)) continue;
      const found = db
        .prepare(sql)
        .all()
        .map((row) => Object.values(row).join(" | "));
      if (expected === "tanpa baris") assert.deepEqual(found, [], id);
      else if (expected) assert.deepEqual(found, [expected], id);
      else assert.equal(found.length, 1, id);
    }
  }
});
