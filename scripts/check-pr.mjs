// Dipanggil CI pada setiap Pull Request.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { ownerAreas, pullRequestProblems, RECOVERY_262 } from "./branch-rules.mjs";

const { BASE_REF: base = "", HEAD_REF: head = "", GITHUB_STEP_SUMMARY: summary } = process.env;

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);

// Nama lama dan baru dihitung sebagai hapus dan tambah.
const changes = git("diff", "--name-status", "--no-renames", `origin/${base}...HEAD`).map(
  (line) => {
    const [status, path] = line.split("\t");
    return { status, path };
  },
);

const areas = ownerAreas(changes);
if (areas.length > 0) {
  const message = `Perlu diperiksa teliti oleh pemilik proyek: ${areas.join(", ")}.`;
  console.log(`::notice::${message}`);
  if (summary) appendFileSync(summary, `${message}\n`);
}

const [baseSha] = git("rev-parse", `origin/${base}`);
const differing =
  head === RECOVERY_262.head
    ? git("diff", "--name-only", "--no-renames", RECOVERY_262.source, "HEAD")
    : undefined;
const problems = pullRequestProblems({ base, baseSha, head, changes, differing });
for (const problem of problems) console.log(`::error::${problem}`);
process.exit(problems.length > 0 ? 1 : 0);
