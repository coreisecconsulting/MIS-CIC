// Menolak perintah Claude yang melanggar aturan kolaborasi, sebelum dijalankan.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { commandProblem } from "../../scripts/branch-rules.mjs";

function currentBranch() {
  try {
    return execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
const problem = commandProblem(input?.command ?? "", currentBranch());
if (problem) {
  console.error(`${problem} Jelaskan hal ini kepada pengguna, dan jangan mencari jalan lain.`);
  process.exit(2);
}
