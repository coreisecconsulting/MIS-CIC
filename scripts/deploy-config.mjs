// Aturan pemisahan lingkungan di apps/api/wrangler.jsonc. Dipakai test dan rilis production.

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

/** Lingkungan yang tertukar, tercampur, atau punya alamat kedua. */
export function isolationProblems(config) {
  const problems = [];
  const expect = (label, actual, wanted) => {
    if (JSON.stringify(actual) !== JSON.stringify(wanted))
      problems.push(`${label}: ${JSON.stringify(actual)}, seharusnya ${JSON.stringify(wanted)}.`);
  };
  expect("Daftar lingkungan", Object.keys(config.env ?? {}).sort(), Object.keys(TARGETS).sort());
  expect("APP_ENV bawaan", config.vars?.APP_ENV, "local");
  expect(
    "Database bawaan",
    config.d1_databases?.map((database) => database.database_id),
    ["local"],
  );
  for (const [name, target] of Object.entries(TARGETS)) {
    const env = config.env?.[name] ?? {};
    expect(`${name}: Worker`, env.name, target.name);
    expect(`${name}: alamat`, env.routes, [{ pattern: target.domain, custom_domain: true }]);
    expect(`${name}: workers.dev`, env.workers_dev, false);
    expect(`${name}: alamat pratinjau`, env.preview_urls, false);
    expect(`${name}: APP_ENV`, env.vars?.APP_ENV, name);
    expect(
      `${name}: database`,
      env.d1_databases?.map((database) => [database.binding, database.database_name]),
      [["DB", target.database]],
    );
    // Hanya dua nilai biasa. Secret diisi di Cloudflare dan tidak pernah ditulis di berkas ini.
    expect(`${name}: vars`, Object.keys(env.vars ?? {}).sort(), ["APP_ENV", "APP_VERSION"]);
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

/** Semua yang harus benar sebelum database dan Worker sebuah lingkungan boleh disentuh. */
export const targetProblems = (config, name) =>
  Object.hasOwn(TARGETS, name)
    ? [...isolationProblems(config), ...missingDatabase(config, name)]
    : [`Lingkungan ${name} tidak dikenal.`];
