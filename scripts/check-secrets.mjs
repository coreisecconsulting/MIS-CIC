// Menolak commit yang berisi pola secret umum. Ini pagar sederhana, bukan pengganti ketelitian.
import { existsSync, readFileSync } from "node:fs";

const patterns = [
  ["private key", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ["Google client secret", /GOCSPX-[\w-]{20,}/],
  ["Google API key", /AIza[\w-]{35}/],
  ["Google refresh token", /1\/\/0[\w-]{30,}/],
  ["GitHub token", /gh[pousr]_\w{36,}|github_pat_\w{40,}/],
];

let found = false;
for (const file of process.argv.slice(2)) {
  if (/(^|[\\/])\.dev\.vars(?!\.example)/.test(file) || /(^|[\\/])\.env(?!\.example)/.test(file)) {
    console.error(`${file}: file secret tidak boleh di-commit.`);
    found = true;
    continue;
  }
  if (!existsSync(file)) continue;
  const content = readFileSync(file, "utf8");
  for (const [name, pattern] of patterns) {
    if (pattern.test(content)) {
      console.error(`${file}: terlihat seperti ${name}.`);
      found = true;
    }
  }
}
process.exit(found ? 1 : 0);
