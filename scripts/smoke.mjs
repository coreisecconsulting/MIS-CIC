// Smoke test setelah deploy. Pemakaian: pnpm smoke https://alamat-aplikasi
const base = process.argv[2] ?? "http://localhost:8787";

const checks = [
  { path: "/", status: 200, includes: 'data-entry="landing"' },
  { path: "/app", status: 200, includes: 'data-entry="app"' },
  { path: "/app/status", status: 200, includes: 'data-entry="app"' },
  { path: "/portal/pengajuan", status: 200, includes: 'data-entry="app"' },
  { path: "/halaman-tidak-ada", status: 404, includes: 'data-entry="not-found"' },
  { path: "/api/v1/health", status: 200, includes: '"status":"ok"' },
  { path: "/api/v1/me", status: 401, includes: '"code":"UNAUTHENTICATED"' },
  { path: "/robots.txt", status: 200, includes: "User-agent: *" },
];
/** Development tidak boleh muncul di mesin pencari; halaman depan lingkungan lain harus bisa. */
const isDevelopment = await fetch(new URL("/api/v1/health", base), {
  signal: AbortSignal.timeout(10_000),
})
  .then((response) => response.json())
  .then(({ data }) => data.environment === "development")
  // Tidak ditebak: pemeriksaan kesehatan di atas ikut gagal dan menyebutkan masalahnya.
  .catch(() => false);

let failed = 0;
for (const check of checks) {
  let problem = "";
  try {
    const response = await fetch(new URL(check.path, base), {
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.text();
    if (response.status !== check.status)
      problem = `status ${response.status}, seharusnya ${check.status}`;
    else if (!body.includes(check.includes)) problem = `isi tidak memuat ${check.includes}`;
    const hidden = response.headers.get("X-Robots-Tag")?.includes("noindex") ?? false;
    if (isDevelopment && !hidden) problem ||= "tidak ada X-Robots-Tag: noindex";
    if (!isDevelopment && hidden && check.path === "/") problem ||= "tertutup bagi mesin pencari";
  } catch (error) {
    problem = String(error);
  }
  if (problem) failed += 1;
  console.log(`${problem ? "GAGAL" : "OK   "} ${check.path}${problem ? `: ${problem}` : ""}`);
}
process.exit(failed > 0 ? 1 : 0);
