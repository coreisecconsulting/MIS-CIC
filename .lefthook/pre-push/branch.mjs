import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pushProblems } from "../../scripts/branch-rules.mjs";

const isAncestor = (older, newer) =>
  spawnSync("git", ["merge-base", "--is-ancestor", older, newer]).status === 0;

const problems = pushProblems(readFileSync(0, "utf8").split("\n"), isAncestor);
for (const problem of problems) console.error(problem);
process.exit(problems.length > 0 ? 1 : 0);
