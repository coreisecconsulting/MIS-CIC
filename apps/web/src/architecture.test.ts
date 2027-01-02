import { cruise, type ICruiseResult } from "dependency-cruiser";
import extractDepcruiseConfig from "dependency-cruiser/config-utl/extract-depcruise-config";
import extractTSConfig from "dependency-cruiser/config-utl/extract-ts-config";
import { beforeAll, describe, expect, it } from "vitest";

// Test ini memakai aturan dan opsi yang sama dengan `pnpm boundaries`, supaya terbukti aturannya
// benar-benar menolak. Contoh pelanggaran ada di test/boundary-fixtures, yang dikecualikan dari
// `pnpm boundaries`. Jalur dihitung dari letak berkas ini, bukan dari folder tempat test dijalankan.
/** Akar repository, dari jalur berkas test ini yang dilaporkan Vitest. Tanpa node:path, karena apps/web tidak memuat tipe Node. */
function repoRoot() {
  const testPath = (expect.getState().testPath ?? "").replaceAll("\\", "/");
  const suffix = "/apps/web/src/architecture.test.ts";
  if (!testPath.endsWith(suffix)) throw new Error(`Jalur test tidak dikenali: ${testPath}`);
  return testPath.slice(0, -suffix.length);
}
const fixtures = () => `${repoRoot()}/apps/web/test/boundary-fixtures`;

async function cruiseWebSource(baseDir: string) {
  const config = await extractDepcruiseConfig(`${repoRoot()}/.dependency-cruiser.cjs`);
  const tsConfigFile = `${baseDir}/apps/web/tsconfig.json`;
  const result = await cruise(
    ["apps/web/src"],
    {
      ...config.options,
      baseDir,
      ruleSet: { forbidden: config.forbidden ?? [] },
      validate: true,
      tsConfig: { fileName: tsConfigFile },
    },
    {},
    { tsConfig: extractTSConfig(tsConfigFile) },
  );
  return result.output as ICruiseResult;
}

/**
 * Memindai seluruh kode adalah bagian yang lambat, jadi dikerjakan sekali di `beforeAll` dan dipakai
 * bersama. Batas 5 detik setiap test tetap untuk pemeriksaannya sendiri.
 */
let source: ICruiseResult;
let examples: ICruiseResult;
beforeAll(async () => {
  source = await cruiseWebSource(repoRoot());
});
beforeAll(async () => {
  examples = await cruiseWebSource(fixtures());
});

const violationsOf = (output: ICruiseResult) =>
  output.summary.violations.map(({ rule, from, to }) => `${rule.name}: ${from} -> ${to}`).sort();

const ui = "apps/web/src/components";

describe("aturan komponen di dependency-cruiser", () => {
  it("menolak tepat pelanggaran yang disengaja, lewat alias, relatif, maupun import type", async () => {
    expect(violationsOf(examples)).toEqual(
      [
        // Arah level
        `web-atoms-only-primitives: ${ui}/atoms/UpAlias/index.ts -> ${ui}/organisms/Section/index.ts`,
        `web-atoms-only-primitives: ${ui}/atoms/UpRelative/index.ts -> ${ui}/molecules/Combo/index.ts`,
        `web-molecules-not-up: ${ui}/molecules/Sibling/index.ts -> ${ui}/templates/Page/index.ts`,
        `web-organisms-not-to-templates: ${ui}/organisms/Section/Section.ts -> ${ui}/templates/Page/index.ts`,
        `web-shared-not-to-features: ${ui}/molecules/UsesSession/index.ts -> apps/web/src/session/session.ts`,
        // Ekspor publik
        `web-components-public-exports: apps/web/src/features/demo/DemoPage.ts -> ${ui}/organisms/Section/Section.ts`,
        `web-components-public-exports: apps/web/src/features/demo/DemoPage.ts -> ${ui}/templates/Page/Page.ts`,
        `web-components-public-exports-between-families: ${ui}/molecules/DeepBetween/index.ts -> ${ui}/atoms/Base/Base.ts`,
        `web-components-public-exports-between-families: ${ui}/molecules/DeepBetween/index.ts -> ${ui}/atoms/Base/Part.ts`,
        // Impor melingkar; satu lingkaran dilaporkan sekali
        `no-circular: ${ui}/molecules/CycleA/index.ts -> ${ui}/molecules/CycleB/index.ts`,
      ].sort(),
    );
  });

  it("mengizinkan impor lewat index, impor dalam satu family, dan test di samping komponen", async () => {
    const output = examples;
    const unresolved = output.modules.flatMap(({ source, dependencies }) =>
      dependencies.filter((d) => d.couldNotResolve).map((d) => `${source} -> ${d.module}`),
    );
    expect(unresolved).toEqual([]);
    const flagged = output.summary.violations.map(({ from }) => from);
    for (const allowed of [
      `${ui}/atoms/Base/Base.ts`,
      `${ui}/atoms/Base/Base.test.ts`,
      `${ui}/molecules/Combo/Combo.ts`,
    ]) {
      expect(flagged).not.toContain(allowed);
    }
    const combo = output.modules.find(({ source }) => source === `${ui}/molecules/Combo/Combo.ts`);
    expect(combo?.dependencies.map((d) => d.resolved)).toEqual([`${ui}/atoms/Base/index.ts`]);
  });

  it("memeriksa setiap berkas sumber yang sebenarnya, tanpa pelanggaran", async () => {
    const output = source;
    expect(violationsOf(output)).toEqual([]);
    // Daftar berkas dari Vite; hanya nama yang dibaca, modulnya tidak dimuat.
    const onDisk = Object.keys(import.meta.glob(["./**/*.ts", "./**/*.tsx"])).map(
      (file) => `apps/web/src/${file.slice(2)}`,
    );
    expect(onDisk.length).toBeGreaterThan(50);
    const cruised = new Set(output.modules.map(({ source }) => source));
    expect(onDisk.filter((file) => !cruised.has(file))).toEqual([]);
  });
});

/**
 * Pemeriksaan teks, jadi hanya mencegah lupa. Yang benar-benar menolak penulisan tanpa penanda adalah
 * server (`access.integration.test.ts`).
 */
describe("fitur memakai pintu yang mengenal akun", () => {
  const sources = import.meta.glob<string>(["./**/*.ts", "./**/*.tsx", "!./**/*.test.*"], {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const using = (pattern: RegExp) =>
    Object.keys(sources)
      .filter((file) => pattern.test(sources[file] ?? ""))
      .sort();

  it("useMutation langsung hanya untuk masuk, keluar, dan pendaftaran publik", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(using(/\buseMutation\b/)).toEqual([
      "./features/login/LoginPage.tsx",
      "./features/member-registration/RegistrationPage.tsx",
      "./session/private-data.ts",
      "./session/session.ts",
    ]);
  });

  it("setiap berkas yang mengirim perubahan memakai useGuardedWrite", () => {
    const guarded = using(/\buseGuardedWrite\b/);
    const sending = using(/\bapi(Send|Delete)\b/).filter((file) => file !== "./lib/api-client.ts");
    expect(sending.length).toBeGreaterThan(3);
    const publicRegistration = "./features/member-registration/RegistrationPage.tsx";
    expect(sending.filter((file) => !guarded.includes(file))).toEqual([publicRegistration]);
    expect([...(sources[publicRegistration] ?? "").matchAll(/\bapi(Send|Delete)\(/g)]).toHaveLength(
      1,
    );
    expect(sources[publicRegistration]).toMatch(/apiSend\("POST",\s*"\/public\/members",/);
  });

  it("setiap berkas yang membaca data memakai usePrivateRead dan kunci akunnya", () => {
    const reading = using(/\bapi(Get|Search)\b/).filter((file) => file !== "./lib/api-client.ts");
    expect(reading.length).toBeGreaterThan(7);
    for (const door of [/\busePrivateRead\b/, /\buseAuthorizationKey\b/])
      expect(reading.filter((file) => !using(door).includes(file))).toEqual([]);
    // Pertahankan halaman lama hanya untuk akun dan izin yang sama, seperti di useClients.
    expect(using(/\bkeepPreviousData\b/)).toEqual([]);
  });

  it("membaca tanpa menyebut pengguna hanya pada daftar pengecualian yang disetujui", () => {
    const paths = Object.values(sources).flatMap((text) =>
      [...text.matchAll(/\bapiGetUnbound\(\s*[`"]([^`"?]*)/g)].map(([, path]) => path),
    );
    expect(paths.sort()).toEqual([
      "/health",
      "/health",
      "/me",
      "/public/registration",
      "/regions/cities",
      "/regions/provinces",
    ]);
    // Alamat yang tidak ditulis langsung akan lolos dari daftar di atas.
    const mentions = Object.values(sources).flatMap(
      (text) => text.match(/\bapiGetUnbound\(/g) ?? [],
    );
    expect(mentions).toHaveLength(paths.length);
    // Tidak ada yang memanggil API di luar klien bersama. Peta landing membaca berkas statis, dan
    // layanan landing membaca endpoint publik tanpa mengirim sesi.
    expect(using(/\bfetch\(/)).toEqual([
      "./features/landing/components/ConsultantSection/ConsultantMap.tsx",
      "./features/landing/services-api.ts",
      "./lib/api-client.ts",
    ]);
    expect(sources["./features/landing/services-api.ts"]).toMatch(
      /fetch\("\/api\/v1\/public\/landing\/services", \{\s*method: "GET",\s*credentials: "omit"/,
    );
  });

  it("useNavigate langsung hanya di batas akun dan useAccountNavigate", () => {
    expect(using(/\buseNavigate\b/)).toEqual([
      "./app/AccountBoundary.tsx",
      "./session/private-data.ts",
    ]);
  });
});

describe("landing page publik", () => {
  it("tidak memuat sesi, kerangka dashboard, klien API, TanStack Query, atau router", async () => {
    const output = source;
    const bySource = new Map(output.modules.map((module) => [module.source, module]));
    const reached = new Set<string>();
    const imports = new Set<string>();
    const queue = ["apps/web/src/entries/landing.tsx"];
    for (let source = queue.pop(); source; source = queue.pop()) {
      if (reached.has(source)) continue;
      reached.add(source);
      for (const dependency of bySource.get(source)?.dependencies ?? []) {
        imports.add(dependency.module);
        if (bySource.has(dependency.resolved)) queue.push(dependency.resolved);
      }
    }
    expect(reached.has("apps/web/src/features/landing/LandingPage.tsx")).toBe(true);
    const internal = [...reached].filter((file) =>
      /^apps\/web\/src\/(app|session)\/|^apps\/web\/src\/lib\/api-client/.test(file),
    );
    expect(internal).toEqual([]);
    const packages = [...imports].filter((name) => /^(@tanstack\/|react-router)/.test(name));
    expect(packages).toEqual([]);
  });
});

describe("alias @/", () => {
  it("menunjuk ke modul yang sama dengan import relatif", async () => {
    const viaAlias = await import("@/components/atoms/Button");
    const viaRelative = await import("./components/atoms/Button");
    expect(viaAlias.Button).toBe(viaRelative.Button);
  });
});
