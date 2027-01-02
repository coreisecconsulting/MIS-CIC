// Latihan memuat backup production dan menerapkan migration yang tersisa, seluruhnya di memori.
// Tidak tersambung ke mana pun dan tidak menulis berkas. Yang ditampilkan hanya jumlah dan nama tabel,
// tidak pernah isi data. Petunjuknya di docs/04-infrastructure/PRODUCTION_RUNBOOK.md bagian 13.
//
//   node scripts/rehearse-backup.mjs <backup.sql> <SHA-256>
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { constants, DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

const FOLDER = new URL("../database/migrations/", import.meta.url);
export const MIGRATIONS = readdirSync(FOLDER)
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => ({ name, sql: readFileSync(new URL(name, FOLDER), "utf8") }));

/** Rilis pertama berhenti di 0009; lebih awal dari itu bukan backup production. */
const OLDEST = 9;
/** Isinya boleh bertambah, karena migration menambah peran dan izinnya. */
const GROWING = new Set(["roles", "role_permissions"]);

/** Pesan yang aman ditampilkan. Pesan dari SQLite bisa memuat potongan data, jadi tidak diteruskan. */
class Stop extends Error {}
const attempt = (step, work) => {
  try {
    return work();
  } catch (error) {
    if (error instanceof Stop) throw error;
    throw new Stop(`${step} (kode SQLite ${error.errcode ?? "tidak ada"})`);
  }
};

export function openDatabase() {
  const db = new DatabaseSync(":memory:", { allowExtension: false });
  db.exec("PRAGMA temp_store = MEMORY");
  return db;
}

// Tetap terpasang setelah import: trigger atau view dari ekspor juga tidak boleh membuka file.
const safePragmas = new Set([
  "defer_foreign_keys",
  "foreign_keys",
  "foreign_key_check",
  "integrity_check",
  "quick_check",
  "table_info",
]);
const importActions = new Set([
  constants.SQLITE_ALTER_TABLE,
  constants.SQLITE_CREATE_INDEX,
  constants.SQLITE_CREATE_TABLE,
  constants.SQLITE_CREATE_TRIGGER,
  constants.SQLITE_CREATE_VIEW,
  constants.SQLITE_DELETE,
  constants.SQLITE_DROP_INDEX,
  constants.SQLITE_DROP_TABLE,
  constants.SQLITE_DROP_TRIGGER,
  constants.SQLITE_DROP_VIEW,
  constants.SQLITE_FUNCTION,
  constants.SQLITE_INSERT,
  constants.SQLITE_READ,
  constants.SQLITE_RECURSIVE,
  constants.SQLITE_REINDEX,
  constants.SQLITE_SAVEPOINT,
  constants.SQLITE_SELECT,
  constants.SQLITE_TRANSACTION,
  constants.SQLITE_UPDATE,
]);

function restrictImport(db) {
  if (typeof db.setAuthorizer !== "function")
    throw new Stop("Node SQLite tidak mendukung authorizer. Ekspor tidak dimuat.");
  db.setAuthorizer((action, argument) => {
    const allowed =
      action === constants.SQLITE_PRAGMA
        ? safePragmas.has(argument?.toLowerCase())
        : importActions.has(action);
    return allowed ? constants.SQLITE_OK : constants.SQLITE_DENY;
  });
}

/** Satu berkas satu transaksi, seperti Wrangler. */
export function applyMigrations(db, migrations) {
  for (const { name, sql } of migrations)
    attempt(`Migration ${name} gagal`, () => {
      db.exec("BEGIN; PRAGMA defer_foreign_keys = ON;");
      try {
        db.exec(sql);
        db.exec("COMMIT");
      } catch (error) {
        if (db.isTransaction) db.exec("ROLLBACK");
        throw error;
      }
    });
}

const rows = (db, sql) => db.prepare(sql).all();
const count = (db, sql) => Number(Object.values(db.prepare(sql).get())[0]);
const quoted = (name) => `"${name.replaceAll('"', '""')}"`;
const OURS = "name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'";

/** Tabel, index, dan trigger beserta isinya, tanpa memedulikan spasi. */
const inventory = (db) =>
  rows(db, `SELECT type, name, sql FROM sqlite_master WHERE ${OURS} ORDER BY type, name`).map(
    ({ type, name, sql }) =>
      `${type} ${name}: ${(sql ?? "")
        .replace(/IF NOT EXISTS /gi, "")
        .replace(/\s+/g, " ")
        .trim()}`,
  );
const permissions = (db) =>
  rows(
    db,
    "SELECT role_id || ' ' || permission_key || ' ' || scope AS grants FROM role_permissions ORDER BY 1",
  ).map(({ grants }) => grants);
const differences = (actual, expected) => [
  ...actual.filter((item) => !expected.includes(item)),
  ...expected.filter((item) => !actual.includes(item)),
];

/** Sidik setiap baris, menurut kolom yang ada sebelum migration. */
function snapshot(db, columns) {
  const tables =
    columns ??
    Object.fromEntries(
      rows(db, `SELECT name FROM sqlite_master WHERE type = 'table' AND ${OURS} ORDER BY name`).map(
        ({ name }) => [
          name,
          rows(db, `SELECT name FROM pragma_table_info('${name}')`).map((column) => column.name),
        ],
      ),
    );
  const prints = {};
  for (const [table, list] of Object.entries(tables))
    prints[table] = rows(db, `SELECT ${list.map(quoted).join(", ")} FROM ${quoted(table)}`)
      .map((row) =>
        createHash("sha256")
          .update(JSON.stringify(Object.values(row)))
          .digest("hex"),
      )
      .sort();
  return { columns: tables, prints };
}

/** Jumlah baris lama yang tidak ditemukan lagi, dengan memperhitungkan baris yang kembar. */
function lostRows(before, after) {
  const left = new Map();
  for (const print of after) left.set(print, (left.get(print) ?? 0) + 1);
  return before.filter((print) => {
    const amount = left.get(print) ?? 0;
    left.set(print, amount - 1);
    return amount <= 0;
  }).length;
}

const SUPER_ADMINS = `SELECT COUNT(*) FROM user_roles ur JOIN users u ON u.id = ur.user_id
  WHERE ur.role_id = 'role-super-admin' AND u.status = 'active' AND u.realm = 'internal'`;

/**
 * Menerapkan migration yang tersisa pada `db`, dan mengumpulkan semua ketidakcocokannya. Satu saja
 * berarti pemasangan production tidak boleh dimulai.
 */
export function rehearse(db, migrations = MIGRATIONS) {
  const problems = [];
  const expect = (isTrue, problem) => isTrue || problems.push(problem);
  const applied = attempt("Daftar migration tidak terbaca", () =>
    rows(db, "SELECT name FROM d1_migrations ORDER BY id"),
  ).map(({ name }) => name);
  if (applied.length < OLDEST || applied.some((name, index) => name !== migrations[index]?.name))
    throw new Stop(`Daftar migration tidak dikenal: ${applied.length} tercatat`);

  const reference = openDatabase();
  applyMigrations(reference, migrations.slice(0, applied.length));
  const check = (label) => {
    const drift = differences(inventory(db), inventory(reference));
    expect(drift.length === 0, `${label}: ${drift.length} definisi skema berbeda`);
    const grants = differences(permissions(db), permissions(reference));
    expect(grants.length === 0, `${label}: ${grants.length} izin peran berbeda`);
    const broken = rows(db, "PRAGMA foreign_key_check").length;
    expect(broken === 0, `${label}: ${broken} foreign key rusak`);
    const integrity = Object.values(rows(db, "PRAGMA integrity_check")[0])[0];
    expect(integrity === "ok", `${label}: pemeriksaan keutuhan gagal`);
  };
  check("Sebelum");
  if (problems.length > 0) {
    reference.close();
    return { problems, tables: [] };
  }
  const superAdmins = count(db, SUPER_ADMINS);
  expect(superAdmins > 0, "Sebelum: tidak ada Super Admin aktif");
  expect(
    count(db, "SELECT COUNT(*) FROM users WHERE realm <> 'internal'") === 0,
    "Sebelum: sudah ada akun Member",
  );

  const before = snapshot(db);
  const pending = migrations.slice(applied.length);
  applyMigrations(db, pending);
  applyMigrations(reference, pending);
  check("Sesudah");
  const after = snapshot(db, before.columns);
  const tables = Object.keys(before.prints).map((table) => {
    const [old, now] = [before.prints[table], after.prints[table]];
    const lost = lostRows(old, now);
    expect(lost === 0, `${table}: ${lost} baris lama hilang atau berubah`);
    expect(GROWING.has(table) || old.length === now.length, `${table}: jumlah barisnya berubah`);
    return { tabel: table, sebelum: old.length, sesudah: now.length, hilang: lost };
  });
  expect(count(db, SUPER_ADMINS) === superAdmins, "Sesudah: jumlah Super Admin aktif berubah");
  expect(
    count(db, "SELECT COUNT(*) FROM member_registration WHERE is_open <> 0") === 0,
    "Sesudah: pendaftaran Member terbuka",
  );
  const triggers = count(db, "SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger'");
  reference.close();
  return {
    problems,
    tables,
    applied: applied.length,
    total: migrations.length,
    superAdmins,
    triggers,
  };
}

/** Berkas dimuat tanpa pemeriksaan foreign key, lalu semuanya diperiksa oleh `rehearse`. */
export function loadBackup(sql) {
  const db = openDatabase();
  try {
    restrictImport(db);
    attempt("Backup tidak bisa dimuat", () => {
      db.exec("PRAGMA foreign_keys = OFF");
      db.exec(sql);
      if (db.isTransaction) throw new Stop("Transaksi ekspor belum ditutup");
      db.exec("PRAGMA foreign_keys = ON");
    });
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

function isEncrypted(file) {
  if (process.platform !== "win32") return false;
  const command =
    "$item = Get-Item -LiteralPath $env:CIC_BACKUP -Force -ErrorAction Stop; " +
    "(!$item.PSIsContainer -and !$item.Attributes.HasFlag([IO.FileAttributes]::ReparsePoint) " +
    "-and $item.Attributes.HasFlag([IO.FileAttributes]::Encrypted)).ToString()";
  const attributes = execFileSync("powershell.exe", ["-NoProfile", "-Command", command], {
    encoding: "utf8",
    env: { ...process.env, CIC_BACKUP: file },
  });
  return attributes.trim() === "True";
}

function main([file, checksum, option]) {
  if (!file || !/^[0-9a-f]{64}$/i.test(checksum ?? ""))
    throw new Stop("Pemakaian: node scripts/rehearse-backup.mjs <backup.sql> <SHA-256>");
  // Hanya untuk mencoba langkahnya dengan data buatan; backup production wajib terenkripsi.
  if (option !== "--data-sintetis" && !isEncrypted(file))
    throw new Stop("Berkas tidak terenkripsi oleh Windows (EFS)");
  const content = attempt("Berkas tidak terbaca", () => readFileSync(file));
  if (createHash("sha256").update(content).digest("hex") !== checksum.toLowerCase())
    throw new Stop("SHA-256 berkas berbeda dari yang dicatat");
  const result = rehearse(loadBackup(content.toString("utf8")));
  for (const problem of result.problems) console.log(`TIDAK COCOK ${problem}`);
  if (result.problems.length > 0) throw new Stop(`${result.problems.length} ketidakcocokan`);
  console.table(result.tables);
  console.log(
    `Migration ${result.applied} menjadi ${result.total}; trigger ${result.triggers}; Super Admin aktif ${result.superAdmins}.`,
  );
  console.log("LULUS: backup bisa dimuat, dan migration tidak mengubah data lama.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.log(
      `BERHENTI: ${error instanceof Stop ? error.message : "kesalahan yang tidak dikenal"}. Jangan melanjutkan rilis.`,
    );
    process.exitCode = 1;
  }
}
