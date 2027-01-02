// Satu sumber aturan kolaborasi. Dipakai git hook, pagar Claude, dan CI.
// Penjelasannya ada di docs/05-development/GIT_WORKFLOW.md.

const PROTECTED = new Set(["main", "development"]);
const WORK_BRANCH = /^(feature|fix)\/[a-z0-9]+(-[a-z0-9]+)*$/;

export const isProtected = (branch) => PROTECTED.has(branch);
export const isWorkBranch = (branch) => WORK_BRANCH.test(branch);

const NAME_HELP =
  "Pakai nama seperti feature/data-konsultan: huruf kecil, angka, dan tanda hubung.";
const stripRef = (ref) => ref.replace(/^refs\/heads\//, "");

/**
 * Baris dari git: `<ref lokal> <sha lokal> <ref remote> <sha remote>`.
 * `isAncestor(lama, baru)` benar bila push hanya menambah commit.
 */
export function pushProblems(lines, isAncestor) {
  const problems = [];
  for (const line of lines.filter(Boolean)) {
    const [, localSha, remoteRef, remoteSha] = line.split(" ");
    if (!remoteRef.startsWith("refs/heads/")) continue;
    const branch = stripRef(remoteRef);
    const deleted = /^0+$/.test(localSha);
    if (isProtected(branch)) {
      problems.push(
        `Push langsung ke ${branch} tidak diizinkan. Buat Pull Request ke development.`,
      );
    } else if (!deleted && !isWorkBranch(branch)) {
      problems.push(`Nama branch "${branch}" tidak sesuai. ${NAME_HELP}`);
    } else if (!deleted && !/^0+$/.test(remoteSha) && !isAncestor(remoteSha, localSha)) {
      problems.push(
        `Force push ke ${branch} tidak diizinkan. Ambil dulu isi branch itu dari GitHub.`,
      );
    }
  }
  return problems;
}

/**
 * Sekali pakai: mengembalikan main ke baf49f9 sesudah #262 terbawa tanpa sengaja. Kuncinya ujung main
 * saat itu, jadi pengecualian ini mati begitu PR pemulihannya digabung. Dihapus sebelum promosi
 * berikutnya; caranya di docs/04-infrastructure/DEPLOYMENT_STRATEGY.md bagian 2.
 */
export const RECOVERY_262 = {
  head: "fix/rilis-pendaftaran-terbuka",
  baseSha: "bc4c235311cc58bb4773ba37d1caf803ea39e381",
  source: "baf49f90c7e8aab67facc3d36b4f6aa4889d8abc",
  deleted: [
    "database/migrations/0016_consultation_request_list_access.sql",
    "database/migrations/0017_consultant_schedules.sql",
  ],
  /** Satu-satunya berkas yang boleh berbeda dari `source`. */
  differing: [
    "apps/api/test/production-policy.integration.test.ts",
    "docs/04-infrastructure/DEPLOYMENT_STRATEGY.md",
    "docs/04-infrastructure/PRODUCTION_RUNBOOK.md",
    "docs/06-planning/EARLY_OPERATIONAL_RELEASE.md",
    "scripts/branch-rules.mjs",
    "scripts/branch-rules.test.mjs",
    "scripts/check-pr.mjs",
    "scripts/production-policy.mjs",
    "scripts/version-change.test.mjs",
  ],
};

/** `differing`: berkas yang berbeda antara `source` dan hasil PR. Tanpa itu, jawabannya tidak. */
function isRecovery262({ base, baseSha, head, changes, differing }) {
  const migrations = changes.filter(
    ({ status, path }) => path.startsWith("database/migrations/") && status !== "A",
  );
  return (
    base === "main" &&
    baseSha === RECOVERY_262.baseSha &&
    head === RECOVERY_262.head &&
    migrations.every(({ status }) => status === "D") &&
    migrations.map(({ path }) => path).join() === RECOVERY_262.deleted.join() &&
    Array.isArray(differing) &&
    differing.every((path) => RECOVERY_262.differing.includes(path))
  );
}

/** `changes` berisi `{ status, path }` dari `git diff --name-status`. */
export function pullRequestProblems({ base, baseSha, head, changes, differing }) {
  const problems = [];
  const isRecovery = isRecovery262({ base, baseSha, head, changes, differing });
  if (base === "main" && head !== "development" && !head.startsWith("fix/")) {
    problems.push("Pull Request ke main hanya dari development, atau fix/* untuk keadaan darurat.");
  }
  if (base === "development" && !isWorkBranch(head) && !/^(main$|dependabot\/)/.test(head)) {
    problems.push(`Nama branch "${head}" tidak sesuai. ${NAME_HELP}`);
  }
  if (!isProtected(base)) problems.push("Pull Request harus ditujukan ke development.");
  for (const { status, path } of changes) {
    if (path.startsWith("database/migrations/") && status !== "A" && !isRecovery) {
      problems.push(`${path} sudah pernah diterapkan. Buat file migration baru.`);
    }
  }
  return problems;
}

/** Dua branch bisa memakai nomor yang sama tanpa konflik di Git, karena nama filenya berbeda. */
export function duplicateMigrationNumbers(files) {
  const byNumber = new Map();
  for (const file of files) {
    const digits = /^(\d+)_.*\.sql$/.exec(file)?.[1];
    if (!digits) continue;
    const number = Number(digits);
    byNumber.set(number, [...(byNumber.get(number) ?? []), file]);
  }
  return [...byNumber.values()].filter((names) => names.length > 1);
}

const OWNER_AREAS = [
  [/^database\/migrations\//, "database"],
  [/^apps\/api\/src\/(kernel|platform|config)\//, "fondasi API"],
  [/^apps\/api\/src\/modules\/identity\/|^apps\/web\/src\/session\//, "login dan hak akses"],
  [/^apps\/api\/test\/access\.integration\.test\.ts$/, "daftar route publik"],
  [/^packages\/contracts\/src\/permissions\.ts$/, "daftar izin"],
  [/(^|\/)package\.json$|^pnpm-(lock|workspace)\.yaml$/, "dependency"],
  [
    /^(\.claude|\.github|\.lefthook|scripts)\/|^(CLAUDE\.md|lefthook\.yml|biome\.json|\.dependency-cruiser\.cjs)$/,
    "aturan kerja",
  ],
  [/wrangler\.jsonc$/, "konfigurasi Cloudflare"],
];

/** Perubahan yang harus diperiksa pemilik proyek dengan lebih teliti. */
export function ownerAreas(changes) {
  const areas = new Set();
  for (const { path } of changes) {
    for (const [pattern, name] of OWNER_AREAS) if (pattern.test(path)) areas.add(name);
  }
  return [...areas];
}

/** Memecah perintah shell menjadi bagian dan kata, dengan menghormati tanda kutip. */
function parseCommands(text) {
  const commands = [[]];
  let word = "";
  let started = false;
  let quote = "";
  const endWord = () => {
    if (started) commands.at(-1).push(word);
    word = "";
    started = false;
  };
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      started = true;
    } else if (/[;&|\n(){}]/.test(char)) {
      endWord();
      commands.push([]);
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word += char;
      started = true;
    }
  }
  endWord();
  return commands.filter((words) => words.length > 0);
}

const OWNER_ONLY = "Hanya pemilik proyek yang melakukannya, langsung dari terminal atau GitHub.";

function gitProblem(args, currentBranch) {
  const [action, ...rest] = args;
  const flags = rest.filter((arg) => arg.startsWith("-"));
  const names = rest.filter((arg) => !arg.startsWith("-"));
  const has = (...wanted) => flags.some((flag) => wanted.includes(flag.split("=")[0]));

  if (has("--no-verify")) return "Pemeriksaan sebelum commit dan push tidak boleh dilewati.";
  if (action === "config" && /hookspath/i.test(rest.join(" "))) {
    return "Pemeriksaan sebelum commit dan push tidak boleh dimatikan.";
  }

  if (action === "push") {
    if (
      has("--force", "--force-with-lease", "--force-if-includes", "--mirror", "--all", "--delete")
    ) {
      return "Force push, push semua branch, dan menghapus branch di GitHub tidak diizinkan.";
    }
    if (flags.some((flag) => /^-[a-z]*[fd]/.test(flag))) {
      return "Force push dan menghapus branch di GitHub tidak diizinkan.";
    }
    const refs = names.slice(1);
    if (refs.some((ref) => /^[+:]/.test(ref))) {
      return "Force push dan menghapus branch di GitHub tidak diizinkan.";
    }
    const targets = (refs.length > 0 ? refs : ["HEAD"])
      .map((ref) => stripRef(ref.split(":").at(-1)))
      .map((ref) => (ref === "HEAD" ? currentBranch : ref));
    const target = targets.find(isProtected);
    return target
      ? `Push langsung ke ${target} tidak diizinkan. Push branch fitur, lalu buat Pull Request ke development.`
      : null;
  }

  if (action === "commit" && flags.some((flag) => /^-[a-ln-z]*n/.test(flag))) {
    return "Pemeriksaan sebelum commit tidak boleh dilewati.";
  }
  if (["commit", "merge", "rebase", "cherry-pick", "revert"].includes(action)) {
    return isProtected(currentBranch) && !has("--ff-only")
      ? `Anda sedang di ${currentBranch}. Buat branch fitur dulu dari origin/development.`
      : null;
  }

  const creates =
    (action === "switch" && has("-c", "-C", "--create", "--force-create")) ||
    (action === "checkout" && has("-b", "-B")) ||
    (action === "branch" && names.length > 0 && flags.length === 0);
  if (creates) {
    const [branch, start] = names;
    if (!isWorkBranch(branch ?? "")) return `Nama branch "${branch}" tidak sesuai. ${NAME_HELP}`;
    if (start !== "origin/development") {
      return `Branch baru harus dari development terbaru: git fetch origin, lalu git switch --create ${branch} origin/development`;
    }
  }
  return null;
}

function ghProblem(args) {
  const text = args.join(" ");
  if (/^pr merge\b/.test(text) || (args[0] === "api" && /\/merges?\b/.test(text))) {
    return `Menggabungkan Pull Request tidak dilakukan lewat Claude. ${OWNER_ONLY}`;
  }
  if (/^pr create\b/.test(text) && !/(--base|-B)[ =]development\b/.test(text)) {
    return "Pull Request harus ditujukan ke development: tambahkan --base development.";
  }
  return null;
}

const CLOUD = "wrangler";
const CLOUD_WORD = new RegExp(`(^|[\\\\/])${CLOUD}(\\.(exe|cmd|ps1|m?js))?(@\\S+)?$`, "i");
const CLOUD_VALUE = new RegExp(`^[^=\\s]+=(.*[\\s\\\\/])?${CLOUD}(\\.\\w+)?(@\\S+)?$`, "i");
const CLOUD_PROBLEM = `Deploy dan database di Cloudflare tidak diubah lewat Claude. ${OWNER_ONLY}`;
const CLOUD_UNCLEAR =
  "Tulis perintah Cloudflare langsung dan lengkap, tanpa variabel, alias, atau fungsi pembungkus, supaya bisa diperiksa.";
/** Hanya membaca atau mencetak teks, jadi nama programnya boleh disebut. */
const READERS =
  /^(echo|printf|cat|grep|rg|ls|which|where|head|tail|wc|sed|awk|get-content|select-string|get-command|test-path|write-output|write-host)$/i;
const SHELLS = /^(.*[\\/])?(bash|sh|zsh|cmd|powershell|pwsh|eval|iex|invoke-expression)(\.exe)?$/i;
/** Menjalankan paket. Dengan `-c` atau `--call`, isinya satu perintah utuh. */
const RUNNERS = /^(.*[\\/])?(npm|npx|pnpm|pnpx|yarn|bunx)(\.cmd|\.ps1|\.exe)?$/i;
/** Perintah yang hanya menyentuh komputer ini, atau hanya membaca akun dan metrik. */
const CLOUD_ALLOWED = /^(whoami|types|dev|d1 (info|insights|list|migrations create))( |$)/;
/** Boleh hanya bila `--local` ditulis: tanpa itu tujuannya bergantung pada bawaan alatnya. */
const CLOUD_LOCAL = /^d1 (execute|export|migrations (apply|list))( |$)/;
const EXPANSION = /^([$%@]|`)/;

/** Memisahkan argumen biasa dari opsi beserta nilainya. */
function positionals(args) {
  const isSwitch = /^(--(local|json|yes|help|version|no-[\w-]+)|-[yhv])$|=/;
  return args.filter(
    (arg, index) =>
      !arg.startsWith("-") &&
      !(args[index - 1]?.startsWith("-") && !isSwitch.test(args[index - 1])),
  );
}

/**
 * Daftar yang boleh, bukan daftar larangan: bentuk yang tidak dikenali ditolak (TD-24). Perintah di
 * dalam berkas skrip tidak terlihat dari sini, jadi izin login Cloudflare tetap harus dibatasi.
 */
function cloudProblem(words) {
  const first = firstOf(words);
  if (words.some((word) => /\bapi\.cloudflare\.com\b/i.test(word))) return CLOUD_PROBLEM;
  if (words.some((word) => !word.startsWith("-") && CLOUD_VALUE.test(word))) return CLOUD_UNCLEAR;
  // Fungsi atau skrip pembungkus: programnya tidak disebut, tetapi tujuannya sudah jelas.
  const isWrapped = words.includes("d1") && words.some((word) => /^--remote(=|$)/.test(word));
  if (isWrapped) return CLOUD_PROBLEM;

  const usesNewCli = words.findIndex(
    (word, index) =>
      /^cf(\.exe|\.cmd)?(@\S+)?$/i.test(word) &&
      (word === first ||
        /^(npx|bunx|exec|dlx)$/.test(words[index - 1]) ||
        words[index - 1] === "-y"),
  );
  if (usesNewCli !== -1) return CLOUD_PROBLEM;

  // `--package` menyebut paket yang diunduh, bukan program yang dijalankan.
  const program = words.findIndex(
    (word, index) => CLOUD_WORD.test(word) && !/^(-p|--package)$/.test(words[index - 1]),
  );
  if (program === -1) return null;
  const args = words.slice(program + 1);
  const isRemote = args.some(
    (arg, index) =>
      /^--(remote|no-local|preview)(=|$)|^--local=(?!true$)/.test(arg) ||
      (arg === "--local" && /^(false|0|no)$/i.test(args[index + 1] ?? "")),
  );
  if (isRemote) return CLOUD_PROBLEM;
  if (/^(git|gh)$/.test(first)) return null;
  if (words[program - 1] === "=" || /^(alias|set-alias|new-alias|sal|nal)$/i.test(first)) {
    return CLOUD_UNCLEAR;
  }
  const names = positionals(args);
  if (names.some((name) => EXPANSION.test(name))) return CLOUD_UNCLEAR;
  if (args.some((arg) => /^(--help|-h)$/.test(arg)) && !args.includes("--")) return null;
  const action = names.join(" ");
  if (action === "" || CLOUD_ALLOWED.test(action)) return null;
  return CLOUD_LOCAL.test(action) && args.some((arg) => /^--local(=true)?$/.test(arg))
    ? null
    : CLOUD_PROBLEM;
}

const firstOf = (words) => words.find((word) => !/^\w+=/.test(word)) ?? "";

/** Membuang awalan PowerShell `$nama =`, dengan atau tanpa spasi, juga yang berantai. */
function withoutAssignment(words) {
  const [first = "", second = ""] = words;
  // `${nama} =` sudah terpotong di kurungnya, jadi yang tersisa diawali tanda sama dengan.
  const isVariable = /^(\[[^\]]*\])?\$/.test(first);
  if (!isVariable && !/^\+?=/.test(first)) return words;
  const head = /=/.test(first) ? 0 : 1;
  if (head === 1 && !/^\+?=/.test(second)) return words;
  const value = words[head].replace(/^[^=]*=/, "");
  return withoutAssignment([...(value ? [value] : []), ...words.slice(head + 1)]);
}

/** Perintah `Start-Process` mulai dari namanya, atau null. Nama modulnya boleh ditulis lengkap. */
function startProcessIn(words) {
  const command = withoutAssignment(words);
  const start = command.indexOf(firstOf(command));
  return /^([\w.]+\\)?(start-process|saps|start)$/i.test(command[start] ?? "")
    ? command.slice(start)
    : null;
}

/**
 * Isi `Start-Process` disusun lagi menjadi satu perintah. Nama parameternya dibuang, dan nilai yang
 * bukan bagian perintahnya, misalnya `-WindowStyle`, ikut dibuang.
 */
function startedCommand(words) {
  const parts = [];
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index];
    const [, name = "", value] = word.match(/^-([a-z]+)(?::([\s\S]*))?$/i) ?? [];
    if (/^(fi|ar|wa|nonew|pa|us|lo)[a-z]*$/i.test(name)) {
      if (value) parts.push(value);
    } else if (/^(wi|wo|ver|red|cr|en)[a-z]*$/i.test(name)) {
      if (value === undefined) index += 1;
    } else {
      parts.push(word);
    }
  }
  return parts.join(" ").replaceAll(",", " ");
}

/** Teks di dalam satu perintah yang akan dijalankan lagi sebagai perintah. */
function payloadsOf(words) {
  const started = startProcessIn(words);
  if (started) return [startedCommand(started)];
  const isShell = words.some((word) => SHELLS.test(word));
  const isRunner =
    words.some((word) => RUNNERS.test(word)) &&
    words.some((word) => /^(-c|--call)(=|$)/.test(word));
  if (!isShell && !isRunner) return [];
  return words.map((word) => word.replace(/^(-c|--call)=/, "")).filter((word) => /\s/.test(word));
}

/**
 * Satu jalur untuk semua bentuk: perintah langsung, `bash -c "…"`, `npm exec --call`,
 * `Start-Process`, `$(…)`, dan tanda kutip yang tidak ditutup.
 */
function cloudProblemIn(source, depth = 0) {
  if (depth > 5) return CLOUD_UNCLEAR;
  // Array PowerShell `@('a', 'b')` disamakan dengan `'a', 'b'`, supaya tidak terpotong di kurungnya.
  const text = /\b(start-process|saps)\b/i.test(source)
    ? source.replace(/@\(([^()]*)\)/g, " $1 ")
    : source;
  // Teks yang dicetak boleh menyebut apa saja, kecuali bila hasilnya disalurkan ke shell.
  const feedsShell = /\|\s*(\S*[\\/])?(bash|sh|zsh|cmd|powershell|pwsh|iex|invoke-expression)\b/i;
  const isPrinted = (words) => READERS.test(firstOf(words)) && !feedsShell.test(text);
  const isOpen = ['"', "'"].some((quote) => text.split(quote).length % 2 === 0);
  const texts = isOpen ? [text, text.replace(/["']/g, "")] : [text];
  // Backtick menjalankan isinya, dan bisa memuat beberapa kata.
  for (const [, part] of text.matchAll(/`([^`]+)`/g)) {
    const nested = cloudProblemIn(part, depth + 1);
    if (nested) return nested;
  }
  for (const words of texts.flatMap(parseCommands)) {
    const printed = isPrinted(words);
    const payloads = printed ? [] : payloadsOf(words);
    if (READERS.test(firstOf(words)) && !printed) payloads.push(words.slice(1).join(" "));
    const isStarted = startProcessIn(words) !== null;
    const problem = printed || isStarted ? null : cloudProblem(words);
    if (problem) return problem;
    const substituted = words.flatMap((word) =>
      [...word.matchAll(/\$\(([\s\S]+)\)/g)].map((match) => match[1]),
    );
    for (const part of [...payloads, ...substituted]) {
      const nested = cloudProblemIn(part, depth + 1);
      if (nested) return nested;
    }
  }
  return null;
}

/** Alasan perintah ditolak, atau null bila boleh. Ini pagar pengaman, bukan sandbox. */
export function commandProblem(command, currentBranch) {
  // Perintah yang disambung ke baris berikutnya tetap satu perintah.
  const text = command.replace(/[\\`]\r?\n/g, " ");
  const cloud = cloudProblemIn(text);
  if (cloud) return cloud;
  for (const words of parseCommands(text)) {
    if (words.some((word) => /^LEFTHOOK(_EXCLUDE)?=/i.test(word))) {
      return "Pemeriksaan sebelum commit dan push tidak boleh dimatikan.";
    }
    const program = words.findIndex((word) => /(^|[\\/])(git|gh)(\.exe|\.cmd)?$/i.test(word));
    if (program === -1) continue;
    const args = words.slice(program + 1);
    const name = words[program].toLowerCase();

    let problem = null;
    if (/gh(\.exe|\.cmd)?$/.test(name)) {
      problem = ghProblem(args);
    } else {
      // Opsi umum sebelum nama perintah, misalnya `git -C folder push`.
      while (args[0]?.startsWith("-")) {
        const option = args.shift();
        if (option !== "-C" && option !== "-c") continue;
        if (/^core\.hookspath/i.test(args.shift() ?? "")) {
          return "Pemeriksaan sebelum commit dan push tidak boleh dimatikan.";
        }
      }
      problem = gitProblem(args, currentBranch);
    }
    if (problem) return problem;
  }
  return null;
}
