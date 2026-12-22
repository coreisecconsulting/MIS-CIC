import assert from "node:assert/strict";
import { test } from "node:test";
import {
  commandProblem,
  isWorkBranch,
  ownerAreas,
  pullRequestProblems,
  pushProblems,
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

test("area yang perlu perhatian pemilik", () => {
  const areas = (path) => ownerAreas([{ status: "M", path }]);
  assert.deepEqual(areas("apps/web/src/features/klien/Page.tsx"), []);
  assert.deepEqual(areas("apps/web/package.json"), ["dependency"]);
  assert.deepEqual(areas("apps/api/src/platform/http/validate.ts"), ["fondasi API"]);
});
