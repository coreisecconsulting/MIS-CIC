import { execFileSync } from "node:child_process";
import { isProtected } from "../../scripts/branch-rules.mjs";

const branch = execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
if (isProtected(branch)) {
  console.error(
    `Commit langsung di ${branch} tidak diizinkan. Buat branch fitur dari origin/development.`,
  );
  process.exit(1);
}
