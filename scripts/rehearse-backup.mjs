// Latihan memuat backup production dan menerapkan migration yang tersisa, seluruhnya di memori.
// Tidak tersambung ke mana pun dan tidak menulis berkas. Yang ditampilkan hanya jumlah dan nama tabel,
// tidak pernah isi data. Petunjuknya di docs/04-infrastructure/PRODUCTION_RUNBOOK.md bagian 13.
//
//   node scripts/rehearse-backup.mjs <backup.sql> <SHA-256> --kandidat <commit 7 huruf>
//   node scripts/rehearse-backup.mjs <backup.sql> <SHA-256> --upgrade
//
// --kandidat: rilis tanpa migration baru. Migration dikunci ke isi kandidat itu, apa pun isi folder ini.
// --upgrade: rilis yang membawa migration baru. Dijalankan dari checkout commit yang akan dirilis.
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

/**
 * Migration yang sudah terpasang di production pada setiap kandidat tanpa migration baru: nama dan
 * SHA-256 isinya, dibaca dari commit itu. Checkout lain boleh memuat migration yang lebih baru;
 * yang tidak ada di daftar ini tidak pernah dipakai.
 */
export const CANDIDATES = {
  baf49f9: {
    commit: "baf49f90c7e8aab67facc3d36b4f6aa4889d8abc",
    migrations: [
      ["0001_foundation.sql", "03519b703bf15873fac56b278994a5185b201fd58d794d6ecb277eb16b88e4c2"],
      ["0002_identity.sql", "58b12aa6b62b27aab38575323d8402fff5bd2233f2b12815669c6acaf2a059fb"],
      [
        "0003_master_options.sql",
        "d8f76fd1c96adc8dd974a6bcbda67a0670645056f75a026990c917e66d64336d",
      ],
      ["0004_regions.sql", "5294e9feb070160ca18b4991a568814ce4310500e43d651f2e2bb418ba1f03d5"],
      [
        "0005_audit_log_access.sql",
        "600a83c2327ae1cd9f6b1c0ded59c21d0a9551d965af8d2dbaedfeb28e67bca7",
      ],
      ["0006_consultants.sql", "0c5e5a5cf704b327da3a94148505039e695932e7397164b9682ddf541bd84697"],
      ["0007_clients.sql", "35f8e43787ce91cf5baaa0c4cfef887a42905de5bc3ab7112182a3175cf24123"],
      [
        "0008_client_notes_permissions.sql",
        "fd6473ca3937e1533e5b42d59b7ea299c4a3dead8028d20f36ce05a12d7e9fdd",
      ],
      [
        "0009_client_integrity.sql",
        "f4309b89931281460e0e13358569a9c01d04e51b68aa1dca8ae5bb10c38e25bb",
      ],
      [
        "0010_client_followup_rules.sql",
        "f0d11a74f91d74dda0ef7aaa4a41c507e091d4cb168f9b302b2320ed241e11e2",
      ],
      ["0011_members.sql", "ba838232a6c9e8700746e5287ae1b4551d67da53f81d8b93785a0bb07e51e913"],
      ["0012_projects.sql", "2c461a6a9da1b7be7aa2fcc196611bb1f53747feabc98972bcbd9a6b59a7e77d"],
      [
        "0013_delegation_endings.sql",
        "2ff8060184bf23c32321f80e17551bfe5eea2fa1abc8001b7938e8084dcac741",
      ],
      [
        "0014_minimal_member_profile.sql",
        "21491ba2c58c2ca47f30f6b91481fd25f96acda2d42c5272713c2f67b6f64c56",
      ],
      [
        "0015_consultation_requests.sql",
        "4532e30aa34a96d66a76ca4903be971ab1fb0515154933537f83e50489013df3",
      ],
    ],
  },
};

/** Rilis pertama berhenti di 0009; lebih awal dari itu bukan backup production. */
const OLDEST = 9;
/** Isinya boleh bertambah, karena migration menambah peran dan izinnya. */
const GROWING = new Set(["roles", "role_permissions"]);
/** Migration yang mengisi tabel lama, dengan jumlah barisnya yang tepat. Selain ini tetap ditolak. */
const SEEDED = { "0018_service_master.sql": { programs: 8 } };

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

/** Berkas milik kandidat saja. Satu yang hilang atau berbeda isinya menghentikan latihan. */
export function candidateMigrations(key, available = MIGRATIONS) {
  if (!Object.hasOwn(CANDIDATES, key)) throw new Stop("Kandidat tidak dikenal");
  return CANDIDATES[key].migrations.map(([name, print]) => {
    const found = available.find((migration) => migration.name === name);
    if (!found || createHash("sha256").update(found.sql).digest("hex") !== print)
      throw new Stop(`Migration ${name} tidak sama dengan isi kandidat ${key}`);
    return found;
  });
}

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

/** Teks persetujuan yang berlaku di production. Dicocokkan test dengan `memberConsentTexts`. */
export const PRODUCTION_CONSENTS = ["pilot-1"];
/** Migration yang membawa peran, persetujuan, dan sakelar pendaftaran Member. */
const MEMBERS_FROM = 11;

const CONSENT = `SELECT 1 FROM consent_records c WHERE c.user_id = u.id
  AND c.purpose = 'service_processing' AND c.withdrawn_at IS NULL`;
/**
 * Akun Member yang tidak mungkin dihasilkan alur resmi: mendaftar sendiri, ditambah atau diimpor
 * pengelola, dinonaktifkan, persetujuannya ditarik, atau datanya dihapus. Satu kueri menghitung satu
 * pelanggaran. Aturannya sama dengan modul identity di apps/api.
 */
const MEMBER_RULES = {
  "akun Member tanpa profil atau tanpa peran Member": `SELECT COUNT(*) FROM users u
    WHERE u.realm = 'member' AND (NOT EXISTS (SELECT 1 FROM members m WHERE m.user_id = u.id)
      OR NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role_id = 'role-member'))`,
  "profil Member milik akun internal": `SELECT COUNT(*) FROM members m
    JOIN users u ON u.id = m.user_id WHERE u.realm <> 'member'`,
  "Member aktif tanpa tautan Google": `SELECT COUNT(*) FROM users u
    WHERE u.realm = 'member' AND u.status = 'active' AND u.google_sub IS NULL`,
  "Member aktif tanpa persetujuan yang berlaku": `SELECT COUNT(*) FROM users u
    WHERE u.realm = 'member' AND u.status = 'active' AND NOT EXISTS (${CONSENT})`,
  "persetujuan dengan teks yang tidak berlaku di production": `SELECT COUNT(*) FROM consent_records
    WHERE purpose = 'service_processing'
      AND policy_version NOT IN (${PRODUCTION_CONSENTS.map((version) => `'${version}'`).join(", ")})`,
  // Yang belum menyetujui dan yang sudah dihapus tidak punya tautan Google, dan alasannya tercatat.
  "Member nonaktif tanpa tautan Google dan tanpa alasan yang dikenal": `SELECT COUNT(*) FROM users u
    WHERE u.realm = 'member' AND u.status = 'disabled' AND u.google_sub IS NULL
      AND COALESCE(u.disabled_reason, '') NOT IN ('persetujuan-member-belum-ada', 'erased')`,
  "Member menunggu persetujuan, padahal persetujuannya berlaku": `SELECT COUNT(*) FROM users u
    WHERE u.realm = 'member' AND u.status = 'disabled'
      AND u.disabled_reason IN ('persetujuan-member-belum-ada', 'erased') AND EXISTS (${CONSENT})`,
};

/** Yang lulus hanya satu keadaan: tepat satu baris, id 1, tertutup, dengan isi yang sah. */
function registrationProblem(db) {
  const found = rows(
    db,
    "SELECT id, is_open, consent_version, version FROM member_registration LIMIT 2",
  );
  const [setting] = found;
  if (found.length !== 1 || setting.id !== 1)
    return "pengaturan pendaftaran Member bukan tepat satu baris dengan id 1";
  if (setting.is_open === 1) return "pendaftaran Member terbuka";
  const isValid =
    setting.is_open === 0 &&
    Number.isInteger(setting.version) &&
    setting.version >= 1 &&
    (setting.consent_version === null || PRODUCTION_CONSENTS.includes(setting.consent_version));
  return isValid ? null : "pengaturan pendaftaran Member tidak valid";
}

/** Sebelum 0011 tidak ada jalan resmi membuat Member, jadi satu pun sudah pelanggaran. */
function memberProblems(db, applied) {
  if (applied < MEMBERS_FROM)
    return count(db, "SELECT COUNT(*) FROM users WHERE realm <> 'internal'") === 0
      ? []
      : ["sudah ada akun Member sebelum fiturnya terpasang"];
  const found = Object.entries(MEMBER_RULES)
    .map(([rule, sql]) => [rule, count(db, sql)])
    .filter(([, amount]) => amount > 0)
    .map(([rule, amount]) => `${amount} ${rule}`);
  const registration = registrationProblem(db);
  return registration ? [...found, registration] : found;
}

/**
 * Menerapkan migration yang tersisa pada `db`, dan mengumpulkan semua ketidakcocokannya. Satu saja
 * berarti pemasangan production tidak boleh dimulai. `isCutover`: tidak boleh ada yang tersisa.
 */
export function rehearse(db, migrations = MIGRATIONS, { isCutover = false } = {}) {
  const problems = [];
  const expect = (isTrue, problem) => isTrue || problems.push(problem);
  const applied = attempt("Daftar migration tidak terbaca", () =>
    rows(db, "SELECT name FROM d1_migrations ORDER BY id"),
  ).map(({ name }) => name);
  if (applied.length < OLDEST || applied.some((name, index) => name !== migrations[index]?.name))
    throw new Stop(`Daftar migration tidak dikenal: ${applied.length} tercatat`);
  if (isCutover && applied.length !== migrations.length)
    throw new Stop(
      `Kandidat menuntut tepat ${migrations.length} migration sampai ${migrations.at(-1).name}: ${applied.length} tercatat`,
    );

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
  for (const problem of memberProblems(db, applied.length)) problems.push(`Sebelum: ${problem}`);

  const before = snapshot(db);
  const pending = migrations.slice(applied.length);
  applyMigrations(db, pending);
  applyMigrations(reference, pending);
  check("Sesudah");
  const after = snapshot(db, before.columns);
  const seeded = (table) =>
    pending.reduce((sum, { name }) => sum + (SEEDED[name]?.[table] ?? 0), 0);
  const tables = Object.keys(before.prints).map((table) => {
    const [old, now] = [before.prints[table], after.prints[table]];
    const lost = lostRows(old, now);
    expect(lost === 0, `${table}: ${lost} baris lama hilang atau berubah`);
    expect(
      GROWING.has(table) || now.length === old.length + seeded(table),
      `${table}: jumlah barisnya berubah`,
    );
    return { tabel: table, sebelum: old.length, sesudah: now.length, hilang: lost };
  });
  expect(count(db, SUPER_ADMINS) === superAdmins, "Sesudah: jumlah Super Admin aktif berubah");
  for (const problem of memberProblems(db, migrations.length)) problems.push(`Sesudah: ${problem}`);
  const members = (status) =>
    count(db, `SELECT COUNT(*) FROM users WHERE realm = 'member' AND status = '${status}'`);
  const triggers = count(db, "SELECT COUNT(*) FROM sqlite_master WHERE type = 'trigger'");
  reference.close();
  return {
    problems,
    tables,
    applied: applied.length,
    total: migrations.length,
    superAdmins,
    triggers,
    members: { active: members("active"), disabled: members("disabled") },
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

/** Jenis latihan wajib disebut, supaya upgrade tidak pernah berjalan karena pilihannya terlupa. */
function parseMode(options) {
  if (options.length === 1 && options[0] === "--upgrade") return { migrations: MIGRATIONS };
  if (options.length === 2 && options[0] === "--kandidat")
    return { migrations: candidateMigrations(options[1]), isCutover: true };
  throw new Stop("Sebutkan tepat satu: --kandidat <commit 7 huruf>, atau --upgrade");
}

function main([file, checksum, ...options]) {
  if (!file || !/^[0-9a-f]{64}$/i.test(checksum ?? ""))
    throw new Stop("Pemakaian: node scripts/rehearse-backup.mjs <backup.sql> <SHA-256> <jenis>");
  const isSynthetic = options.at(-1) === "--data-sintetis";
  const { migrations, isCutover } = parseMode(isSynthetic ? options.slice(0, -1) : options);
  // Hanya untuk mencoba langkahnya dengan data buatan; backup production wajib terenkripsi.
  if (!isSynthetic && !isEncrypted(file))
    throw new Stop("Berkas tidak terenkripsi oleh Windows (EFS)");
  const content = attempt("Berkas tidak terbaca", () => readFileSync(file));
  if (createHash("sha256").update(content).digest("hex") !== checksum.toLowerCase())
    throw new Stop("SHA-256 berkas berbeda dari yang dicatat");
  const result = rehearse(loadBackup(content.toString("utf8")), migrations, { isCutover });
  for (const problem of result.problems) console.log(`TIDAK COCOK ${problem}`);
  if (result.problems.length > 0) throw new Stop(`${result.problems.length} ketidakcocokan`);
  console.table(result.tables);
  console.log(
    `Migration ${result.applied} menjadi ${result.total}; trigger ${result.triggers}; Super Admin aktif ${result.superAdmins}; Member aktif ${result.members.active}, nonaktif ${result.members.disabled}.`,
  );
  console.log(
    isCutover
      ? `LULUS: backup bisa dimuat, dan tepat ${result.total} migration kandidat ${options[1]} terpasang.`
      : "LULUS: backup bisa dimuat, dan migration tidak mengubah data lama.",
  );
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
