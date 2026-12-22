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

/** `changes` berisi `{ status, path }` dari `git diff --name-status`. */
export function pullRequestProblems({ base, head, changes }) {
  const problems = [];
  if (base === "main" && head !== "development" && !head.startsWith("fix/")) {
    problems.push("Pull Request ke main hanya dari development, atau fix/* untuk keadaan darurat.");
  }
  if (base === "development" && !isWorkBranch(head) && !/^(main$|dependabot\/)/.test(head)) {
    problems.push(`Nama branch "${head}" tidak sesuai. ${NAME_HELP}`);
  }
  if (!isProtected(base)) problems.push("Pull Request harus ditujukan ke development.");
  for (const { status, path } of changes) {
    if (path.startsWith("database/migrations/") && status !== "A") {
      problems.push(`${path} sudah pernah diterapkan. Buat file migration baru.`);
    }
  }
  return problems;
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

/** Alasan perintah ditolak, atau null bila boleh. Ini pagar pengaman, bukan sandbox. */
export function commandProblem(text, currentBranch) {
  for (const words of parseCommands(text)) {
    if (words.some((word) => /^LEFTHOOK(_EXCLUDE)?=/i.test(word))) {
      return "Pemeriksaan sebelum commit dan push tidak boleh dimatikan.";
    }
    const program = words.findIndex((word) =>
      /(^|[\\/])(git|gh|wrangler)(\.exe|\.cmd)?$/i.test(word),
    );
    if (program === -1) continue;
    const args = words.slice(program + 1);
    const name = words[program].toLowerCase();

    let problem = null;
    if (/wrangler/.test(name)) {
      const risky = /^(deploy|deployments|rollback|versions|secret|delete|triggers)$/;
      if (args.includes("--remote") || args.some((arg) => risky.test(arg))) {
        problem = `Deploy dan database di Cloudflare tidak diubah lewat Claude. ${OWNER_ONLY}`;
      }
    } else if (/gh(\.exe|\.cmd)?$/.test(name)) {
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
