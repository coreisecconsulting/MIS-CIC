import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CONFIRMATION, releaseProblems } from "./check-release.mjs";
import {
  isolationProblems,
  LEGACY_DATABASE,
  parseConfig,
  targetProblems,
} from "./deploy-config.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const current = () => parseConfig(read("apps/api/wrangler.jsonc"));
const DEVELOPMENT_ID = "66666666-7777-4888-8999-aaaaaaaaaaaa";
const PRODUCTION_ID = "11111111-2222-4333-8444-555555555555";
/** Konfigurasi sekarang dengan ID contoh, supaya syarat lain bisa diuji sendiri. */
const complete = () => {
  const config = current();
  config.env.development.d1_databases[0].database_id = DEVELOPMENT_ID;
  config.env.production.d1_databases[0].database_id = PRODUCTION_ID;
  return config;
};
const changed = (change) => {
  const config = complete();
  change(config.env, config);
  return config;
};

test("wrangler.jsonc: development, production, dan lokal terpisah", () => {
  assert.deepEqual(isolationProblems(current()), []);
  assert.ok(!JSON.stringify(current()).includes(LEGACY_DATABASE));
});

test("tujuan: diterima bila lengkap, ditolak bila ID-nya kosong, salah bentuk, atau tidak dikenal", () => {
  for (const name of ["development", "production"]) {
    assert.deepEqual(targetProblems(complete(), name), []);
    for (const id of [undefined, "", "local", "BELUM_DIISI_DEVELOPMENT", `${PRODUCTION_ID} `]) {
      const config = complete();
      config.env[name].d1_databases[0].database_id = id;
      assert.notDeepEqual(targetProblems(config, name), [], `${name}: ${id}`);
    }
  }
  for (const name of ["", "local", "constructor"])
    assert.notDeepEqual(targetProblems(complete(), name), []);
});

const mixups = {
  "database sama": (env) => {
    env.production.d1_databases[0].database_id = env.development.d1_databases[0].database_id;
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
  "bawaan menunjuk database sungguhan": (_, config) => {
    config.d1_databases[0].database_id = PRODUCTION_ID;
  },
};
for (const [name, change] of Object.entries(mixups))
  test(`ditolak: ${name}`, () => assert.notDeepEqual(isolationProblems(changed(change)), []));

const release = (change = {}) => ({
  sha: "a".repeat(40),
  ref: "refs/heads/main",
  gate: "true",
  confirmation: CONFIRMATION,
  isOnMain: true,
  hasPassedCi: true,
  hasReviewers: true,
  config: complete(),
  ...change,
});

test("rilis: diterima hanya bila semua syarat terpenuhi", () => {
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
  "tanpa persetujuan": { hasReviewers: false },
  "konfigurasi tidak terbaca": { config: null },
  "ID production belum diisi": {
    config: changed((env) => {
      env.production.d1_databases[0].database_id = "BELUM_DIISI_PRODUCTION";
    }),
  },
  "database development dipakai production": { config: changed(mixups["database sama"]) },
};
for (const [name, change] of Object.entries(refusals))
  test(`rilis ditolak: ${name}`, () => assert.notDeepEqual(releaseProblems(release(change)), []));

const ci = read(".github/workflows/ci.yml");
const production = read(".github/workflows/deploy-production.yml");
/** Potongan satu langkah, dimulai dari `      - `. */
const steps = (workflow) => workflow.split(/\n(?= {6}- )/).slice(1);

test("workflow production hanya bisa dijalankan dengan tangan dan lewat persetujuan", () => {
  const triggers = production.slice(
    production.indexOf("\non:"),
    production.indexOf("\npermissions:"),
  );
  assert.match(triggers, /workflow_dispatch:/);
  assert.doesNotMatch(
    triggers,
    /\b(push|pull_request|schedule|workflow_run|workflow_call|release):/,
  );
  assert.match(production, /needs: verify/);
  assert.match(production, /environment: production\n/);
  assert.equal(
    production.match(/vars\.DEPLOY_PRODUCTION == 'true' && github\.ref == 'refs\/heads\/main'/g)
      ?.length,
    2,
  );
  assert.doesNotMatch(production, /--env development|DEVELOPMENT_URL/);
  // Titik pemulihan dicatat sebelum migration, dan migration sebelum aplikasi.
  const order = ["time-travel info", "migrations apply", "wrangler deploy", "pnpm smoke"];
  const positions = order.map((text) => production.indexOf(text));
  assert.ok(
    positions.every((at, index) => at > (positions[index - 1] ?? 0)),
    String(positions),
  );
});

test("CI hanya memasang development, dan hanya dari branch development", () => {
  assert.doesNotMatch(ci, /--env production|environment: production|PRODUCTION/);
  assert.match(
    ci,
    /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/development' && vars\.DEPLOY_DEVELOPMENT == 'true'/,
  );
  assert.match(ci, /environment: development\n/);
  assert.match(ci, /needs: \[static, test\]/);
  // Tujuannya diperiksa sebelum database disentuh.
  const checked = ci.indexOf("run: node scripts/check-target.mjs development\n");
  assert.ok(checked > 0 && checked < ci.indexOf("secrets."));
  assert.match(ci, /pnpm smoke "\$APP_URL" development/);
});

test("kredensial Cloudflare hanya sampai ke langkah Wrangler, dan isian tidak masuk ke shell", () => {
  for (const workflow of [ci, production]) {
    for (const step of steps(workflow))
      if (step.includes("secrets.")) assert.match(step, /exec wrangler /);
    assert.doesNotMatch(workflow.split("\njobs:")[0], /secrets\./);
    for (const [, command] of workflow.matchAll(/run: (.*)/g))
      assert.doesNotMatch(command, /\$\{\{/, command);
  }
});
