import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import {
  commandProblem,
  duplicateMigrationNumbers,
  isWorkBranch,
  ownerAreas,
  pullRequestProblems,
  pushProblems,
  RECOVERY_262,
} from "./branch-rules.mjs";

const FEATURE = "feature/data-konsultan";
const NONE = "0".repeat(40);

test("nama branch", () => {
  for (const name of [FEATURE, "fix/login", "feature/tahap-2"]) assert.ok(isWorkBranch(name), name);
  for (const name of ["main", "data-konsultan", "feature/", "feature/Data Baru", "feature/a--b"]) {
    assert.ok(!isWorkBranch(name), name);
  }
});

const allowed = [
  "git status && git diff",
  "git fetch origin",
  "git switch development && git pull --ff-only",
  `git switch --create ${FEATURE} origin/development`,
  `git checkout -b ${FEATURE} origin/development`,
  "git branch --show-current",
  "git branch",
  'git commit -m "feat: jangan push --force ke main"',
  'git commit -am "feat: tambah nama"',
  "git merge origin/development",
  `git push --set-upstream origin ${FEATURE}`,
  "git push -u origin HEAD",
  "git push",
  "git log main..development",
  `gh pr create --base development --title "x"`,
  "gh pr view",
  "pnpm --filter @cic/api exec wrangler d1 migrations apply DB --local",
  "echo git",
];
for (const command of allowed) {
  test(`boleh: ${command}`, () => assert.equal(commandProblem(command, FEATURE), null));
}

const blocked = [
  "git push origin main",
  "git push origin development",
  "git push origin HEAD:development",
  `git push origin ${FEATURE}:refs/heads/main`,
  "pnpm check && git push origin main",
  "git -C . push origin main",
  "git push --force",
  "git push -uf origin HEAD",
  "git push --force-with-lease=x origin HEAD",
  `git push origin +${FEATURE}`,
  "git push origin --delete development",
  "git push origin :main",
  "git push --no-verify",
  "git commit --no-verify -m x",
  "git commit -nm x",
  "LEFTHOOK=0 git push",
  "git config core.hooksPath /dev/null",
  "git -c core.hooksPath=/dev/null push",
  "git switch -c feature/baru",
  "git switch -c feature/baru main",
  "git checkout -b coba origin/development",
  "git branch feature/baru",
  "gh pr merge 3 --squash",
  "gh api -X PUT repos/a/b/pulls/3/merge",
  "gh pr create --base main",
  "gh pr create --title x",
  "pnpm --filter @cic/api exec wrangler deploy",
  "npx wrangler d1 execute DB --remote --command x",
];
for (const command of blocked) {
  test(`ditolak: ${command}`, () => assert.ok(commandProblem(command, FEATURE)));
}

// TD-24. Yang tidak dikenali ditolak; hanya yang lokal atau membaca metrik yang boleh.
const cloudAllowed = [
  "wrangler --version",
  "npx --no-install wrangler whoami",
  "npx wrangler types && tsc",
  "pnpm --filter @cic/api exec wrangler dev",
  "pnpm --filter @cic/api exec wrangler d1 execute DB --local --file ../../database/seeds/local.sql",
  'npx wrangler d1 execute DB --local --command "SELECT 1"',
  "npx wrangler d1 migrations apply DB \\\n  --local",
  "timeout 40 npx wrangler d1 insights core-isec-dev --timePeriod 1d --json",
  'npx wrangler d1 info core-isec-dev --config "$CONFIG"',
  "npx wrangler d1 migrations list DB --local=true",
  "grep -rn wrangler docs",
  "ls node_modules/.bin/wrangler",
  "git log --oneline -- apps/api/wrangler.jsonc",
  'git commit -m "docs: jelaskan wrangler d1 execute --remote"',
  'gh pr create --base development --title "fix: pagar wrangler deploy"',
  "curl -s https://developers.cloudflare.com/d1/",
];
for (const command of cloudAllowed) {
  test(`Cloudflare boleh: ${command}`, () => assert.equal(commandProblem(command, FEATURE), null));
}

const cloudBlocked = [
  // Bentuk yang lolos pada 26 Desember 2026: opsi dan perintahnya datang lewat fungsi pembungkus.
  'w(){ n=$1; shift; timeout 55 npx --no-install wrangler "$@" --config "$C"; }\nw a d1 execute DB --env development --remote --json --command "SELECT 1" &',
  'w(){ npx wrangler "$@"; }',
  "jalankan d1 execute DB --remote",
  "npx wrangler $PERINTAH",
  "npx wrangler d1 $PERINTAH",
  "npx wrangler d1 execute DB --local $OPSI",
  "npx wrangler @opsi",
  "npx wrangler %*",
  "W=wrangler; $W deploy",
  "W='npx wrangler'; $W deploy",
  '$w = "wrangler"; & $w deploy',
  "alias w=wrangler",
  "Set-Alias w wrangler",
  'bash -c "npx wrangler deploy"',
  "bash -lc 'npx wrangler d1 execute DB --remote'",
  'powershell -Command "npx wrangler deploy"',
  'eval "wrangler deploy"',
  'echo "$(npx wrangler d1 execute DB --remote)"',
  "echo `npx wrangler deploy`",
  "npx wrangler d1 execute DB \\\n  --remote --command x",
  "npx wrangler d1 execute DB `\n  --remote --command x",
  "npx wrangler@4 deploy",
  "npx wrangler@latest d1 execute DB --remote",
  "node node_modules/wrangler/bin/wrangler.js deploy",
  '& "C:\\tools\\wrangler.cmd" deploy',
  "npx wrangler d1 execute DB --remote=true",
  "npx wrangler d1 execute DB --local --remote",
  "npx wrangler d1 execute DB --local=false",
  "npx wrangler d1 execute DB --local false --command x",
  "npx wrangler d1 execute DB --command x",
  "npx wrangler d1 migrations apply DB",
  "npx wrangler --config wrangler.jsonc d1 migrations apply DB --env production",
  "npx wrangler d1 time-travel restore DB --bookmark x",
  "npx wrangler d1 time-travel info DB",
  "npx wrangler d1 export DB --output x.sql",
  "npx wrangler d1 delete DB",
  "npx wrangler dev --remote",
  "npx wrangler publish",
  "npx wrangler rollback",
  "npx wrangler secret put X",
  "npx cf d1 list",
  "curl -X POST https://api.cloudflare.com/client/v4/accounts/x/d1/database/y/query",
  "echo don't; npx wrangler deploy",
];
for (const command of cloudBlocked) {
  test(`Cloudflare ditolak: ${command}`, () => assert.ok(commandProblem(command, FEATURE)));
}

// Setiap pembungkus diuji berpasangan: isi yang sama boleh bila lokal, ditolak bila tidak.
const REMOTE = "wrangler d1 execute DB --remote --command x";
const LOCAL = "wrangler d1 execute DB --local --command x";
const CONFLICT = "wrangler d1 execute DB --local --remote --command x";
const list = (command, quote = "'") =>
  command
    .split(" ")
    .map((word) => `${quote}${word}${quote}`)
    .join(",");
const argumentsOf = (command) => command.replace("wrangler ", "");
const wrappers = {
  "npm exec --call": (command) => `npm exec --call "${command}"`,
  "npm exec --call=": (command) => `npm.cmd exec --call="${command}"`,
  "npm exec -c": (command) => `npm exec -c '${command}'`,
  "npx -c": (command) => `npx -c "${command}"`,
  "npm x -c": (command) => `npm x -c "${command}"`,
  "pnpm -c exec": (command) => `pnpm -c exec "${command}"`,
  "npm exec --package": (command) => `npm exec --package wrangler -- ${command}`,
  "bash -c": (command) => `bash -c "${command}"`,
  "pwsh -Command": (command) => `pwsh -NoProfile -Command "${command}"`,
  "Start-Process, satu string": (command) =>
    `Start-Process wrangler -ArgumentList "${argumentsOf(command)}"`,
  "Start-Process, bernama": (command) =>
    `Start-Process -FilePath ".\\folder spasi\\wrangler.cmd" -ArgumentList "${argumentsOf(command)}" -Wait`,
  "Start-Process, posisional": (command) => `Start-Process npx "${command}"`,
  "Start-Process npx, satu string": (command) => `Start-Process npx -ArgumentList "${command}"`,
  "Start-Process, daftar": (command) => `Start-Process npx -ArgumentList ${list(command)}`,
  "Start-Process, daftar berspasi": (command) =>
    `Start-Process npx -ArgumentList ${list(command, '"').replaceAll(",", ", ")} -NoNewWindow`,
  "Start-Process, array": (command) =>
    `Start-Process -WindowStyle Hidden -FilePath npx -ArgumentList @(${list(command)}) -Wait`,
  "Start-Process, titik dua": (command) => `saps npx -ArgumentList:"${command}"`,
  "Start-Process, hasil disimpan": (command) =>
    `$p = Start-Process npx -ArgumentList "${command}" -PassThru`,
  "Start-Process, disimpan tanpa spasi": (command) =>
    `$p=Start-Process npx -ArgumentList "${command}" -PassThru`,
  "Start-Process, dibuang ke $null": (command) => `$null = Start-Process npx "${command}"`,
  "Start-Process, variabel berkurung": (command) =>
    `\${p} = Start-Process npx -ArgumentList ${list(command)}`,
  "Start-Process, variabel bertipe dan berantai": (command) =>
    `[object]$a = $script:b = Start-Process wrangler -ArgumentList "${argumentsOf(command)}"`,
  "Start-Process, nama modul lengkap": (command) =>
    `Microsoft.PowerShell.Management\\Start-Process npx -ArgumentList "${command}"`,
  "Start-Process, modul dan variabel": (command) =>
    `$p = Microsoft.PowerShell.Management\\Start-Process npx "${command}" -Wait`,
  "Start-Process, shell bersarang": (command) =>
    `Start-Process powershell -ArgumentList "-Command ${command}"`,
};
for (const [name, wrap] of Object.entries(wrappers)) {
  test(`pembungkus ${name}`, () => {
    assert.equal(commandProblem(wrap(LOCAL), FEATURE), null, wrap(LOCAL));
    assert.equal(commandProblem(wrap("wrangler d1 info DB"), FEATURE), null, wrap("info"));
    for (const command of [REMOTE, CONFLICT, "wrangler deploy", "wrangler d1 execute DB"]) {
      assert.ok(commandProblem(wrap(command), FEATURE), wrap(command));
    }
  });
}

test("teks yang hanya dicetak boleh, yang dijalankan tidak", () => {
  for (const printer of ["echo", "Write-Output", "Write-Host", "printf '%s'"]) {
    for (const command of [REMOTE, "wrangler deploy", `npm exec --call '${REMOTE}'`]) {
      assert.equal(commandProblem(`${printer} ${command}`, FEATURE), null, `${printer} ${command}`);
    }
    assert.equal(commandProblem(`${printer} "${REMOTE}"`, FEATURE), null);
    assert.ok(commandProblem(`${printer} selesai; ${REMOTE}`, FEATURE));
    assert.ok(commandProblem(`${printer} "${REMOTE}" | bash`, FEATURE));
    assert.ok(commandProblem(`${printer} "$(${REMOTE})"`, FEATURE));
  }
  assert.ok(commandProblem(`Write-Output "${REMOTE}" | iex`, FEATURE));
  assert.ok(commandProblem(`Write-Output (npx ${REMOTE})`, FEATURE));
});

test("operasi lokal tetap jalan walau SQL-nya memuat tanda baca", () => {
  for (const command of [
    `npm exec --call '"./node_modules/.bin/wrangler" d1 execute DB --local --command "SELECT 1;"'`,
    `Start-Process wrangler -ArgumentList 'd1 execute DB --local --command "SELECT 1, 2;"'`,
    'wrangler d1 execute DB --local --command "SELECT 1 /* --remote */"',
    'pnpm exec wrangler --config "config test.jsonc" d1 execute DB --command "SELECT 1;" --local',
    "wrangler d1 info --help",
    "pnpm db:prepare:local",
    "pnpm start",
  ]) {
    assert.equal(commandProblem(command, FEATURE), null, command);
  }
  for (const option of ["--env-file x", "--cwd apps/api", "--env production"]) {
    assert.ok(commandProblem(`wrangler ${option} deploy`, FEATURE), option);
  }
});

test("branch utama hanya untuk membaca", () => {
  assert.ok(commandProblem("git push", "development"));
  assert.ok(commandProblem("git commit -m x", "main"));
  assert.ok(commandProblem("git merge feature/x", "development"));
  assert.equal(commandProblem("git merge --ff-only origin/development", "development"), null);
});

test("push dari terminal", () => {
  const push = (ref, local = "a", remote = NONE, ancestor = true) =>
    pushProblems([`refs/heads/x ${local} refs/heads/${ref} ${remote}`], () => ancestor).length;
  assert.equal(push(FEATURE), 0);
  assert.equal(push(FEATURE, "b", "a", true), 0);
  assert.equal(push(FEATURE, "b", "a", false), 1);
  assert.equal(push("main"), 1);
  assert.equal(push("development", NONE, "a"), 1);
  assert.equal(push("coba-coba"), 1);
  assert.equal(pushProblems(["refs/tags/v1 a refs/tags/v1 b", ""], () => false).length, 0);
});

test("Pull Request", () => {
  const check = (base, head, changes = []) => pullRequestProblems({ base, head, changes }).length;
  assert.equal(check("development", FEATURE), 0);
  assert.equal(check("development", "dependabot/npm/hono"), 0);
  assert.equal(check("main", "development"), 0);
  assert.equal(check("main", "fix/login"), 0);
  assert.equal(check("main", FEATURE), 1);
  assert.equal(check("development", "coba"), 1);
  assert.equal(check("feature/lain", FEATURE), 1);
  const migration = (status) => [{ status, path: "database/migrations/0002_x.sql" }];
  assert.equal(check("development", FEATURE, migration("A")), 0);
  assert.equal(check("development", FEATURE, migration("M")), 1);
});

test("nomor migration ganda ketahuan", () => {
  assert.deepEqual(duplicateMigrationNumbers(["0001_a.sql", "0002_b.sql", "README.md"]), []);
  for (const twin of ["0002_c.sql", "002_c.sql"]) {
    assert.deepEqual(duplicateMigrationNumbers(["0001_a.sql", "0002_b.sql", twin]), [
      ["0002_b.sql", twin],
    ]);
  }
});

// Di CI berjalan pada hasil gabungan Pull Request, dan sekali lagi sesudah masuk development.
test("migration di repository tidak bernomor ganda", () => {
  const files = readdirSync(new URL("../database/migrations", import.meta.url));
  assert.ok(files.some((file) => file.endsWith(".sql")));
  const message = "Ganti nomor migration yang belum digabung dengan nomor berikutnya.";
  assert.deepEqual(duplicateMigrationNumbers(files), [], message);
});

test("area yang perlu perhatian pemilik", () => {
  const areas = (path) => ownerAreas([{ status: "M", path }]);
  assert.deepEqual(areas("apps/web/src/features/klien/Page.tsx"), []);
  assert.deepEqual(areas("apps/web/package.json"), ["dependency"]);
  assert.deepEqual(areas("apps/api/src/platform/http/validate.ts"), ["fondasi API"]);
});

/** PR pemulihan #262 yang sah. Setiap test di bawah mengubah satu hal. */
const [M16, M17] = RECOVERY_262.deleted;
const removed = (...paths) => paths.map((path) => ({ status: "D", path }));
const recovery = {
  base: "main",
  baseSha: RECOVERY_262.baseSha,
  head: RECOVERY_262.head,
  changes: [...removed(M16, M17), { status: "M", path: "scripts/check-pr.mjs" }],
  differing: RECOVERY_262.differing,
};

test("pemulihan #262 boleh menghapus tepat 0016 dan 0017", () => {
  assert.deepEqual(pullRequestProblems(recovery), []);
});

const M15 = "database/migrations/0015_consultation_requests.sql";
const M18 = "database/migrations/0018_service_master.sql";
const unrelated = {
  "branch lain": { head: "fix/hapus-migration" },
  "branch development": { head: "development" },
  "tujuan development": { base: "development" },
  "main sudah bergerak, termasuk sesudah PR ini digabung": { baseSha: "a".repeat(40) },
  "ujung main tidak terbaca": { baseSha: undefined },
  "menghapus 0015 juga": { changes: removed(M15, M16, M17) },
  "menghapus 0018 juga": { changes: removed(M16, M17, M18) },
  "hanya menghapus 0016": { changes: removed(M16) },
  "hanya menghapus 0017": { changes: removed(M17) },
  "menghapus migration lain saja": { changes: removed(M15) },
  "mengubah isi 0016": { changes: [{ status: "M", path: M16 }, ...removed(M17)] },
  "mengubah 0015 juga": { changes: [{ status: "M", path: M15 }, ...removed(M16, M17)] },
  "berkas aplikasi berbeda dari baf49f9": {
    differing: [...RECOVERY_262.differing, "apps/api/src/app.ts"],
  },
  "migration baru di luar baf49f9": { differing: [M18] },
  "perbandingan dengan baf49f9 tidak ada": { differing: undefined },
};
for (const [name, change] of Object.entries(unrelated))
  test(`pengecualian #262 tidak berlaku: ${name}`, () => {
    const pull = { ...recovery, ...change };
    const touched = pull.changes.filter(
      ({ status, path }) => path.startsWith("database/migrations/") && status !== "A",
    );
    const refused = pullRequestProblems(pull).filter((text) => text.includes("sudah pernah"));
    assert.ok(touched.length > 0);
    assert.equal(refused.length, touched.length);
  });
