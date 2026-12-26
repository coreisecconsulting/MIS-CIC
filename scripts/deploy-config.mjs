// Aturan pemisahan lingkungan di apps/api/wrangler.jsonc. Dipakai test, CI, dan rilis production.
import { isDeepStrictEqual } from "node:util";

/**
 * Yang harus persis sama di setiap lingkungan. Mengubahnya berarti memindahkan aplikasi.
 *
 * `indexed`: boleh tidaknya halaman depan muncul di mesin pencari. Production ditutup sementara,
 * selama rilis terbatas. Aturannya di apps/web/public/_headers; test menolak bila keduanya berbeda.
 */
export const TARGETS = {
  development: {
    name: "core-isec-dashboard-dev",
    domain: "dev.coreisecconsulting.my.id",
    database: "core-isec-dev",
    databaseId: "8c0b0e15-ef69-48bf-8cae-c539da53d784",
    indexed: false,
  },
  production: {
    name: "core-isec-dashboard-prod",
    domain: "coreisecconsulting.my.id",
    database: "core-isec-prod",
    databaseId: "de455af6-c391-4572-bc82-e48167c4f6c6",
    indexed: false,
  },
};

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
const expectedEnv = (name, { name: worker, domain, database, databaseId }) => ({
  name: worker,
  routes: [{ pattern: domain, custom_domain: true }],
  workers_dev: false,
  preview_urls: false,
  // Secret diisi di Cloudflare dan tidak pernah ditulis di berkas ini.
  vars: { APP_ENV: name, APP_VERSION: "dev" },
  observability: { enabled: true },
  d1_databases: [
    {
      binding: "DB",
      database_name: database,
      database_id: databaseId,
      migrations_dir: MIGRATIONS,
    },
  ],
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
    for (const key of new Set([...Object.keys(wanted), ...Object.keys(env)]))
      expect(`${name}: ${key}`, env[key], wanted[key]);
  }
  // Juga bila TARGETS sendiri yang keliru diubah.
  if (JSON.stringify(config).includes(LEGACY_DATABASE))
    problems.push("Memuat database lama cic_database, bukan database baru.");
  return problems;
}

/** Wrangler mendahulukan `wrangler.json`, jadi berkas kedua membuat pemeriksaan ini sia-sia. */
export const otherConfigs = (files) =>
  files
    .map((file) => file.split("/").at(-1))
    .filter((file) => /^wrangler\.(json|toml)$/.test(file))
    .map((file) => `apps/api/${file} tidak boleh ada; hanya wrangler.jsonc.`);

/** Semua yang harus benar sebelum database dan Worker sebuah lingkungan boleh disentuh. */
export const targetProblems = (config, name, files) =>
  Object.hasOwn(TARGETS, name)
    ? [...isolationProblems(config), ...otherConfigs(files)]
    : [`Lingkungan ${name} tidak dikenal.`];
