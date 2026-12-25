// Menolak pemasangan bila wrangler.jsonc di commit ini belum lengkap atau lingkungannya tercampur.
// Dipanggil CI sebelum langkah yang memakai kredensial: node scripts/check-target.mjs development
import { readFileSync } from "node:fs";
import { parseConfig, targetProblems } from "./deploy-config.mjs";

const name = process.argv[2] ?? "";
const file = new URL("../apps/api/wrangler.jsonc", import.meta.url);
const problems = targetProblems(parseConfig(readFileSync(file, "utf8")), name);
for (const problem of problems) console.log(`::error::${problem}`);
if (problems.length === 0) console.log(`Tujuan ${name} benar.`);
process.exit(problems.length > 0 ? 1 : 0);
