// Menolak pemasangan bila wrangler.jsonc di commit ini belum lengkap atau lingkungannya tercampur.
// Dipanggil CI sebelum langkah yang memakai kredensial: node scripts/check-target.mjs development
import { readdirSync, readFileSync } from "node:fs";
import { parseConfig, targetProblems } from "./deploy-config.mjs";

const name = process.argv[2] ?? "";
const folder = new URL("../apps/api/", import.meta.url);
const config = parseConfig(readFileSync(new URL("wrangler.jsonc", folder), "utf8"));
const problems = targetProblems(config, name, readdirSync(folder));
for (const problem of problems) console.log(`::error::${problem}`);
if (problems.length === 0) console.log(`Tujuan ${name} benar.`);
process.exit(problems.length > 0 ? 1 : 0);
