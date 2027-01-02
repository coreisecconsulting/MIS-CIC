/**
 * Yang harus benar di production dari jaringan luar, tanpa login dan tanpa menulis apa pun. Dipakai
 * `smoke-web.mjs`; tanpa modul Node, supaya apps/api/test/production-policy.integration.test.ts bisa
 * menjalankannya terhadap aplikasi yang sebenarnya.
 *
 * Kebijakannya di docs/06-planning/EARLY_OPERATIONAL_RELEASE.md, keputusan 31 Desember 2026 dan
 * 2 Januari 2027.
 */

/** Satu bacaan per modul. Setiap alamat dijaga test agar memang ada di aplikasi. */
export const PRIVATE_READS = [
  "/api/v1/me",
  "/api/v1/me/sessions",
  "/api/v1/regions/provinces",
  "/api/v1/dashboard/summary",
  "/api/v1/clients/filter-options",
  "/api/v1/crm/board",
  "/api/v1/consultants",
  "/api/v1/projects",
  "/api/v1/members/filter-options",
  "/api/v1/admin/users",
  "/api/v1/admin/options",
  "/api/v1/admin/audit-logs",
  "/api/v1/portal/profile",
  "/api/v1/portal/requests",
];
/** Impor, ekspor, dan sakelar pendaftaran: tanpa login ditolak sebelum isinya dibaca. */
export const PRIVATE_WRITES = [
  "POST /api/v1/clients/import",
  "POST /api/v1/consultants/import",
  "POST /api/v1/consultants/export",
  "POST /api/v1/admin/users/import",
  "POST /api/v1/members/import",
  "POST /api/v1/admin/options/import",
];

/** Sama dengan nama di modul identity; test-nya memakai aplikasi yang sebenarnya. */
const LOGIN_COOKIE = "__Host-cic_oauth=";
const REGISTRATION = "/api/v1/public/members";
const CONTAINED = [
  "/auth/options",
  "/auth/google/start",
  "/auth/google/start?door=member",
  "/api/v1/public/registration",
  "/api/v1/members",
  "/api/v1/projects",
];

const isDeepEqual = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function client({ base, request = fetch, timeoutMs = 10_000 }) {
  return async (path, init = {}) => {
    const response = await request(new URL(path, base), {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    return { status: response.status, headers: response.headers, body };
  };
}

/** Jawaban galat aplikasi selalu JSON dengan kode; halaman blokir Cloudflare tidak. */
const isFromApp = ({ body }) => typeof body?.error?.code === "string";
/** Isi jawaban tidak pernah ditulis, karena log Actions bisa dibaca umum. */
const describe = (answer) =>
  isFromApp(answer)
    ? `${answer.status} ${answer.body.error.code} dari aplikasi`
    : answer.status === 403
      ? "403 dari Cloudflare (WAF atau Bot Fight Mode)"
      : `${answer.status}`;

async function healthProblems(get, version) {
  const { status, body } = await get("/api/v1/health");
  const data = status === 200 ? body?.data : undefined;
  return data?.environment === "production" &&
    data?.version === version.slice(0, 7) &&
    data?.status === "ok" &&
    data?.checks?.database === "ok"
    ? []
    : ["health production tidak cocok dengan SHA atau database tidak sehat"];
}

/** Penahanan penuh: di luar daftar IP hanya landing dan health yang menjawab. */
export async function containmentProblems({ base, version, ...options }) {
  const get = client({ base, ...options });
  const problems = await healthProblems(get, version);
  for (const path of CONTAINED) {
    const { status } = await get(path);
    if (status !== 403) problems.push(`${path}: containment seharusnya 403, aktual ${status}`);
  }
  return problems;
}

async function loginProblems(get, base) {
  const problems = [];
  const options = await get("/auth/options");
  if (options.status !== 200)
    problems.push(`/auth/options: seharusnya 200, aktual ${describe(options)}`);
  else if (!isDeepEqual(options.body?.data, { google: true, localUsers: [] }))
    problems.push("/auth/options: harus menawarkan Google saja, tanpa akun contoh");

  for (const path of ["/auth/google/start", "/auth/google/start?door=member"]) {
    const start = await get(path);
    if (start.status !== 302) {
      problems.push(`${path}: seharusnya 302, aktual ${describe(start)}`);
      continue;
    }
    const target = new URL(start.headers.get("Location") ?? "", base);
    const callback = new URL("/auth/google/callback", base).href;
    if (
      target.origin !== "https://accounts.google.com" ||
      target.searchParams.get("redirect_uri") !== callback
    )
      problems.push(`${path}: tidak menuju Google dengan alamat kembali production`);
    // Cloudflare bisa menambahkan cookie sendiri, jadi hanya cookie aplikasi yang dinilai.
    const cookies = start.headers
      .getSetCookie()
      .filter((cookie) => cookie.startsWith(LOGIN_COOKIE));
    const isProtected = ([cookie]) => /;\s*HttpOnly/i.test(cookie) && /;\s*Secure/i.test(cookie);
    if (cookies.length !== 1 || !isProtected(cookies))
      problems.push(`${path}: cookie login tidak dilindungi`);
  }
  return problems;
}

async function privateProblems(get, base) {
  const problems = [];
  const calls = [
    ...PRIVATE_READS.map((path) => ({ name: path, path })),
    ...PRIVATE_WRITES.map((name) => ({
      name,
      path: name.split(" ")[1],
      // Asal yang sah, supaya yang menolak benar-benar pemeriksaan login.
      init: {
        method: "POST",
        headers: { Origin: new URL(base).origin, "Content-Type": "application/json" },
        body: "{}",
      },
    })),
  ];
  for (const { name, path, init } of calls) {
    const answer = await get(path, init);
    if (answer.status !== 401 || answer.body?.error?.code !== "UNAUTHENTICATED")
      problems.push(`${name}: tanpa login seharusnya 401, aktual ${describe(answer)}`);
    else if (!answer.headers.get("Cache-Control")?.includes("no-store"))
      problems.push(`${name}: penolakannya boleh tersimpan`);
  }
  return problems;
}

async function gateProblems(get) {
  const problems = [];
  const registration = await get("/api/v1/public/registration");
  if (registration.status !== 200)
    problems.push(`pendaftaran: status seharusnya 200, aktual ${describe(registration)}`);
  // Aplikasi menjawab terbuka hanya bila sakelar, teks persetujuan, dan Turnstile semuanya sah.
  else if (!isDeepEqual(registration.body?.data, { isOpen: true }))
    problems.push("pendaftaran: harus tetap terbuka, tanpa data apa pun bagi yang belum masuk");

  const directory = await get("/api/v1/public/landing/consultants");
  if (directory.status !== 200)
    problems.push(`direktori konsultan: seharusnya 200, aktual ${describe(directory)}`);
  else if (!isDeepEqual(directory.body, { data: { profiles: [], nextPage: null } }))
    problems.push("direktori konsultan: gerbangnya harus tertutup dan jawabannya kosong");

  // Asal yang salah: bila aturan WAF hilang, aplikasi tetap menolak sebelum membaca database.
  const submission = await get(REGISTRATION, {
    method: "POST",
    headers: { Origin: "https://smoke.invalid" },
  });
  // Challenge masih bisa dilewati orang; aturan yang disetujui adalah Block.
  const isChallenge = submission.headers.has("cf-mitigated");
  if (submission.status !== 403 || isFromApp(submission) || isChallenge)
    problems.push(
      `POST ${REGISTRATION}: harus dihentikan WAF sebelum aplikasi, aktual ${isChallenge ? "challenge, bukan Block" : describe(submission)}`,
    );
  return problems;
}

/** WAF operasional: login terbuka untuk semua, selebihnya dijaga aplikasi dan gerbangnya. */
export async function operationalProblems({ base, version, ...options }) {
  const get = client({ base, ...options });
  return [
    ...(await healthProblems(get, version)),
    ...(await loginProblems(get, base)),
    ...(await privateProblems(get, base)),
    ...(await gateProblems(get)),
  ];
}
