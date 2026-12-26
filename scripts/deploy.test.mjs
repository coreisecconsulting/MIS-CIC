// biome-ignore-all lint/suspicious/noTemplateCurlyInString: baris workflow GitHub ditulis apa adanya.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";
import { CONFIRMATION, readRelease, releaseProblems, runCommand } from "./check-release.mjs";
import {
  isolationProblems,
  LEGACY_DATABASE,
  otherConfigs,
  parseConfig,
  TARGETS,
  targetProblems,
} from "./deploy-config.mjs";

const FILES = ["wrangler.jsonc", "package.json"];
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const current = () => parseConfig(read("apps/api/wrangler.jsonc"));
/** Ditulis lagi di sini, supaya mengubah tujuan butuh tiga perubahan yang disengaja. */
const DEVELOPMENT_ID = "8c0b0e15-ef69-48bf-8cae-c539da53d784";
const PRODUCTION_ID = "de455af6-c391-4572-bc82-e48167c4f6c6";
const changed = (change) => {
  const config = current();
  change(config.env, config);
  return config;
};

test("wrangler.jsonc: development, production, dan lokal terpisah", () => {
  assert.deepEqual(isolationProblems(current()), []);
  const id = (name) => current().env[name].d1_databases[0].database_id;
  assert.deepEqual([id("development"), id("production")], [DEVELOPMENT_ID, PRODUCTION_ID]);
  assert.deepEqual(
    [TARGETS.development.databaseId, TARGETS.production.databaseId],
    [DEVELOPMENT_ID, PRODUCTION_ID],
  );
  assert.equal(LEGACY_DATABASE, "eab4423b-d3a7-4733-9b42-32cec2c36525");
  assert.ok(!JSON.stringify(current()).includes(LEGACY_DATABASE));
  assert.deepEqual(otherConfigs(readdirSync(new URL("../apps/api/", import.meta.url))), []);
});

test("tujuan: diterima bila lengkap, ditolak bila ID-nya kosong, salah bentuk, atau tidak dikenal", () => {
  for (const name of ["development", "production"]) {
    assert.deepEqual(targetProblems(current(), name, FILES), []);
    for (const id of [undefined, "", "local", "BELUM_DIISI_DEVELOPMENT", `${PRODUCTION_ID} `]) {
      const config = current();
      config.env[name].d1_databases[0].database_id = id;
      assert.notDeepEqual(targetProblems(config, name, FILES), [], `${name}: ${id}`);
    }
  }
  for (const name of ["", "local", "constructor"])
    assert.notDeepEqual(targetProblems(current(), name, FILES), []);
  for (const file of ["wrangler.json", "apps/api/wrangler.toml"])
    assert.notDeepEqual(targetProblems(current(), "development", [file]), []);
});

const mixups = {
  "database development dipakai production": (env) => {
    env.production.d1_databases[0].database_id = DEVELOPMENT_ID;
  },
  "database production dipakai development": (env) => {
    env.development.d1_databases[0].database_id = PRODUCTION_ID;
  },
  "ID kedua database tertukar": (env) => {
    env.development.d1_databases[0].database_id = PRODUCTION_ID;
    env.production.d1_databases[0].database_id = DEVELOPMENT_ID;
  },
  "database lama di development": (env) => {
    env.development.d1_databases[0].database_id = LEGACY_DATABASE;
  },
  "database lama di production": (env) => {
    env.production.d1_databases[0].database_id = LEGACY_DATABASE;
  },
  "nama database tertukar": (env) => {
    env.production.d1_databases[0].database_name = "core-isec-dev";
  },
  "Worker sama": (env) => {
    env.production.name = env.development.name;
  },
  "alamat sama": (env) => {
    env.development.routes = env.production.routes;
  },
  "alamat tambahan": (env) => {
    env.production.routes.push({ pattern: "lain.contoh.test", custom_domain: true });
  },
  "workers.dev terbuka": (env) => {
    env.production.workers_dev = true;
  },
  "pratinjau terbuka": (env) => {
    delete env.development.preview_urls;
  },
  "APP_ENV local di production": (env) => {
    env.production.vars.APP_ENV = "local";
  },
  "secret ditulis di berkas": (env) => {
    env.production.vars.GOOGLE_CLIENT_SECRET = "contoh";
  },
  "database kedua": (env) => {
    env.development.d1_databases.push(env.production.d1_databases[0]);
  },
  "lingkungan lain": (env) => {
    env.staging = env.development;
  },
  "lingkungan hilang": (env) => {
    delete env.production;
  },
  "sambungan ke Worker lain": (env) => {
    env.development.services = [{ binding: "PROD", service: env.production.name }];
  },
  "penyimpanan bersama": (env) => {
    env.development.kv_namespaces = env.production.kv_namespaces = [{ binding: "KV", id: "x" }];
  },
  "folder migration lain": (env) => {
    env.production.d1_databases[0].migrations_dir = "../../database/lain";
  },
  "database pratinjau": (env) => {
    env.development.d1_databases[0].preview_database_id = LEGACY_DATABASE;
  },
  "jadwal yang diwarisi": (_, config) => {
    config.triggers = { crons: ["* * * * *"] };
  },
  "akun yang diwarisi": (_, config) => {
    config.account_id = "contoh";
  },
  "bawaan menunjuk database sungguhan": (_, config) => {
    config.d1_databases[0].database_id = PRODUCTION_ID;
  },
};
for (const [name, change] of Object.entries(mixups))
  test(`ditolak: ${name}`, () => assert.notDeepEqual(isolationProblems(changed(change)), []));

test("database lama disebut dengan alasannya sendiri, di mana pun letaknya", () => {
  const problems = isolationProblems(changed(mixups["database lama di production"]));
  assert.ok(problems.some((problem) => problem.includes("cic_database")));
});

test("mesin pencari: _headers sama dengan pengaturan setiap alamat", () => {
  const rules = read("apps/web/public/_headers").matchAll(
    /^https:\/\/(\S+)\/\*\r?\n +X-Robots-Tag: noindex\r?$/gm,
  );
  const closed = new Set([...rules].map(([, domain]) => domain));
  for (const { domain, indexed } of Object.values(TARGETS))
    assert.equal(closed.has(domain), !indexed, domain);
  // Membuka production ke mesin pencari butuh persetujuan pemilik proyek.
  assert.deepEqual([TARGETS.development.indexed, TARGETS.production.indexed], [false, false]);
});

/** Menjalankan smoke test terhadap aplikasi palsu; `closed` berarti semua jawabannya noindex. */
async function smoke(environment, closed) {
  const answers = {
    "/": [200, 'data-entry="landing"'],
    "/halaman-tidak-ada": [404, 'data-entry="not-found"'],
    "/api/v1/health": [200, JSON.stringify({ data: { status: "ok", environment } })],
    "/api/v1/me": [401, '"code":"UNAUTHENTICATED"'],
    "/robots.txt": [200, "User-agent: *"],
  };
  const server = createServer(({ url }, response) => {
    const [status, body] = answers[url] ?? [200, 'data-entry="app"'];
    response.writeHead(status, closed ? { "X-Robots-Tag": "noindex" } : {}).end(body);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const child = spawn(process.execPath, ["scripts/smoke.mjs", base, environment], {
    cwd: new URL("..", import.meta.url),
    stdio: "ignore",
  });
  const [code] = await once(child, "exit");
  server.close();
  return code;
}

test("smoke test: development dan production harus noindex, lingkungan lain tidak", async () => {
  for (const name of ["development", "production"]) {
    assert.equal(await smoke(name, true), 0, name);
    assert.equal(await smoke(name, false), 1, name);
  }
  assert.equal(await smoke("local", false), 0);
  assert.equal(await smoke("local", true), 1);
});

const release = (change = {}) => ({
  sha: "a".repeat(40),
  ref: "refs/heads/main",
  gate: "true",
  confirmation: CONFIRMATION,
  isOnMain: true,
  hasPassedCi: true,
  isLimitedToMain: true,
  config: current(),
  files: FILES,
  ...change,
});

test("rilis: peninjau tidak diminta, dan diterima hanya bila semua syarat lain terpenuhi", () => {
  assert.deepEqual(releaseProblems(release()), []);
});

const refusals = {
  "sakelar mati": { gate: "false" },
  "sakelar kosong": { gate: undefined },
  "bukan main": { ref: "refs/heads/development" },
  "konfirmasi salah": { confirmation: "dev.coreisecconsulting.my.id" },
  "commit pendek": { sha: "abc1234" },
  "commit berisi perintah": { sha: `${"a".repeat(39)};` },
  "commit di luar main": { isOnMain: false },
  "CI belum lulus": { hasPassedCi: false },
  "Environment tidak dibatasi ke main": { isLimitedToMain: false },
  "konfigurasi tidak terbaca": { config: null },
  "berkas konfigurasi kedua": { files: ["apps/api/wrangler.json"] },
  "ID production belum diisi": {
    config: changed((env) => {
      env.production.d1_databases[0].database_id = "BELUM_DIISI_PRODUCTION";
    }),
  },
  "ID kedua database tertukar": { config: changed(mixups["ID kedua database tertukar"]) },
};
for (const [name, change] of Object.entries(refusals))
  test(`rilis ditolak: ${name}`, () => assert.notDeepEqual(releaseProblems(release(change)), []));

/** Git dan GitHub palsu. `answers` mengganti jawaban untuk perintah yang memuat kuncinya. */
const SHA = "b".repeat(40);
const readWith = (answers = {}, env = {}) => {
  const calls = [];
  const replies = {
    "git show": JSON.stringify(current()),
    "git merge-base": "",
    "git ls-tree": "apps/api/package.json\napps/api/wrangler.jsonc\n",
    "/runs?": "success\n",
    "environments/production": "branch:main\n",
    ...answers,
  };
  const run = (command, args) => {
    const line = [command, ...args].join(" ");
    calls.push(line);
    const key = Object.keys(replies).find((part) => line.includes(part));
    return key ? replies[key] : null;
  };
  const inputs = {
    COMMIT: SHA,
    CONFIRMATION,
    GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "contoh/repo",
    GATE: "true",
    ...env,
  };
  return { problems: releaseProblems(readRelease(inputs, run)), calls };
};

test("syarat rilis dibaca dari commit yang diminta, main, CI main, dan Environment production", () => {
  const { problems, calls } = readWith();
  assert.deepEqual(problems, []);
  assert.deepEqual(calls.sort(), [
    `gh api repos/contoh/repo/actions/workflows/ci.yml/runs?head_sha=${SHA}&branch=main&event=push&per_page=1 --jq .workflow_runs[0].conclusion`,
    'gh api repos/contoh/repo/environments/production/deployment-branch-policies --jq [.branch_policies[] | .type + ":" + .name] | join(",")',
    `git ls-tree --name-only ${SHA} apps/api/`,
    `git merge-base --is-ancestor ${SHA} origin/main`,
    `git show ${SHA}:apps/api/wrangler.jsonc`,
  ]);
});

const unreadable = {
  "commit di luar main": { "git merge-base": null },
  "CI gagal": { "/runs?": "failure\n" },
  "CI tidak pernah berjalan": { "/runs?": "null\n" },
  "GitHub tidak menjawab soal CI": { "/runs?": null },
  "Environment tanpa batas branch": { "environments/production": "\n" },
  "branch lain juga boleh": { "environments/production": "branch:main,branch:development\n" },
  "semua branch boleh": { "environments/production": "branch:*\n" },
  "tag bernama main": { "environments/production": "tag:main\n" },
  "Environment tidak ada": { "environments/production": null },
  "konfigurasi tidak ada": { "git show": null },
  "wrangler.json di commit itu": { "git ls-tree": "apps/api/wrangler.json\n" },
};
for (const [name, answers] of Object.entries(unreadable))
  test(`rilis ditolak saat dibaca: ${name}`, () =>
    assert.notDeepEqual(readWith(answers).problems, []));

test("kedua skrip pemeriksa keluar dengan kode gagal saat menolak", () => {
  // Tanpa PATH, jadi git dan gh tidak pernah dipanggil.
  const run = (script, ...args) =>
    spawnSync(process.execPath, [`scripts/${script}`, ...args], {
      cwd: new URL("..", import.meta.url),
      env: {},
    }).status;
  assert.equal(run("check-release.mjs"), 1);
  assert.equal(run("check-target.mjs"), 1);
  for (const name of ["development", "production"])
    assert.equal(
      run("check-target.mjs", name),
      targetProblems(current(), name, FILES).length > 0 ? 1 : 0,
    );
});

test("perintah yang gagal dianggap syarat yang belum terpenuhi", () => {
  assert.equal(
    runCommand(process.execPath, ["-e", "console.log('success'); process.exit(1)"]),
    null,
  );
  assert.equal(runCommand("perintah-yang-tidak-ada", []), null);
});

const WORKFLOWS = new URL("../.github/workflows/", import.meta.url);
/** Isi tanpa komentar dan baris kosong. */
const lines = (text) =>
  text.split("\n").filter((line) => line.trim() !== "" && !line.trim().startsWith("#"));
/** Bagian sebelum `jobs:`, lalu setiap job dengan namanya. */
function parts(file) {
  const all = lines(readFileSync(new URL(file, WORKFLOWS), "utf8"));
  const start = all.indexOf("jobs:");
  const jobs = {};
  let name = "";
  for (const line of all.slice(start + 1)) {
    const heading = line.match(/^ {2}([\w-]+):$/);
    if (heading) {
      name = heading[1];
      jobs[name] = [];
    } else jobs[name].push(line);
  }
  return { head: all.slice(0, start), jobs };
}
const ci = parts("ci.yml");
const production = parts("deploy-production.yml");

// Job yang memegang kredensial dibandingkan baris demi baris. Mengubahnya berarti mengubah daftar di
// bawah dengan sengaja, dalam Pull Request yang sama.
const CREDENTIALS = [
  "          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}",
  "          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}",
];
const CHECKOUT = "      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1";
const CHECK_RELEASE = [
  CHECKOUT,
  "        with:",
  "          fetch-depth: 0",
  "      - run: node scripts/check-release.mjs",
  "        env:",
  "          COMMIT: ${{ inputs.commit }}",
  "          CONFIRMATION: ${{ inputs.confirmation }}",
  "          GATE: ${{ vars.DEPLOY_PRODUCTION }}",
  "          GH_TOKEN: ${{ github.token }}",
];
const PRODUCTION_GATE =
  "    if: vars.DEPLOY_PRODUCTION == 'true' && github.ref == 'refs/heads/main'";
const READ_ONLY = ["    permissions:", "      contents: read", "      actions: read"];
const SETUP = [
  "      - uses: pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1",
  "      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0",
  "        with:",
  "          node-version-file: .node-version",
];
const WRANGLER = "      - run: pnpm --filter @cic/api exec wrangler --config wrangler.jsonc";

test("hanya ada dua workflow, dengan pemicu, izin, dan job yang dikenal", () => {
  assert.deepEqual(readdirSync(WORKFLOWS).sort(), ["ci.yml", "deploy-production.yml"]);
  assert.deepEqual(ci.head, [
    "name: CI",
    "on:",
    "  pull_request:",
    "  push:",
    "    branches: [development, main]",
    "permissions:",
    "  contents: read",
    "concurrency:",
    "  group: ci-${{ github.workflow }}-${{ github.ref }}",
    "  cancel-in-progress: ${{ github.event_name == 'pull_request' }}",
  ]);
  assert.deepEqual(Object.keys(ci.jobs), ["rules", "static", "test", "deploy-development"]);
  assert.deepEqual(production.head, [
    "name: Rilis production",
    "on:",
    "  workflow_dispatch:",
    "    inputs:",
    "      commit:",
    "        description: Commit di main yang dirilis (40 karakter)",
    "        required: true",
    "        type: string",
    "      confirmation:",
    "        description: Ketik alamat production untuk memastikan",
    "        required: true",
    "        type: string",
    "permissions:",
    "  contents: read",
    "concurrency:",
    "  group: deploy-production",
    "  cancel-in-progress: false",
  ]);
  assert.deepEqual(Object.keys(production.jobs), ["verify", "deploy"]);
});

test("setiap action dikunci ke commit penuh beserta versinya, dan satu action hanya satu commit", () => {
  const uses = ["ci.yml", "deploy-production.yml"].flatMap((file) =>
    lines(readFileSync(new URL(file, WORKFLOWS), "utf8")).filter((line) => /\buses:/.test(line)),
  );
  assert.ok(uses.length > 0);
  const pins = new Map();
  for (const line of uses) {
    const pin = line.match(/^ +- uses: ([\w./-]+)@([0-9a-f]{40} # v\d+\.\d+\.\d+)$/);
    assert.ok(pin, line);
    assert.equal(pins.get(pin[1]) ?? pin[2], pin[2], line);
    pins.set(pin[1], pin[2]);
  }
});

test("pemeriksaan biasa tidak menyentuh kredensial, Cloudflare, atau perintah yang ditoleransi gagal", () => {
  for (const name of ["rules", "static", "test"])
    assert.doesNotMatch(
      ci.jobs[name].join("\n"),
      /secrets|wrangler|--remote|environment:|permissions:|continue-on-error|^ {6,}(- )?if:|\|\|/m,
      name,
    );
});

test("pemasangan development: sakelar, pemeriksaan tujuan, migration, lalu aplikasi", () => {
  assert.deepEqual(ci.jobs["deploy-development"], [
    "    name: Deploy ke development",
    "    needs: [static, test]",
    "    if: github.event_name == 'push' && github.ref == 'refs/heads/development' && vars.DEPLOY_STAGING == 'true'",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 10",
    "    environment: development",
    "    concurrency: deploy-development",
    "    steps:",
    CHECKOUT,
    ...SETUP,
    "      - run: node scripts/check-target.mjs development",
    "      - run: pnpm install --frozen-lockfile",
    "      - run: pnpm build",
    `${WRANGLER} d1 migrations apply DB --env development --remote`,
    "        env:",
    ...CREDENTIALS,
    `${WRANGLER} deploy --env development --var "APP_VERSION:\${GITHUB_SHA::7}"`,
    "        env:",
    ...CREDENTIALS,
    '      - run: pnpm smoke "$APP_URL" development',
    "        env:",
    "          APP_URL: ${{ vars.DEVELOPMENT_URL }}",
  ]);
});

test("rilis production: diperiksa, diperiksa lagi, titik pemulihan, migration, aplikasi", () => {
  assert.deepEqual(production.jobs.verify, [
    "    name: Periksa syarat rilis",
    PRODUCTION_GATE,
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 5",
    ...READ_ONLY,
    "    steps:",
    ...CHECK_RELEASE,
  ]);
  assert.deepEqual(production.jobs.deploy, [
    "    name: Rilis ke production",
    "    needs: verify",
    PRODUCTION_GATE,
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 15",
    "    environment: production",
    ...READ_ONLY,
    "    steps:",
    ...CHECK_RELEASE,
    CHECKOUT,
    "        with:",
    "          ref: ${{ inputs.commit }}",
    ...SETUP,
    "      - run: pnpm install --frozen-lockfile",
    "      - run: pnpm build",
    "      - name: Catat titik pemulihan D1",
    "        run: pnpm --filter @cic/api exec wrangler --config wrangler.jsonc d1 time-travel info DB --env production",
    "        env:",
    ...CREDENTIALS,
    `${WRANGLER} d1 migrations apply DB --env production --remote`,
    "        env:",
    ...CREDENTIALS,
    `${WRANGLER} deploy --env production --var "APP_VERSION:\${COMMIT::7}"`,
    "        env:",
    "          COMMIT: ${{ inputs.commit }}",
    ...CREDENTIALS,
    '      - run: pnpm smoke "$APP_URL" production',
    "        env:",
    "          APP_URL: ${{ vars.PRODUCTION_URL }}",
  ]);
});
