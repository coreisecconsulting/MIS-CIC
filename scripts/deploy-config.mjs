// Aturan pemisahan lingkungan di apps/api/wrangler.jsonc. Dipakai test, CI, dan rilis production.
import { isDeepStrictEqual } from "node:util";

/** Yang harus persis sama di setiap lingkungan. Mengubahnya berarti memindahkan aplikasi. */
export const TARGETS = {
  development: {
    name: "core-isec-dashboard-dev",
    domain: "dev.coreisecconsulting.my.id",
    database: "core-isec-dev",
  },
  production: {
    name: "core-isec-dashboard-prod",
    domain: "coreisecconsulting.my.id",
    database: "core-isec-prod",
  },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MIGRATIONS = "../../database/migrations";

/** `cic_database`, milik aplikasi lama. Tidak pernah boleh menjadi tujuan migration atau pemasangan. */
export const LEGACY_DATABASE = "eab4423b-d3a7-4733-9b42-32cec2c36525";

/** Komentar di berkas itu selalu sebaris penuh, jadi alamat berisi `//` tidak ikut terbuang. */
export const parseConfig = (text) =>
  JSON.parse(
    text
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n"),
  );

/**
 * Seluruh isi yang diizinkan, bukan daftar larangan: penyimpanan bersama, jadwal, atau sambungan ke
 * Worker lain yang ditambahkan nanti ditolak sampai sengaja dimasukkan ke sini.
 */
const expectedEnv = (name, { name: worker, domain, database }) => ({
  name: worker,
  routes: [{ pattern: domain, custom_domain: true }],
  workers_dev: false,
  preview_urls: false,
  // Secret diisi di Cloudflare dan tidak pernah ditulis di berkas ini.
  vars: { APP_ENV: name, APP_VERSION: "dev" },
  observability: { enabled: true },
  d1_databases: [{ binding: "DB", database_name: database, migrations_dir: MIGRATIONS }],
});
/** Yang ditulis di luar `env` diwarisi kedua lingkungan. */
const TOP_LEVEL = [
  "$schema",
  "assets",
  "compatibility_date",
  "d1_databases",
  "env",
  "main",
  "name",
  "vars",
];

/** Lingkungan yang tertukar, tercampur, atau berisi sesuatu yang belum dikenal. */
export function isolationProblems(config) {
  const problems = [];
  const expect = (label, actual, wanted) => {
    if (!isDeepStrictEqual(actual, wanted))
      problems.push(`${label}: ${JSON.stringify(actual)}, seharusnya ${JSON.stringify(wanted)}.`);
  };
  expect("Isian bersama", Object.keys(config).sort(), TOP_LEVEL);
  expect("Daftar lingkungan", Object.keys(config.env ?? {}).sort(), Object.keys(TARGETS).sort());
  expect("Variabel bawaan", config.vars, { APP_ENV: "local", APP_VERSION: "dev" });
  expect("Database bawaan", config.d1_databases, [
    {
      binding: "DB",
      database_name: "core-isec-local",
      database_id: "local",
      migrations_dir: MIGRATIONS,
    },
  ]);
  for (const [name, target] of Object.entries(TARGETS)) {
    const env = config.env?.[name] ?? {};
    const wanted = expectedEnv(name, target);
    // ID-nya diperiksa tersendiri, karena boleh belum diisi.
    const actual = {
      ...env,
      d1_databases: env.d1_databases?.map(({ database_id: _, ...database }) => database),
    };
    for (const key of new Set([...Object.keys(wanted), ...Object.keys(actual)]))
      expect(`${name}: ${key}`, actual[key], wanted[key]);
  }
  const ids = databaseIds(config);
  if (ids.development === ids.production)
    problems.push("Development dan production memakai database yang sama.");
  for (const [name, id] of Object.entries(ids))
    if (id === LEGACY_DATABASE)
      problems.push(`${name}: memakai database lama cic_database, bukan database baru.`);
  return problems;
}

export const databaseIds = (config) =>
  Object.fromEntries(
    Object.keys(TARGETS).map((name) => [name, config.env?.[name]?.d1_databases?.[0]?.database_id]),
  );

/** Lingkungan yang belum boleh dipasang karena database-nya belum disebut. */
export const missingDatabase = (config, name) =>
  UUID.test(databaseIds(config)[name] ?? "")
    ? []
    : [`ID database ${name} belum diisi di apps/api/wrangler.jsonc.`];

/** Wrangler mendahulukan `wrangler.json`, jadi berkas kedua membuat pemeriksaan ini sia-sia. */
export const otherConfigs = (files) =>
  files
    .map((file) => file.split("/").at(-1))
    .filter((file) => /^wrangler\.(json|toml)$/.test(file))
    .map((file) => `apps/api/${file} tidak boleh ada; hanya wrangler.jsonc.`);

/** Semua yang harus benar sebelum database dan Worker sebuah lingkungan boleh disentuh. */
export const targetProblems = (config, name, files) =>
  Object.hasOwn(TARGETS, name)
    ? [...isolationProblems(config), ...missingDatabase(config, name), ...otherConfigs(files)]
    : [`Lingkungan ${name} tidak dikenal.`];
