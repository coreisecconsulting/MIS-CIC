// Aturan batas modul. Penjelasan: docs/01-architecture/SYSTEM_ARCHITECTURE.md bagian 4.
const M = "^apps/api/src/modules";
const TEST = "\\.test\\.tsx?$";
const UI = "^apps/web/src/components";
const LEVEL = "(?:atoms|molecules|organisms|templates)";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true, pathNot: "^cloudflare:" },
    },
    {
      name: "domain-is-pure",
      comment: "Domain hanya mengenal domain modulnya sendiri dan kernel.",
      severity: "error",
      from: { path: `${M}/([^/]+)/domain/`, pathNot: TEST },
      to: { pathNot: [`${M}/$1/domain/`, "^apps/api/src/kernel/"] },
    },
    {
      name: "application-uses-ports",
      comment: "Use case hanya mengenal port, domain, kernel, kontrak, dan public.ts modul lain.",
      severity: "error",
      from: { path: `${M}/([^/]+)/application/`, pathNot: TEST },
      to: {
        pathNot: [
          `${M}/$1/(application|domain)/`,
          `${M}/[^/]+/public\\.ts$`,
          "^apps/api/src/kernel/",
          "^packages/contracts/",
        ],
      },
    },
    {
      name: "infrastructure-not-to-presentation",
      severity: "error",
      from: { path: `${M}/[^/]+/infrastructure/` },
      to: { path: `${M}/[^/]+/presentation/` },
    },
    {
      name: "presentation-not-to-data",
      comment: "Route tidak menyentuh repository atau database secara langsung.",
      severity: "error",
      from: { path: `${M}/[^/]+/presentation/`, pathNot: TEST },
      to: {
        path: [`${M}/[^/]+/infrastructure/`, "^apps/api/src/platform/database/", "drizzle-orm"],
      },
    },
    {
      name: "modules-only-through-public",
      comment: "Modul lain hanya diakses lewat public.ts.",
      severity: "error",
      from: { path: `${M}/([^/]+)/` },
      to: { path: `${M}/[^/]+/`, pathNot: [`${M}/$1/`, `${M}/[^/]+/public\\.ts$`] },
    },
    {
      name: "platform-not-to-modules",
      severity: "error",
      from: { path: "^apps/api/src/(platform|kernel)/" },
      to: { path: [`${M}/`, "^apps/api/src/(app|composition-root|index)\\.ts$"] },
    },
    {
      name: "kernel-is-pure",
      severity: "error",
      from: { path: "^apps/api/src/kernel/", pathNot: TEST },
      to: { pathNot: ["^apps/api/src/kernel/", "^packages/contracts/"] },
    },
    {
      name: "modules-not-to-composition-root",
      severity: "error",
      from: { path: `${M}/` },
      to: { path: "^apps/api/src/(app|composition-root|index)\\.ts$" },
    },
    {
      name: "web-features-are-independent",
      severity: "error",
      from: { path: "^apps/web/src/features/([^/]+)/" },
      to: { path: "^apps/web/src/features/", pathNot: "^apps/web/src/features/$1/" },
    },
    {
      name: "web-shared-not-to-features",
      severity: "error",
      from: { path: "^apps/web/src/(components|lib)/" },
      to: { path: "^apps/web/src/(features|app|entries|session)/" },
    },
    // Atomic Design: komponen hanya memakai level yang sama atau di bawahnya. Lihat ADR-0013.
    {
      name: "web-atoms-only-primitives",
      severity: "error",
      from: { path: `${UI}/atoms/` },
      to: { path: `${UI}/(molecules|organisms|templates)/` },
    },
    {
      name: "web-molecules-not-up",
      severity: "error",
      from: { path: `${UI}/molecules/` },
      to: { path: `${UI}/(organisms|templates)/` },
    },
    {
      name: "web-organisms-not-to-templates",
      severity: "error",
      from: { path: `${UI}/organisms/` },
      to: { path: `${UI}/templates/` },
    },
    // Dari luar family, komponen bersama hanya diimpor lewat index.ts-nya. Di dalam family boleh langsung.
    {
      name: "web-components-public-exports",
      severity: "error",
      from: { path: "^apps/web/", pathNot: `${UI}/` },
      to: { path: `${UI}/${LEVEL}/[^/]+/`, pathNot: "/index\\.ts$" },
    },
    {
      name: "web-components-public-exports-between-families",
      severity: "error",
      from: { path: `${UI}/(${LEVEL})/([^/]+)/` },
      to: { path: `${UI}/${LEVEL}/[^/]+/`, pathNot: [`${UI}/$1/$2/`, "/index\\.ts$"] },
    },
    {
      name: "web-and-api-only-share-contracts",
      severity: "error",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "contracts-only-zod",
      severity: "error",
      from: { path: "^packages/contracts/" },
      to: { pathNot: ["^packages/contracts/", "node_modules/zod/"] },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: {
      path: "^apps/[^/]+/(dist|\\.wrangler|worker-configuration\\.d\\.ts|vite\\.config\\.ts|vitest\\.config\\.ts|test/boundary-fixtures)",
    },
    tsPreCompilationDeps: true,
    // Membaca alias `@/` dari apps/web, supaya import lewat alias diperiksa dengan aturan yang sama.
    tsConfig: { fileName: "apps/web/tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "types", "default"],
    },
  },
};
